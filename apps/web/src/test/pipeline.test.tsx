import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, expect, it } from 'vitest';
import PipelinePage from '@/app/(crm)/pipeline/page';
import { PIPELINE_STAGES } from '@/lib/fixtures';

describe('Pipeline Kanban', () => {
  it('displays all 6 pipeline stages and opens opportunity detail drawer', async () => {
    const user = userEvent.setup();
    const queryClient = new QueryClient();

    render(
      <QueryClientProvider client={queryClient}>
        <PipelinePage />
      </QueryClientProvider>,
    );

    for (const stage of PIPELINE_STAGES) {
      expect(screen.getByText(stage)).toBeInTheDocument();
    }

    await user.click(screen.getByText('Northstar Enterprise Renewal & Expansion'));
    expect(screen.getByLabelText(/pipeline stage/i)).toBeInTheDocument();
    expect(screen.getByText(/collaborating opportunity team/i)).toBeInTheDocument();
  });
});

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { CopilotDrawer } from '@/components/copilot/CopilotDrawer';
import { AuthProvider } from '@/context/AuthContext';
import { CopilotProvider, useCopilot } from '@/context/CopilotContext';
import { crmApi } from '@/lib/api-client';

function CopilotTestHarness() {
  const { open } = useCopilot();
  return (
    <>
      <button type="button" onClick={open}>
        Open Copilot
      </button>
      <CopilotDrawer />
    </>
  );
}

describe('AI Sales Copilot Drawer', () => {
  it('renders grounded fallback response and citations when backend is offline', async () => {
    const user = userEvent.setup();
    vi.spyOn(crmApi, 'queryCopilot').mockResolvedValueOnce({
      answer: 'Stalled deal summary: Apex BioTech Multi-Lab Rollout ($96,000).',
      citations: [
        {
          recordType: 'opportunity',
          recordId: 'opp-102',
          title: 'Apex BioTech Multi-Lab Rollout',
          href: '/pipeline',
        },
      ],
      provider: 'local-fallback',
    });

    render(
      <AuthProvider>
        <CopilotProvider>
          <CopilotTestHarness />
        </CopilotProvider>
      </AuthProvider>,
    );

    await user.click(screen.getByRole('button', { name: /open copilot/i }));
    await user.click(screen.getByRole('button', { name: /summarize stalled deals/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/Stalled deal summary: Apex BioTech Multi-Lab Rollout/i),
      ).toBeInTheDocument();
      expect(screen.getByText('Apex BioTech Multi-Lab Rollout')).toBeInTheDocument();
    });
  });

  it('displays a graceful error state when copilot query rejects', async () => {
    const user = userEvent.setup();
    vi.spyOn(crmApi, 'queryCopilot').mockRejectedValueOnce(new Error('Network down'));

    render(
      <AuthProvider>
        <CopilotProvider>
          <CopilotTestHarness />
        </CopilotProvider>
      </AuthProvider>,
    );

    await user.click(screen.getByRole('button', { name: /open copilot/i }));
    await user.click(screen.getByRole('button', { name: /draft follow-up email/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/unable to reach the intelligence service/i),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/copilot is temporarily unavailable/i),
      ).toBeInTheDocument();
    });
  });
});

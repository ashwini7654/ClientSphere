import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DashboardView } from '@/components/dashboard/DashboardView';

vi.mock('recharts', async () => {
  const actual = await vi.importActual<typeof import('recharts')>('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div style={{ width: 600, height: 300 }}>{children}</div>
    ),
  };
});

describe('Executive Sales Dashboard', () => {
  it('renders all 6 executive KPI cards and completes a high-priority task', async () => {
    const user = userEvent.setup();
    const queryClient = new QueryClient();

    render(
      <QueryClientProvider client={queryClient}>
        <DashboardView />
      </QueryClientProvider>,
    );

    expect(screen.getByText('Total Pipeline Value')).toBeInTheDocument();
    expect(screen.getByText('$1,845,000')).toBeInTheDocument();
    expect(screen.getByText('Weighted Forecast')).toBeInTheDocument();
    expect(screen.getByText('$1,124,000')).toBeInTheDocument();
    expect(screen.getByText('Win Rate')).toBeInTheDocument();
    expect(screen.getByText('34.8%')).toBeInTheDocument();
    expect(screen.getByText('Active Leads')).toBeInTheDocument();
    expect(screen.getByText('Tasks Due Today')).toBeInTheDocument();
    expect(screen.getByText('Avg. Sales Cycle')).toBeInTheDocument();

    const completeButtons = screen.getAllByRole('button', { name: /complete task/i });
    expect(completeButtons.length).toBeGreaterThan(0);

    await user.click(completeButtons[0]);
    expect(screen.getByText(/task marked as completed/i)).toBeInTheDocument();
  });
});

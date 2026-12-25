import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import LoginPage from '@/app/login/page';
import SignupPage from '@/app/signup/page';
import { AuthProvider } from '@/context/AuthContext';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

describe('Authentication & Onboarding Pages', () => {
  it('shows inline validation errors on invalid login submission', async () => {
    const user = userEvent.setup();
    render(
      <AuthProvider>
        <LoginPage />
      </AuthProvider>,
    );

    const emailInput = screen.getByLabelText(/work email/i);
    await user.clear(emailInput);
    await user.type(emailInput, 'not-an-email');

    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText(/enter a valid work email address/i)).toBeInTheDocument();
      expect(screen.getByText(/password must be at least 8 characters/i)).toBeInTheDocument();
    });
  });

  it('renders all 5 enterprise roles on signup and validates required fields', async () => {
    const user = userEvent.setup();
    render(
      <AuthProvider>
        <SignupPage />
      </AuthProvider>,
    );

    const roleSelect = screen.getByLabelText(/workspace role/i);
    expect(roleSelect).toHaveTextContent('Sales Representative');
    expect(roleSelect).toHaveTextContent('Sales Manager');
    expect(roleSelect).toHaveTextContent('Marketing User');
    expect(roleSelect).toHaveTextContent('Support User');
    expect(roleSelect).toHaveTextContent('CRM Administrator');

    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByText(/full name must be at least 2 characters/i)).toBeInTheDocument();
      expect(screen.getByText(/enter a valid work email address/i)).toBeInTheDocument();
    });
  });
});

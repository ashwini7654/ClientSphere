import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LoginPage from '@/app/login/page';
import SignupPage from '@/app/signup/page';
import { AuthProvider } from '@/context/AuthContext';

const mockPush = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));

describe('Authentication & Onboarding Pages', () => {
  beforeEach(() => {
    mockPush.mockReset();
    localStorage.clear();
    vi.restoreAllMocks();
  });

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
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('rejects wrong password or unknown email from backend API and stays on /login', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' },
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    render(
      <AuthProvider>
        <LoginPage />
      </AuthProvider>,
    );

    const emailInput = screen.getByLabelText(/work email/i);
    const passwordInput = screen.getByLabelText(/^password$/i);
    await user.clear(emailInput);
    await user.type(emailInput, 'unknown@clientsphere.io');
    await user.type(passwordInput, 'WrongPassword123');

    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Invalid email or password.');
    });
    expect(mockPush).not.toHaveBeenCalled();
    expect(localStorage.getItem('clientsphere_session')).toBeNull();
  });

  it('shows server unreachable error when auth API is offline and does not log in', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Failed to fetch'));

    render(
      <AuthProvider>
        <LoginPage />
      </AuthProvider>,
    );

    const emailInput = screen.getByLabelText(/work email/i);
    await user.type(emailInput, 'jordan.blake@clientsphere.io');
    const passwordInput = screen.getByLabelText(/^password$/i);
    await user.type(passwordInput, 'ValidPass123!');

    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Unable to reach authentication server.',
      );
    });
    expect(mockPush).not.toHaveBeenCalled();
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

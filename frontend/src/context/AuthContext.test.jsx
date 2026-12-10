import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AuthProvider, useAuth } from './AuthContext.jsx';

const mocks = vi.hoisted(() => ({
  login: vi.fn(),
  tokenGet: vi.fn(),
  tokenSet: vi.fn(),
  tokenClear: vi.fn(),
}));

vi.mock('../services/api.js', () => ({
  api: {
    login: mocks.login,
  },
  tokenStore: {
    get: mocks.tokenGet,
    set: mocks.tokenSet,
    clear: mocks.tokenClear,
  },
}));

function TestComponent() {
  const { user, login, logout } = useAuth();

  return (
    <div>
      <div data-testid="user">
        {user ? JSON.stringify(user) : 'No User'}
      </div>

      <button
        onClick={() =>
          login('admin@test.com', 'password123').catch(() => {})
        }
      >
        Login
      </button>

      <button onClick={logout}>Logout</button>
    </div>
  );
}

function renderAuthContext() {
  return render(
    <AuthProvider>
      <TestComponent />
    </AuthProvider>
  );
}

describe('AuthContext Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();

    mocks.login.mockReset();
    mocks.tokenGet.mockReset();
    mocks.tokenSet.mockReset();
    mocks.tokenClear.mockReset();

    mocks.tokenGet.mockReturnValue(null);
  });

  it('should provide null user initially when no user exists', () => {
    renderAuthContext();

    expect(screen.getByTestId('user')).toHaveTextContent('No User');
  });

  it('should initialize user from localStorage when token exists', () => {
    const savedUser = {
      name: 'Test Admin',
      role: 'ADMIN',
      hospitalId: 'H001',
    };

    localStorage.setItem('medisync.user', JSON.stringify(savedUser));
    mocks.tokenGet.mockReturnValue('saved-token');

    renderAuthContext();

    expect(screen.getByTestId('user')).toHaveTextContent('Test Admin');
    expect(screen.getByTestId('user')).toHaveTextContent('ADMIN');
  });

  it('should return null when user exists but token is missing', () => {
    localStorage.setItem(
      'medisync.user',
      JSON.stringify({ name: 'Test Admin' })
    );

    mocks.tokenGet.mockReturnValue(null);

    renderAuthContext();

    expect(screen.getByTestId('user')).toHaveTextContent('No User');
  });

  it('should call tokenStore.get during initialization', () => {
    localStorage.setItem(
      'medisync.user',
      JSON.stringify({
        name: 'Test Admin',
        role: 'ADMIN',
        hospitalId: 'H001',
      })
    );

    mocks.tokenGet.mockReturnValue('test-token');

    renderAuthContext();

    expect(mocks.tokenGet).toHaveBeenCalledTimes(1);
  });

  it('should login successfully and update user state', async () => {
    mocks.login.mockResolvedValue({
      token: 'test-jwt-token',
      name: 'Mayank',
      role: 'ADMIN',
      hospitalId: 'H001',
    });

    renderAuthContext();

    fireEvent.click(screen.getByText('Login'));

    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('Mayank');
    });

    expect(mocks.login).toHaveBeenCalledWith(
      'admin@test.com',
      'password123'
    );
  });

  it('should store token after successful login', async () => {
    mocks.login.mockResolvedValue({
      token: 'test-jwt-token',
      name: 'Mayank',
      role: 'ADMIN',
      hospitalId: 'H001',
    });

    renderAuthContext();

    fireEvent.click(screen.getByText('Login'));

    await waitFor(() => {
      expect(mocks.tokenSet).toHaveBeenCalledWith('test-jwt-token');
    });
  });

  it('should store user information in localStorage after login', async () => {
    mocks.login.mockResolvedValue({
      token: 'test-jwt-token',
      name: 'Mayank',
      role: 'ADMIN',
      hospitalId: 'H001',
    });

    renderAuthContext();

    fireEvent.click(screen.getByText('Login'));

    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem('medisync.user'))).toEqual({
        name: 'Mayank',
        role: 'ADMIN',
        hospitalId: 'H001',
      });
    });
  });

  it('should clear token and user data on logout', async () => {
    localStorage.setItem(
      'medisync.user',
      JSON.stringify({
        name: 'Test Admin',
        role: 'ADMIN',
        hospitalId: 'H001',
      })
    );

    mocks.tokenGet.mockReturnValue('saved-token');

    renderAuthContext();

    fireEvent.click(screen.getByText('Logout'));

    expect(mocks.tokenClear).toHaveBeenCalled();
    expect(localStorage.getItem('medisync.user')).toBeNull();

    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('No User');
    });
  });

  it('should not update user if login API rejects', async () => {
    mocks.login.mockRejectedValue(new Error('Invalid credentials'));

    renderAuthContext();

    fireEvent.click(screen.getByText('Login'));

    await waitFor(() => {
      expect(mocks.login).toHaveBeenCalled();
    });

    expect(screen.getByTestId('user')).toHaveTextContent('No User');
    expect(mocks.tokenSet).not.toHaveBeenCalled();
  });
});
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  createRoot: vi.fn(),
  render: vi.fn(),
}));

vi.mock('react-dom/client', () => ({
  default: {
    createRoot: mocks.createRoot,
  },
  createRoot: mocks.createRoot,
}));

vi.mock('./App.jsx', () => ({
  default: () => <div data-testid="app-component">MediSync App</div>,
}));

vi.mock('./context/AuthContext.jsx', () => ({
  AuthProvider: ({ children }) => (
    <div data-testid="auth-provider">{children}</div>
  ),
}));

vi.mock('./index.css', () => ({}));

describe('Main Entry Point Tests', () => {
  beforeEach(() => {
    cleanup();

    // Reset imported modules so main.jsx executes in every test
    vi.resetModules();

    vi.clearAllMocks();

    mocks.createRoot.mockReturnValue({
      render: mocks.render,
    });

    document.body.innerHTML = '<div id="root"></div>';
  });

  it('should find root element', async () => {
    await import('./main.jsx');

    expect(document.getElementById('root')).not.toBeNull();
  });

  it('should create React root', async () => {
    await import('./main.jsx');

    expect(mocks.createRoot).toHaveBeenCalledTimes(1);

    expect(mocks.createRoot).toHaveBeenCalledWith(
      document.getElementById('root')
    );
  });

  it('should render the application', async () => {
    await import('./main.jsx');

    expect(mocks.render).toHaveBeenCalledTimes(1);
  });

  it('should render App inside AuthProvider', async () => {
    await import('./main.jsx');

    const renderedElement = mocks.render.mock.calls[0][0];

    render(renderedElement);

    expect(screen.getByTestId('auth-provider')).toBeInTheDocument();
    expect(screen.getByTestId('app-component')).toBeInTheDocument();
  });

  it('should wrap application with React StrictMode', async () => {
    await import('./main.jsx');

    const renderedElement = mocks.render.mock.calls[0][0];

    expect(renderedElement.type).toBe(React.StrictMode);
  });
});
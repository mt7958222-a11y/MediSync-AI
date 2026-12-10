import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import Layout from './Layout.jsx';

vi.mock('./Navbar.jsx', () => ({
  default: () => <header data-testid="navbar">Navbar</header>,
}));

vi.mock('./Sidebar.jsx', () => ({
  default: () => <nav data-testid="sidebar">Sidebar</nav>,
}));

describe('Layout Component Tests', () => {

  it('should render Navbar', () => {
    render(
      <Layout>
        <div>Page Content</div>
      </Layout>
    );

    expect(screen.getByTestId('navbar')).toBeInTheDocument();
  });

  it('should render Sidebar', () => {
    render(
      <Layout>
        <div>Page Content</div>
      </Layout>
    );

    expect(screen.getByTestId('sidebar')).toBeInTheDocument();
  });

  it('should render children inside main element', () => {
    render(
      <Layout>
        <h1>Dashboard Content</h1>
      </Layout>
    );

    const main = screen.getByRole('main');

    expect(main).toContainElement(
      screen.getByText('Dashboard Content')
    );
  });

  it('should render main content container', () => {
    render(
      <Layout>
        <div>Content</div>
      </Layout>
    );

    expect(screen.getByRole('main')).toBeInTheDocument();
  });

  it('should apply correct main container classes', () => {
    render(
      <Layout>
        <div>Content</div>
      </Layout>
    );

    const main = screen.getByRole('main');

    expect(main).toHaveClass('flex-1');
    expect(main).toHaveClass('p-6');
    expect(main).toHaveClass('max-w-6xl');
  });

  it('should render multiple children', () => {
    render(
      <Layout>
        <h1>Dashboard</h1>
        <p>Welcome to MediSync AI</p>
      </Layout>
    );

    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Welcome to MediSync AI')).toBeInTheDocument();
  });

  it('should render Navbar before Sidebar and main content', () => {
    const { container } = render(
      <Layout>
        <div>Content</div>
      </Layout>
    );

    const root = container.firstElementChild;

    expect(root.children[0]).toHaveAttribute('data-testid', 'navbar');

    const contentWrapper = root.children[1];

    expect(contentWrapper.children[0]).toHaveAttribute(
      'data-testid',
      'sidebar'
    );

    expect(contentWrapper.children[1].tagName).toBe('MAIN');
  });

  it('should render without children', () => {
    render(<Layout />);

    expect(screen.getByTestId('navbar')).toBeInTheDocument();
    expect(screen.getByTestId('sidebar')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeEmptyDOMElement();
  });

});
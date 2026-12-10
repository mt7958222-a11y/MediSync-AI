import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';

function renderSidebar(initialRoute = '/') {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <Sidebar />
    </MemoryRouter>
  );
}

describe('Sidebar Component Tests', () => {

  it('should render navigation menu', () => {
    renderSidebar();

    expect(screen.getByRole('navigation')).toBeInTheDocument();
  });

  it('should display all 15 navigation links', () => {
    renderSidebar();

    const links = screen.getAllByRole('link');

    expect(links).toHaveLength(15);
  });

  it('should display all navigation labels', () => {
    renderSidebar();

    const labels = [
      'Dashboard',
      '🔔 Notifications',
      'Inventory',
      'Predictions',
      '🤖 ML Forecast',
      'Redistribution',
      'Procurement',
      'Suppliers',
      'Supplier Analytics',
      'Consumption',
      'Stock Movements',
      'Facilities',
      'Medicines',
      '📊 Reports',
      '👥 User Management',
    ];

    labels.forEach((label) => {
      expect(screen.getByText(label)).toBeInTheDocument();
    });
  });

  it('should navigate to the correct routes', () => {
    renderSidebar();

    const routes = [
      '/',
      '/notifications',
      '/inventory',
      '/predictions',
      '/ml-forecast',
      '/redistribution',
      '/procurement',
      '/suppliers',
      '/supplier-performance',
      '/consumption',
      '/stock-movements',
      '/hospitals',
      '/medicines',
      '/reports',
      '/user-management',
    ];

    const links = screen.getAllByRole('link');

    routes.forEach((route, index) => {
      expect(links[index]).toHaveAttribute('href', route);
    });
  });

  it('should apply active styling to Dashboard on root route', () => {
    renderSidebar('/');

    const dashboard = screen.getByRole('link', {
      name: 'Dashboard',
    });

    expect(dashboard.className).toContain('bg-brand-light');
    expect(dashboard.className).toContain('text-brand-dark');
    expect(dashboard.className).toContain('font-semibold');
  });

  it('should apply inactive styling to other links', () => {
    renderSidebar('/');

    const inventory = screen.getByRole('link', {
      name: 'Inventory',
    });

    expect(inventory.className).toContain('text-slate-600');
    expect(inventory.className).toContain('hover:bg-slate-100');
  });

  it('should activate Inventory on the inventory route', () => {
    renderSidebar('/inventory');

    const inventory = screen.getByRole('link', {
      name: 'Inventory',
    });

    expect(inventory.className).toContain('bg-brand-light');
    expect(inventory.className).toContain('font-semibold');
  });

  it('should deactivate Dashboard when another route is active', () => {
    renderSidebar('/notifications');

    const dashboard = screen.getByRole('link', {
      name: 'Dashboard',
    });

    expect(dashboard.className).toContain('text-slate-600');
    expect(dashboard.className).not.toContain('bg-brand-light');
  });

  it('should not activate Dashboard on nested routes', () => {
    renderSidebar('/inventory');

    const dashboard = screen.getByRole('link', {
      name: 'Dashboard',
    });

    expect(dashboard.className).not.toContain('bg-brand-light');
  });

  it('should render navigation links as accessible links', () => {
    renderSidebar();

    expect(
      screen.getByRole('link', { name: 'Dashboard' })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('link', { name: 'Medicines' })
    ).toBeInTheDocument();
  });

});
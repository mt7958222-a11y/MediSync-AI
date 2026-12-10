// jsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import App from './App.jsx';

// Mock authentication context
const mockAuth = vi.hoisted(() => ({
  user: null
}));

vi.mock('./context/AuthContext.jsx', () => ({
  useAuth: () => mockAuth
}));

// Mock Layout
vi.mock('./components/Layout.jsx', () => ({
  default: ({ children }) => (
    <div data-testid="protected-layout">
      {children}
    </div>
  )
}));

// Mock Pages
vi.mock('./pages/Login.jsx', () => ({
  default: () => <div>Login Page</div>
}));

vi.mock('./pages/Dashboard.jsx', () => ({
  default: () => <div>Dashboard Page</div>
}));

vi.mock('./pages/Hospitals.jsx', () => ({
  default: () => <div>Hospitals Page</div>
}));

vi.mock('./pages/Medicines.jsx', () => ({
  default: () => <div>Medicines Page</div>
}));

vi.mock('./pages/Inventory.jsx', () => ({
  default: () => <div>Inventory Page</div>
}));

vi.mock('./pages/Predictions.jsx', () => ({
  default: () => <div>Predictions Page</div>
}));

vi.mock('./pages/MlForecast.jsx', () => ({
  default: () => <div>ML Forecast Page</div>
}));

vi.mock('./pages/Redistribution.jsx', () => ({
  default: () => <div>Redistribution Page</div>
}));

vi.mock('./pages/Procurement.jsx', () => ({
  default: () => <div>Procurement Page</div>
}));

vi.mock('./pages/Consumption.jsx', () => ({
  default: () => <div>Consumption Page</div>
}));

vi.mock('./pages/StockMovements.jsx', () => ({
  default: () => <div>Stock Movements Page</div>
}));

vi.mock('./pages/Suppliers.jsx', () => ({
  default: () => <div>Suppliers Page</div>
}));

vi.mock('./pages/SupplierPerformance.jsx', () => ({
  default: () => <div>Supplier Performance Page</div>
}));

vi.mock('./pages/Notifications.jsx', () => ({
  default: () => <div>Notifications Page</div>
}));

vi.mock('./pages/Reports.jsx', () => ({
  default: () => <div>Reports Page</div>
}));

vi.mock('./pages/UserManagement.jsx', () => ({
  default: () => <div>User Management Page</div>
}));

function LocationDisplay() {
  const location = useLocation();

  return (
    <div data-testid="current-location">
      {location.pathname}
    </div>
  );
}

function renderApp(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
      <LocationDisplay />
    </MemoryRouter>
  );
}

describe('App Routing Tests', () => {

  beforeEach(() => {
    mockAuth.user = null;
  });

  it('should render login page', () => {
    renderApp('/login');

    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('should redirect unauthenticated user from dashboard to login', () => {
    renderApp('/');

    expect(screen.getByText('Login Page')).toBeInTheDocument();
    expect(screen.getByTestId('current-location'))
      .toHaveTextContent('/login');
  });

  it('should redirect unauthenticated user from hospitals to login', () => {
    renderApp('/hospitals');

    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('should redirect unauthenticated user from medicines to login', () => {
    renderApp('/medicines');

    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('should redirect unauthenticated user from inventory to login', () => {
    renderApp('/inventory');

    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('should redirect unauthenticated user from predictions to login', () => {
    renderApp('/predictions');

    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('should redirect unauthenticated user from ML forecast to login', () => {
    renderApp('/ml-forecast');

    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('should redirect unauthenticated user from redistribution to login', () => {
    renderApp('/redistribution');

    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('should redirect unauthenticated user from procurement to login', () => {
    renderApp('/procurement');

    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('should redirect unauthenticated user from consumption to login', () => {
    renderApp('/consumption');

    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('should redirect unauthenticated user from stock movements to login', () => {
    renderApp('/stock-movements');

    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('should redirect unauthenticated user from suppliers to login', () => {
    renderApp('/suppliers');

    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('should redirect unauthenticated user from supplier performance to login', () => {
    renderApp('/supplier-performance');

    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('should redirect unauthenticated user from notifications to login', () => {
    renderApp('/notifications');

    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('should redirect unauthenticated user from reports to login', () => {
    renderApp('/reports');

    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('should redirect unauthenticated user from user management to login', () => {
    renderApp('/user-management');

    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('should redirect invalid routes to dashboard', () => {
    renderApp('/invalid-route');

    expect(screen.getByTestId('current-location'))
      .toHaveTextContent('/');
  });

});

describe('Authenticated App Routing Tests', () => {

  beforeEach(() => {
    mockAuth.user = {
      name: 'Test Admin',
      role: 'ADMIN'
    };
  });

  const routes = [
    ['/', 'Dashboard Page'],
    ['/hospitals', 'Hospitals Page'],
    ['/medicines', 'Medicines Page'],
    ['/inventory', 'Inventory Page'],
    ['/predictions', 'Predictions Page'],
    ['/ml-forecast', 'ML Forecast Page'],
    ['/redistribution', 'Redistribution Page'],
    ['/procurement', 'Procurement Page'],
    ['/consumption', 'Consumption Page'],
    ['/stock-movements', 'Stock Movements Page'],
    ['/suppliers', 'Suppliers Page'],
    ['/supplier-performance', 'Supplier Performance Page'],
    ['/notifications', 'Notifications Page'],
    ['/reports', 'Reports Page'],
    ['/user-management', 'User Management Page']
  ];

  it.each(routes)(
    'should render %s route correctly',
    (path, expectedPage) => {
      renderApp(path);

      expect(screen.getByText(expectedPage))
        .toBeInTheDocument();

      expect(screen.getByTestId('protected-layout'))
        .toBeInTheDocument();
    }
  );

});

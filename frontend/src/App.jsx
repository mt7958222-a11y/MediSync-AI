import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';

import Layout from './components/Layout.jsx';

import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Hospitals from './pages/Hospitals.jsx';
import MlForecast from './pages/MlForecast.jsx';
import Medicines from './pages/Medicines.jsx';
import Inventory from './pages/Inventory.jsx';
import Predictions from './pages/Predictions.jsx';
import Redistribution from './pages/Redistribution.jsx';
import Procurement from './pages/Procurement.jsx';
import Consumption from './pages/Consumption.jsx';
import StockMovements from './pages/StockMovements.jsx';
import Suppliers from './pages/Suppliers.jsx';
import SupplierPerformance from './pages/SupplierPerformance.jsx';
import Notifications from './pages/Notifications.jsx';
import Reports from './pages/Reports.jsx';
import UserManagement from './pages/UserManagement.jsx';

function Protected({ children }) {
  const { user } = useAuth();

  return user ? (
    <Layout>{children}</Layout>
  ) : (
    <Navigate to="/login" replace />
  );
}

export default function App() {
  return (
    <Routes>
      {/* Authentication */}
      <Route path="/login" element={<Login />} />

      {/* Dashboard */}
      <Route
        path="/"
        element={
          <Protected>
            <Dashboard />
          </Protected>
        }
      />

      {/* Facilities */}
      <Route
        path="/hospitals"
        element={
          <Protected>
            <Hospitals />
          </Protected>
        }
      />

      {/* Medicines */}
      <Route
        path="/medicines"
        element={
          <Protected>
            <Medicines />
          </Protected>
        }
      />

      {/* Inventory */}
      <Route
        path="/inventory"
        element={
          <Protected>
            <Inventory />
          </Protected>
        }
      />

      {/* Predictions */}
      <Route
        path="/predictions"
        element={
          <Protected>
            <Predictions />
          </Protected>
        }
      />

      {/* AI / ML Forecast */}
      <Route
        path="/ml-forecast"
        element={
          <Protected>
            <MlForecast />
          </Protected>
        }
      />

      {/* Redistribution */}
      <Route
        path="/redistribution"
        element={
          <Protected>
            <Redistribution />
          </Protected>
        }
      />

      {/* Procurement */}
      <Route
        path="/procurement"
        element={
          <Protected>
            <Procurement />
          </Protected>
        }
      />

      {/* Consumption */}
      <Route
        path="/consumption"
        element={
          <Protected>
            <Consumption />
          </Protected>
        }
      />

      {/* Stock Movements */}
      <Route
        path="/stock-movements"
        element={
          <Protected>
            <StockMovements />
          </Protected>
        }
      />

      {/* Suppliers */}
      <Route
        path="/suppliers"
        element={
          <Protected>
            <Suppliers />
          </Protected>
        }
      />

      {/* Supplier Analytics */}
      <Route
        path="/supplier-performance"
        element={
          <Protected>
            <SupplierPerformance />
          </Protected>
        }
      />

      {/* Notifications */}
      <Route
        path="/notifications"
        element={
          <Protected>
            <Notifications />
          </Protected>
        }
      />

      {/* Reports */}
      <Route
        path="/reports"
        element={
          <Protected>
            <Reports />
          </Protected>
        }
      />

      {/* User Management */}
      <Route
        path="/user-management"
        element={
          <Protected>
            <UserManagement />
          </Protected>
        }
      />

      {/* Invalid Routes */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
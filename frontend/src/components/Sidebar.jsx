import { NavLink } from 'react-router-dom';

const links = [
  ['/', 'Dashboard'],
  ['/notifications', '🔔 Notifications'],
  ['/inventory', 'Inventory'],
  ['/predictions', 'Predictions'],
  ['/ml-forecast', '🤖 ML Forecast'],
  ['/redistribution', 'Redistribution'],
  ['/procurement', 'Procurement'],
  ['/suppliers', 'Suppliers'],
  ['/supplier-performance', 'Supplier Analytics'],
  ['/consumption', 'Consumption'],
  ['/stock-movements', 'Stock Movements'],
  ['/hospitals', 'Facilities'],
  ['/medicines', 'Medicines'],
  ['/reports', '📊 Reports'],
  ['/user-management', '👥 User Management'],
];

export default function Sidebar() {
  return (
    <nav className="w-52 bg-white border-r border-slate-200 p-3 space-y-1">
      {links.map(([to, label]) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          className={({ isActive }) =>
            `block px-3 py-2 rounded text-sm transition-colors ${
              isActive
                ? 'bg-brand-light text-brand-dark font-semibold'
                : 'text-slate-600 hover:bg-slate-100'
            }`
          }
        >
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
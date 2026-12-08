import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';

const READ_KEY = 'medisync.readNotifications';

export default function Navbar() {
  const { user, logout } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);

  const loadUnreadCount = useCallback(async () => {
    try {
      const results = await Promise.allSettled([
        api.stockout(),
        api.expiry(),
        api.purchaseOrders(),
      ]);

      const ids = [];

      if (results[0].status === 'fulfilled') {
        results[0].value.forEach((item) => {
          if (String(item.riskLevel).toUpperCase() !== 'LOW') {
            ids.push(`stockout-${item.hospitalId}-${item.medicineId}`);
          }
        });
      }

      if (results[1].status === 'fulfilled') {
        results[1].value.forEach((item) => {
          ids.push(`expiry-${item.batchId}`);
        });
      }

      if (results[2].status === 'fulfilled') {
        results[2].value
          .filter((order) => order.status === 'PENDING_APPROVAL')
          .forEach((order) => ids.push(`order-${order.id}`));
      }

      const readIds = JSON.parse(
        localStorage.getItem(READ_KEY) || '[]'
      );

      setUnreadCount(
        ids.filter((id) => !readIds.includes(id)).length
      );
    } catch (error) {
      console.error('Notification count error:', error);
    }
  }, []);

  useEffect(() => {
    loadUnreadCount();

    const interval = setInterval(loadUnreadCount, 30000);

    const handleUpdate = () => loadUnreadCount();

    window.addEventListener(
      'medisync-notifications-updated',
      handleUpdate
    );

    return () => {
      clearInterval(interval);
      window.removeEventListener(
        'medisync-notifications-updated',
        handleUpdate
      );
    };
  }, [loadUnreadCount]);

  return (
    <header className="bg-brand-dark text-white px-6 py-3 flex items-center justify-between">
      <div className="font-semibold tracking-tight">
        MediSync AI
        <span className="text-teal-200 font-normal text-sm ml-2">
          simulated demo data
        </span>
      </div>

      <div className="text-sm flex items-center gap-4">
        <span className="relative">
          🔔
          {unreadCount > 0 && (
            <span className="absolute -top-3 -right-3 bg-red-500 text-white text-xs rounded-full min-w-5 h-5 px-1 flex items-center justify-center">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </span>

        <span>
          {user?.name}
          <span className="text-teal-200"> ({user?.role})</span>
        </span>

        <button
          onClick={logout}
          className="px-3 py-1 rounded bg-white/10 hover:bg-white/20"
        >
          Sign out
        </button>
      </div>
    </header>
  );
}
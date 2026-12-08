// jsx
import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api.js';

const READ_KEY = 'medisync.readNotifications';

export default function Notifications() {
  const [notifications, setNotifications] = useState([]);

  const [readIds, setReadIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(READ_KEY) || '[]');
    } catch {
      return [];
    }
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const results = await Promise.allSettled([
        api.stockout(),
        api.expiry(),
        api.purchaseOrders(),
      ]);

      const alerts = [];

      // Stockout notifications
      if (results[0].status === 'fulfilled') {
        results[0].value.forEach((item) => {
          const risk = String(item.riskLevel || '').toUpperCase();

          if (risk !== 'LOW') {
            alerts.push({
              id: `stockout-${item.hospitalId}-${item.medicineId}`,
              type: 'STOCKOUT',
              title: `Stockout Risk: ${item.medicineName}`,
              message: item.reason || 'Medicine stockout risk detected.',
              hospital: item.hospitalName,
              priority: risk,
              date: null,
            });
          }
        });
      }

      // Expiry notifications
      if (results[1].status === 'fulfilled') {
        results[1].value.forEach((item) => {
          alerts.push({
            id: `expiry-${item.batchId}`,
            type: 'EXPIRY',
            title: `Expiry Alert: ${item.medicineName}`,
            message: item.reason || 'Medicine batch requires expiry review.',
            hospital: item.hospitalName,
            priority: item.expired ? 'EXPIRED' : 'WARNING',
            date: item.expiryDate,
          });
        });
      }

      // Pending purchase order notifications
      if (results[2].status === 'fulfilled') {
        results[2].value
          .filter((order) => order.status === 'PENDING_APPROVAL')
          .forEach((order) => {
            alerts.push({
              id: `order-${order.id}`,
              type: 'PURCHASE_ORDER',
              title: 'Purchase Order Awaiting Approval',
              message: `${order.quantity} units requested from ${order.supplierName}.`,
              hospital: order.hospitalId,
              priority: 'PENDING',
              date: order.createdAt,
            });
          });
      }

      if (results.every((result) => result.status === 'rejected')) {
        throw new Error(
          'Unable to load notifications. Please check the backend.'
        );
      }

      const priority = {
        EXPIRED: 1,
        CRITICAL: 2,
        HIGH: 3,
        WARNING: 4,
        MEDIUM: 5,
        PENDING: 6,
      };

      alerts.sort(
        (a, b) =>
          (priority[a.priority] || 7) -
          (priority[b.priority] || 7)
      );

      setNotifications(alerts);
    } catch (err) {
      setError(err.message || 'Failed to load notifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load and automatic refresh
  useEffect(() => {
    loadNotifications();

    const interval = setInterval(() => {
      loadNotifications();
    }, 30000);

    return () => clearInterval(interval);
  }, [loadNotifications]);

  // Synchronize unread count with Navbar
  const notifyNavbar = useCallback(() => {
    window.dispatchEvent(
      new Event('medisync-notifications-updated')
    );
  }, []);

  // Mark individual notification as read
  function markAsRead(id) {
    const updated = [...new Set([...readIds, id])];

    setReadIds(updated);
    localStorage.setItem(READ_KEY, JSON.stringify(updated));

    notifyNavbar();
  }

  // Mark all notifications as read
  function markAllAsRead() {
    const allIds = notifications.map((item) => item.id);

    setReadIds(allIds);
    localStorage.setItem(READ_KEY, JSON.stringify(allIds));

    notifyNavbar();
  }

  const unreadCount = notifications.filter(
    (item) => !readIds.includes(item.id)
  ).length;

  const readCount = notifications.length - unreadCount;

  function getStyle(priority) {
    if (priority === 'EXPIRED' || priority === 'CRITICAL') {
      return 'bg-red-100 text-red-700';
    }

    if (priority === 'HIGH' || priority === 'WARNING') {
      return 'bg-orange-100 text-orange-700';
    }

    if (priority === 'PENDING') {
      return 'bg-blue-100 text-blue-700';
    }

    return 'bg-yellow-100 text-yellow-700';
  }

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Notification Center
          </h1>

          <p className="text-sm text-slate-500 mt-1">
            Monitor important medicine supply alerts and activities.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={markAllAsRead}
            disabled={unreadCount === 0}
            className="px-4 py-2 text-sm rounded bg-slate-200 hover:bg-slate-300 disabled:opacity-50"
          >
            Mark All Read
          </button>

          <button
            onClick={loadNotifications}
            disabled={loading}
            className="px-4 py-2 text-sm rounded bg-brand text-white hover:opacity-90 disabled:opacity-50"
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

        <div className="bg-white border rounded-lg p-4">
          <p className="text-sm text-slate-500">
            Total Notifications
          </p>

          <p className="text-3xl font-bold mt-2">
            {notifications.length}
          </p>
        </div>

        <div className="bg-white border rounded-lg p-4">
          <p className="text-sm text-slate-500">
            Unread Notifications
          </p>

          <p className="text-3xl font-bold text-red-600 mt-2">
            {unreadCount}
          </p>
        </div>

        <div className="bg-white border rounded-lg p-4">
          <p className="text-sm text-slate-500">
            Read Notifications
          </p>

          <p className="text-3xl font-bold text-green-600 mt-2">
            {readCount}
          </p>
        </div>

      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded">
          {error}
        </div>
      )}

      {/* Loading */}
      {loading ? (
        <div className="bg-white rounded-lg border p-8 text-center text-slate-500">
          Loading notifications...
        </div>

      ) : notifications.length === 0 ? (

        <div className="bg-white rounded-lg border p-10 text-center">
          <h2 className="font-semibold text-lg text-slate-700">
            No notifications
          </h2>

          <p className="text-sm text-slate-500 mt-2">
            There are currently no active alerts or pending approvals.
          </p>
        </div>

      ) : (

        /* Notification List */
        <div className="space-y-3">

          {notifications.map((item) => {
            const isRead = readIds.includes(item.id);

            return (
              <div
                key={item.id}
                className={`bg-white border rounded-lg p-4 ${
                  isRead
                    ? 'opacity-70'
                    : 'border-l-4 border-l-blue-500'
                }`}
              >

                <div className="flex flex-wrap justify-between gap-3">

                  <div className="flex-1">

                    <div className="flex flex-wrap items-center gap-2">

                      <h3 className="font-semibold text-slate-800">
                        {item.title}
                      </h3>

                      <span
                        className={`text-xs px-2 py-1 rounded-full ${getStyle(
                          item.priority
                        )}`}
                      >
                        {item.priority}
                      </span>

                      {!isRead && (
                        <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full">
                          NEW
                        </span>
                      )}

                    </div>

                    <p className="text-sm text-slate-600 mt-2">
                      {item.message}
                    </p>

                    <div className="text-xs text-slate-400 mt-3 space-y-1">

                      <p>
                        Facility: {item.hospital || 'Not specified'}
                      </p>

                      <p>
                        Category: {item.type.replace('_', ' ')}
                      </p>

                      {item.date && (
                        <p>Date: {item.date}</p>
                      )}

                    </div>

                  </div>

                  {!isRead && (
                    <button
                      onClick={() => markAsRead(item.id)}
                      className="text-sm text-blue-600 hover:underline"
                    >
                      Mark as Read
                    </button>
                  )}

                  {isRead && (
                    <span className="text-sm text-green-600">
                      Read
                    </span>
                  )}

                </div>

              </div>
            );
          })}

        </div>
      )}

    </div>
  );
}
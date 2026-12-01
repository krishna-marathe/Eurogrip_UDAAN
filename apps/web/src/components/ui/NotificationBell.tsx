import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../lib/api';

interface NotificationItem {
  id: string;
  eventType: string;
  title: string;
  body: string;
  linkPath: string | null;
  isRead: boolean;
  createdAt: string;
}

export function NotificationBell() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const notifQuery = useQuery<{
    notifications: NotificationItem[];
    unreadCount: number;
  }>({
    queryKey: ['notifications'],
    queryFn: () => apiFetch('/notifications'),
    refetchInterval: 30000,
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/notifications/${id}/read`, { method: 'POST' }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllMutation = useMutation({
    mutationFn: () => apiFetch('/notifications/read-all', { method: 'POST' }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const unread = notifQuery.data?.unreadCount ?? 0;
  const items = notifQuery.data?.notifications ?? [];

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={`Notifications (${unread} unread)`}
        onClick={() => setOpen((v) => !v)}
        className="relative min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md border border-gray-200 bg-white hover:bg-gray-50"
      >
        <Bell className="w-4 h-4 text-brand-charcoal" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 px-1.5 py-0.5 rounded-full bg-brand-orange text-white text-[10px] font-bold">
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-white border border-gray-200 rounded-lg shadow-lg z-50 p-3 space-y-2">
          <div className="flex items-center justify-between border-b border-gray-100 pb-2">
            <span className="text-xs font-semibold text-brand-charcoal">
              Notifications ({unread} unread)
            </span>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => markAllMutation.mutate()}
                className="inline-flex items-center gap-1 text-[11px] text-brand-orange font-semibold hover:underline"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <p className="text-xs text-gray-500 py-4 text-center">
              No notifications yet.
            </p>
          ) : (
            <ul className="max-h-72 overflow-y-auto divide-y divide-gray-100">
              {items.slice(0, 10).map((n) => (
                <li
                  key={n.id}
                  className={`py-2 text-xs space-y-1 ${
                    n.isRead ? 'opacity-70' : 'font-medium'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-brand-charcoal">{n.title}</span>
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => markReadMutation.mutate(n.id)}
                        className="text-[10px] text-brand-orange hover:underline shrink-0"
                      >
                        Read
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-gray-600">{n.body}</p>
                  {n.linkPath && (
                    <Link
                      to={n.linkPath}
                      onClick={() => setOpen(false)}
                      className="inline-block text-[11px] text-brand-orange font-semibold hover:underline"
                    >
                      Open →
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

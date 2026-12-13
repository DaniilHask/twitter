import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Mail, FileText, CheckCheck } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

interface NotificationGroup {
  id: string;
  name: string;
  slug?: string | null;
  avatarUrl?: string | null;
}

interface NotificationItem {
  id: string;
  type: 'NEW_POST' | 'NEW_MESSAGE' | 'NEW_GROUP_POST' | string;
  message: string;
  link: string;
  isRead: boolean;
  createdAt: string;
  actor: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl?: string | null;
  };
  group?: NotificationGroup | null;
}

export function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const { socket, setUnreadNotifications } = useAuth();
  const navigate = useNavigate();

  const loadNotifications = async () => {
    const { data } = await api.get('/notifications');
    setItems(data.items);
    setUnreadNotifications(data.unreadCount);
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const handleNew = (notif: NotificationItem) => {
      setItems((prev) => [notif, ...prev]);
    };
    socket.on('notification:new', handleNew);
    return () => {
      socket.off('notification:new', handleNew);
    };
  }, [socket]);

  const handleOpenNotification = async (notif: NotificationItem) => {
    if (!notif.isRead) {
      await api.patch(`/notifications/${notif.id}/read`);
      setUnreadNotifications((prev) => Math.max(0, prev - 1));
    }
    navigate(notif.link);
  };

  const handleReadAll = async () => {
    await api.patch('/notifications/read-all');
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadNotifications(0);
  };

  return (
    <div>
      <header className="sticky top-0 bg-black/80 backdrop-blur border-b border-zinc-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2 font-bold text-xl">
          <Bell size={22} className="text-sky-500" />
          <span>Notification</span>
        </div>
        {items.some((n) => !n.isRead) && (
          <button
            onClick={handleReadAll}
            className="flex items-center gap-1.5 text-xs text-sky-500 hover:underline"
          >
            <CheckCheck size={16} /> Read All
          </button>
        )}
      </header>

      {items.length === 0 ? (
        <p className="p-8 text-center text-zinc-500">You don't have any notifications yet.</p>
      ) : (
        <div>
          {items.map((n) => {
            const isGroupNotif = Boolean(n.group || n.type === 'NEW_GROUP_POST');
            const avatarSrc = isGroupNotif
              ? n.group?.avatarUrl ||
                `https://api.dicebear.com/9.x/identicon/svg?seed=${encodeURIComponent(
                  n.group?.slug || n.group?.name || n.link,
                )}`
              : n.actor.avatarUrl ||
                `https://api.dicebear.com/9.x/identicon/svg?seed=${encodeURIComponent(
                  n.actor.username,
                )}`;
            const avatarAlt = isGroupNotif
              ? n.group?.name || n.actor.displayName
              : n.actor.displayName;

            return (
              <button
                key={n.id}
                onClick={() => handleOpenNotification(n)}
                className={`w-full text-left flex items-start gap-3 p-4 border-b border-zinc-800 hover:bg-zinc-950 transition ${
                  !n.isRead ? 'bg-sky-950/20' : ''
                }`}
              >
                <div className="mt-1">
                  {n.type === 'NEW_MESSAGE' ? (
                    <Mail size={20} className="text-sky-500" />
                  ) : (
                    <FileText size={20} className="text-emerald-500" />
                  )}
                </div>

                <img
                  src={avatarSrc}
                  alt={avatarAlt}
                  className={`w-10 h-10 object-cover shrink-0 ${
                    isGroupNotif ? 'rounded-xl' : 'rounded-full'
                  }`}
                />

                <div className="flex-1 min-w-0">
                  <p
                    className={`text-sm ${
                      !n.isRead ? 'font-bold text-white' : 'text-zinc-300'
                    }`}
                  >
                    {n.message}
                  </p>
                  <span className="text-xs text-zinc-500">
                    {new Date(n.createdAt).toLocaleString([], {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </span>
                </div>

                {!n.isRead && (
                  <span className="w-2.5 h-2.5 rounded-full bg-sky-500 mt-2 shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, Mail, FileText, CheckCheck, Loader2 } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/useAuth"
import {
  useInfiniteScroll,
  type PaginatedResponse,
} from "../hooks/useInfiniteScroll";

interface NotificationGroup {
  id: string;
  name: string;
  slug?: string | null;
  avatarUrl?: string | null;
}

interface NotificationItem {
  id: string;
  type: "NEW_POST" | "NEW_MESSAGE" | "NEW_GROUP_POST" | string;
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

interface NotificationsApiResponse extends PaginatedResponse<NotificationItem> {
  unreadCount?: number;
}

const PAGE_LIMIT = 15;

export function NotificationsPage() {
  const [total, setTotal] = useState(0);
  const { socket, setUnreadNotifications } = useAuth();
  const navigate = useNavigate();

  const fetchNotificationsPage = useCallback(
    async (pageNum: number) => {
      const { data } = await api.get<
        NotificationsApiResponse | NotificationItem[]
      >(`/notifications?page=${pageNum}&limit=${PAGE_LIMIT}`);

      if (Array.isArray(data)) {
        if (pageNum === 1) setTotal(data.length);
        return data;
      }

      const items = Array.isArray(data?.items)
        ? data.items
        : Array.isArray(data?.data)
          ? data.data
          : [];

      if (typeof data?.unreadCount === "number") {
        setUnreadNotifications(data.unreadCount);
      }

      if (typeof data?.meta?.total === "number") {
        setTotal(data.meta.total);
      } else if (pageNum === 1) {
        setTotal(items.length);
      }

      return data;
    },
    [setUnreadNotifications],
  );

  const { items, setItems, hasMore, loading, loadingMore, loadMore } =
    useInfiniteScroll<NotificationItem>({
      fetchPage: fetchNotificationsPage,
      limit: PAGE_LIMIT,
      autoLoad: false,
    });

  useEffect(() => {
    if (!socket) return;

    const handleNew = (notif: NotificationItem) => {
      setItems((prev) =>
        prev.some((n) => n.id === notif.id) ? prev : [notif, ...prev],
      );
      setTotal((prev) => prev + 1);
    };

    socket.on("notification:new", handleNew);
    return () => {
      socket.off("notification:new", handleNew);
    };
  }, [socket, setItems]);

  const resolveNotificationTarget = (rawLink: string): string => {
    if (!rawLink) return "/";
    if (!rawLink.startsWith("/posts/")) {
      return rawLink.startsWith("/") ? rawLink : `/${rawLink}`;
    }

    const withoutPrefix = rawLink.replace(/^\/posts\//, "");
    const [idPart, queryAndHash = ""] = withoutPrefix.split(/(?=[?#])/);
    const params = new URLSearchParams(
      queryAndHash.startsWith("?") ? queryAndHash.slice(1) : "",
    );

    const hashMatch = queryAndHash.match(/#comment-([^&]+)/);
    const commentId = params.get("comment") || hashMatch?.[1];

    if (!idPart) return "/";
    return commentId
      ? `/?post=${encodeURIComponent(idPart)}&comment=${encodeURIComponent(commentId)}`
      : `/?post=${encodeURIComponent(idPart)}`;
  };

const handleOpenNotification = async (notif: NotificationItem) => {
    if (!notif.isRead) {
      try {
        await api.patch(`/notifications/${notif.id}/read`);
        setItems((prev) =>
          prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n)),
        );
        setUnreadNotifications((prev) => Math.max(0, prev - 1));
      } catch (err) {
        console.warn("Failed to mark notification as read:", err);
      }
    }

    navigate(resolveNotificationTarget(notif.link));
  };

  const handleReadAll = async () => {
    await api.patch("/notifications/read-all");
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadNotifications(0);
  };

  const hasUnread = items.some((n) => !n.isRead);

  return (
    <div className="min-h-screen text-slate-100">
      <header className="sticky top-0 z-10 bg-[#050f13]/85 backdrop-blur-xl border-b border-teal-900/35 px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-teal-500/15 border border-teal-400/30 flex items-center justify-center text-teal-300 shrink-0">
            <Bell size={18} />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-white truncate">
              Notifications
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              {loading
                ? "Loading notifications..."
                : `${total} ${total === 1 ? "notification" : "notifications"}`}
            </p>
          </div>
        </div>

        {hasUnread && (
          <button
            type="button"
            onClick={handleReadAll}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#08171c] border border-teal-500/25 hover:border-teal-400/50 text-xs font-semibold text-teal-300 transition cursor-pointer shrink-0"
          >
            <CheckCheck size={15} />
            <span>Read all</span>
          </button>
        )}
      </header>

      {loading ? (
        <div className="p-8 text-center text-sm text-slate-400">
          Loading notifications...
        </div>
      ) : items.length === 0 ? (
        <div className="p-8 text-center space-y-1.5">
          <p className="text-slate-300 font-medium">
            You don&apos;t have any notifications yet.
          </p>
          <p className="text-xs text-slate-500">
            New posts, group updates, and messages will appear here.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-teal-900/25">
          {items.map((n) => {
            const isGroupNotif = Boolean(
              n.group || n.type === "NEW_GROUP_POST",
            );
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
                type="button"
                onClick={() => handleOpenNotification(n)}
                className={`w-full text-left flex items-start gap-3.5 p-4 sm:px-6 hover:bg-[#07151a]/60 transition cursor-pointer ${
                  !n.isRead ? "bg-teal-950/20" : ""
                }`}
              >
                <div className="mt-1 shrink-0">
                  {n.type === "NEW_MESSAGE" ? (
                    <Mail size={19} className="text-sky-400" />
                  ) : (
                    <FileText size={19} className="text-teal-400" />
                  )}
                </div>

                <img
                  src={avatarSrc}
                  alt={avatarAlt}
                  className={`w-10 h-10 object-cover bg-[#08171c] border border-teal-500/20 shrink-0 ${
                    isGroupNotif ? "rounded-xl" : "rounded-full"
                  }`}
                />

                <div className="flex-1 min-w-0">
                  <p
                    className={`text-sm leading-snug ${
                      !n.isRead ? "font-semibold text-white" : "text-slate-300"
                    }`}
                  >
                    {n.message}
                  </p>
                  <span className="text-xs text-slate-500 mt-1 block">
                    {new Date(n.createdAt).toLocaleString([], {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </span>
                </div>

                {!n.isRead && (
                  <span className="w-2.5 h-2.5 rounded-full bg-teal-400 mt-2 shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      )}

      {!loading && hasMore && (
        <button
          type="button"
          disabled={loadingMore}
          onClick={loadMore}
          className="w-full py-4 text-sky-400 hover:bg-[#07151a]/60 disabled:opacity-50 transition text-sm font-medium cursor-pointer inline-flex items-center justify-center gap-2"
        >
          {loadingMore && <Loader2 size={15} className="animate-spin" />}
          <span>{loadingMore ? "Loading..." : "Load more"}</span>
        </button>
      )}
    </div>
  );
}

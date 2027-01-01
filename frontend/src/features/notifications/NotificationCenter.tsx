import { useEffect, useRef } from "react";
import { CheckCheck, Loader2, X } from "lucide-react";
import { toast } from "react-hot-toast";
import { useTranslation } from "../../i18n/useTranslation";

import {
  useGetNotificationsQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
} from "./notificationsApi";

function formatNotificationDate(timestamp: number) {
  return new Date(timestamp * 1000).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

interface NotificationCenterProps {
  userId: string | null;
  isOpen: boolean;
  anchor: HTMLElement | null;
  onClose: () => void;
}

export default function NotificationCenter({
  userId,
  isOpen,
  anchor,
  onClose,
}: NotificationCenterProps) {
  const { t } = useTranslation();
  const panelRef = useRef<HTMLElement>(null);
  const {
    data,
    isLoading,
    isError,
    refetch,
  } = useGetNotificationsQuery(userId ?? "", {
    skip: !isOpen || !userId,
    pollingInterval: isOpen ? 60_000 : 0,
    refetchOnFocus: true,
  });
  const [markRead] = useMarkNotificationReadMutation();
  const [markAllRead, { isLoading: isMarkingAll }] = useMarkAllNotificationsReadMutation();
  const notifications = data?.notifications ?? [];
  const unreadCount = data?.unread_count ?? 0;

  useEffect(() => {
    if (!isOpen) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (panelRef.current?.contains(target) || anchor?.contains(target)) return;
      onClose();
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
        anchor?.focus();
      }
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [anchor, isOpen, onClose]);

  const handleMarkRead = async (notificationId: string) => {
    if (!userId) return;
    try {
      await markRead({ userId, notificationId }).unwrap();
    } catch {
      toast.error("Could not mark this notification as read.");
    }
  };

  const handleMarkAllRead = async () => {
    if (!userId) return;
    try {
      await markAllRead(userId).unwrap();
    } catch {
      toast.error("Could not mark notifications as read.");
    }
  };

  if (!isOpen || !userId) return null;

  return (
    <section
      ref={panelRef}
      id="notification-center"
      role="dialog"
      aria-label="Notifications"
      className="absolute right-0 top-[calc(100%+0.65rem)] z-[100] flex max-h-[min(32rem,calc(100dvh-5rem))] w-[min(22rem,calc(100vw-2rem))] origin-top-right flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#16171A]/95 text-zinc-100 shadow-2xl shadow-black/40 backdrop-blur-xl animate-scale-in"
    >
      <header className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div>
          <h2 className="text-sm font-bold">{t.topbar.notifications}</h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            {unreadCount ? `${unreadCount} unread` : "You’re all caught up"}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {unreadCount > 0 && (
            <button
              type="button"
              disabled={isMarkingAll}
              onClick={() => void handleMarkAllRead()}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-[#D4AF37]/10 disabled:opacity-50"
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Mark all read
            </button>
          )}
          <button
            type="button"
            aria-label="Close notifications"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/5 hover:text-zinc-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="min-h-20 overflow-y-auto">
        {isLoading && (
          <div className="flex items-center justify-center gap-2 p-8 text-sm text-zinc-400">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Loading notifications…
          </div>
        )}
        {isError && (
          <div className="p-5 text-center text-sm text-red-300">
            Could not load notifications.{" "}
            <button type="button" onClick={() => void refetch()} className="font-semibold underline">
              Try again
            </button>
          </div>
        )}
        {!isLoading && !isError && notifications.length === 0 && (
          <p className="p-8 text-center text-sm text-zinc-400">
            Payment decisions and account updates will appear here.
          </p>
        )}
        {!isError && notifications.map((notification) => (
          <article
            key={notification.id}
            className={`border-b border-white/[0.06] px-4 py-3 last:border-0 ${notification.read_at ? "" : "bg-[#D4AF37]/[0.06]"}`}
          >
            <div className="flex items-start gap-3">
              {!notification.read_at && (
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#D4AF37]" aria-label="Unread" />
              )}
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold">{notification.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-zinc-300">{notification.body}</p>
                <p className="mt-2 text-[11px] text-zinc-500">
                  {formatNotificationDate(notification.created_at)}
                </p>
              </div>
              {!notification.read_at && (
                <button
                  type="button"
                  aria-label={`Mark ${notification.title} as read`}
                  onClick={() => void handleMarkRead(notification.id)}
                  className="shrink-0 rounded-lg px-2 py-1 text-[11px] font-semibold text-amber-300 transition hover:bg-[#D4AF37]/10"
                >
                  Read
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

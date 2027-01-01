import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bell, CheckCheck, Loader2 } from "lucide-react";
import { toast } from "react-hot-toast";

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

export default function NotificationCenter({ userId }: { userId: string | null }) {
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const {
    data,
    isLoading,
    isError,
    refetch,
  } = useGetNotificationsQuery(userId ?? "", {
    skip: !userId,
    pollingInterval: 60_000,
    refetchOnFocus: true,
  });
  const [markRead] = useMarkNotificationReadMutation();
  const [markAllRead, { isLoading: isMarkingAll }] = useMarkAllNotificationsReadMutation();
  const notifications = data?.notifications ?? [];
  const unreadCount = data?.unread_count ?? 0;

  useEffect(() => {
    if (!isOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        buttonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isOpen]);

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

  if (!userId) return null;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
        aria-expanded={isOpen}
        aria-controls="notification-center"
        onClick={() => setIsOpen((open) => !open)}
        className="fixed right-4 top-4 z-[70] inline-flex h-11 w-11 items-center justify-center rounded-full border border-black/10 bg-[rgb(var(--sa-surface))] text-stone-700 shadow-lg transition hover:bg-black/[0.04] dark:border-white/10 dark:text-zinc-100 dark:hover:bg-white/[0.08]"
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-amber-500 px-1 text-center text-[10px] font-bold leading-5 text-stone-950">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && createPortal(
        <section
          id="notification-center"
          role="dialog"
          aria-label="Notifications"
          className="fixed right-4 top-16 z-[80] flex max-h-[min(32rem,calc(100dvh-5rem))] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-black/10 bg-[rgb(var(--sa-surface))] shadow-2xl dark:border-white/10"
        >
          <header className="flex items-center justify-between border-b border-black/[0.08] px-4 py-3 dark:border-white/10">
            <div>
              <h2 className="text-sm font-bold text-stone-900 dark:text-zinc-100">Notifications</h2>
              <p className="mt-0.5 text-xs text-stone-500 dark:text-zinc-400">
                {unreadCount ? `${unreadCount} unread` : "You’re all caught up"}
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                disabled={isMarkingAll}
                onClick={() => void handleMarkAllRead()}
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-500/10 disabled:opacity-50 dark:text-amber-300"
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Mark all read
              </button>
            )}
          </header>

          <div className="min-h-20 overflow-y-auto">
            {isLoading && (
              <div className="flex items-center justify-center gap-2 p-8 text-sm text-stone-500 dark:text-zinc-400">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Loading notifications…
              </div>
            )}
            {isError && (
              <div className="p-5 text-center text-sm text-red-700 dark:text-red-300">
                Could not load notifications.{" "}
                <button type="button" onClick={() => void refetch()} className="font-semibold underline">
                  Try again
                </button>
              </div>
            )}
            {!isLoading && !isError && notifications.length === 0 && (
              <p className="p-8 text-center text-sm text-stone-500 dark:text-zinc-400">
                Payment decisions and account updates will appear here.
              </p>
            )}
            {!isError && notifications.map((notification) => (
              <article
                key={notification.id}
                className={`border-b border-black/[0.06] px-4 py-3 last:border-0 dark:border-white/[0.06] ${notification.read_at ? "" : "bg-amber-500/[0.06]"}`}
              >
                <div className="flex items-start gap-3">
                  {!notification.read_at && (
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-amber-500" aria-label="Unread" />
                  )}
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                      {notification.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-zinc-300">
                      {notification.body}
                    </p>
                    <p className="mt-2 text-[11px] text-stone-500 dark:text-zinc-500">
                      {formatNotificationDate(notification.created_at)}
                    </p>
                  </div>
                  {!notification.read_at && (
                    <button
                      type="button"
                      aria-label={`Mark ${notification.title} as read`}
                      onClick={() => void handleMarkRead(notification.id)}
                      className="shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-500/10 dark:text-amber-300"
                    >
                      Read
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>,
        document.body,
      )}
    </>
  );
}

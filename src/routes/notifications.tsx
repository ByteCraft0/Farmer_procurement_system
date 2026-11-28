import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { Bell, Check, CheckCheck, Filter, ArrowLeft } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/AppShell";
import { useSession } from "@/hooks/useAuth";
import {
  fetchUserNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  type AppNotification,
} from "@/lib/marketplaceApi";

export const Route = createFileRoute("/notifications")({
  head: () => ({
    meta: [
      { title: "Notification History — AGRONEX" },
      {
        name: "description",
        content: "View all platform alerts, booking updates, order milestones, and messages.",
      },
    ],
  }),
  component: NotificationsPage,
});

function NotificationsPage() {
  const { user, loading } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [filter, setFilter] = useState<"all" | "unread">("all");

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/auth" });
    }
  }, [user, loading, navigate]);

  const { data: notifications = [], isLoading } = useQuery<AppNotification[]>({
    queryKey: ["app_notifications", user?.id],
    queryFn: () => (user?.id ? fetchUserNotifications(user.id) : Promise.resolve([])),
    enabled: !!user?.id,
    refetchInterval: 5000,
  });

  const markRead = useMutation({
    mutationFn: (id: number) => markNotificationAsRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["app_notifications", user?.id] });
      queryClient.invalidateQueries({ queryKey: ["notifications", user?.id] });
    },
    onError: () => toast.error("Could not update notification"),
  });

  const markAllRead = useMutation({
    mutationFn: () => markAllNotificationsAsRead(),
    onSuccess: () => {
      toast.success("All notifications marked as read");
      queryClient.invalidateQueries({ queryKey: ["app_notifications", user?.id] });
      queryClient.invalidateQueries({ queryKey: ["notifications", user?.id] });
    },
    onError: () => toast.error("Could not update notifications"),
  });

  const filteredNotifications = notifications.filter((n) => {
    if (filter === "unread") return n.status === "pending";
    return true;
  });

  const unreadCount = notifications.filter((n) => n.status === "pending").length;

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-6 animate-rise">
        {/* Header */}
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl glass border border-white/10 p-6 sm:p-8 shadow-xl">
          <div className="space-y-1">
            <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-grain">
              Account Alerts & Updates
            </span>
            <h1 className="font-display text-3xl sm:text-4xl tracking-tight text-paper">
              Notification History
            </h1>
            <p className="text-xs text-muted-foreground">
              Review government queue updates, order status changes, and marketplace negotiations.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {unreadCount > 0 && (
              <button
                onClick={() => markAllRead.mutate()}
                disabled={markAllRead.isPending}
                className="btn-press flex items-center gap-1.5 rounded-xl bg-grain px-4 py-2 text-xs font-semibold text-ink shadow-md shadow-grain/20 disabled:opacity-50"
              >
                <CheckCheck className="size-4" />
                <span>Mark All Read ({unreadCount})</span>
              </button>
            )}
          </div>
        </section>

        {/* Filter Bar */}
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex gap-2">
            <button
              onClick={() => setFilter("all")}
              className={`rounded-xl px-4 py-2 text-xs font-medium transition-all ${
                filter === "all"
                  ? "bg-grain text-ink font-semibold shadow-sm"
                  : "border border-white/10 bg-white/5 text-paper/70 hover:bg-white/10"
              }`}
            >
              All Notifications ({notifications.length})
            </button>
            <button
              onClick={() => setFilter("unread")}
              className={`rounded-xl px-4 py-2 text-xs font-medium transition-all ${
                filter === "unread"
                  ? "bg-grain text-ink font-semibold shadow-sm"
                  : "border border-white/10 bg-white/5 text-paper/70 hover:bg-white/10"
              }`}
            >
              Unread Only ({unreadCount})
            </button>
          </div>
        </div>

        {/* Notifications List */}
        <div className="rounded-3xl glass border border-white/10 overflow-hidden shadow-xl">
          {isLoading ? (
            <div className="p-12 text-center text-xs font-mono text-muted-foreground">
              Loading notification records...
            </div>
          ) : filteredNotifications.length === 0 ? (
            <div className="p-16 text-center space-y-2">
              <Bell className="size-8 mx-auto text-muted-foreground/40 mb-3" />
              <p className="font-semibold text-sm text-paper">No notifications found</p>
              <p className="text-xs text-muted-foreground">
                {filter === "unread"
                  ? "You have no unread notifications."
                  : "Your notification history is empty."}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {filteredNotifications.map((n) => {
                const isNew = n.status === "pending";
                return (
                  <div
                    key={n.id}
                    className={`p-5 transition-colors ${
                      isNew ? "bg-grain/10 border-l-4 border-grain" : "hover:bg-white/5"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-center gap-2">
                          <span
                            className={`size-2 rounded-full ${
                              isNew ? "bg-grain" : "bg-muted-foreground/30"
                            }`}
                          />
                          <h3 className="font-semibold text-sm text-paper">
                            {n.title || "Notification"}
                          </h3>
                          {isNew && (
                            <span className="rounded-full bg-grain/20 px-2 py-0.5 text-[10px] font-mono text-grain font-medium">
                              New
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-paper/85 leading-relaxed">{n.message}</p>

                        <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground pt-1">
                          {new Date(n.created_at).toLocaleString()}
                        </p>
                      </div>

                      {isNew && (
                        <button
                          onClick={() => markRead.mutate(n.id)}
                          disabled={markRead.isPending}
                          className="btn-press flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-paper/80 hover:bg-grain hover:text-ink transition-colors"
                        >
                          <Check className="size-3.5" />
                          <span>Mark Read</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

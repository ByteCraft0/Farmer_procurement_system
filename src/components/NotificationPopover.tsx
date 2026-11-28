import { useState, useRef, useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell, Check, CheckCheck, X, ChevronRight, AlertCircle } from "lucide-react";
import { useSession } from "@/hooks/useAuth";
import {
  fetchUserNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  type AppNotification,
} from "@/lib/marketplaceApi";
import { toast } from "sonner";

export function NotificationPopover() {
  const { user } = useSession();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const { data: notifications = [], isLoading } = useQuery<AppNotification[]>({
    queryKey: ["app_notifications", user?.id],
    queryFn: () => (user?.id ? fetchUserNotifications(user.id) : Promise.resolve([])),
    enabled: !!user?.id,
    refetchInterval: 5000,
  });

  const unreadCount = notifications.filter((n) => n.status === "pending").length;

  // Mark single as read
  const markRead = useMutation({
    mutationFn: (id: number) => markNotificationAsRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["app_notifications", user?.id] });
      queryClient.invalidateQueries({ queryKey: ["notifications", user?.id] });
    },
    onError: () => toast.error("Could not update notification"),
  });

  // Mark all as read
  const markAllRead = useMutation({
    mutationFn: () => markAllNotificationsAsRead(),
    onSuccess: () => {
      toast.success("All notifications marked as read");
      queryClient.invalidateQueries({ queryKey: ["app_notifications", user?.id] });
      queryClient.invalidateQueries({ queryKey: ["notifications", user?.id] });
    },
    onError: () => toast.error("Could not update notifications"),
  });

  // Click outside listener
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  if (!user) return null;

  return (
    <div className="relative" ref={containerRef}>
      {/* Bell Trigger Button */}
      <button
        onClick={() => setIsOpen((prev) => !prev)}
        className="btn-press relative rounded-lg border border-white/10 bg-white/5 p-2 text-paper/80 transition-colors hover:bg-white/10 hover:text-paper"
        title="Notifications"
        aria-label="Notifications"
        aria-expanded={isOpen}
      >
        <Bell className="size-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-grain text-[9px] font-bold text-ink shadow-sm">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* Bounded Notification Popover */}
      {isOpen && (
        <div
          className="motion-dialog-enter absolute right-0 mt-2 z-50 w-[360px] sm:w-[400px] rounded-2xl border border-white/15 bg-field-deep/98 shadow-2xl backdrop-blur-2xl overflow-hidden"
          style={{ maxHeight: "460px" }}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 bg-white/5">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-xs text-paper">Notifications</span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-grain/20 border border-grain/30 px-2 py-0.5 text-[10px] font-mono text-grain font-medium">
                  {unreadCount} unread
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  onClick={() => markAllRead.mutate()}
                  disabled={markAllRead.isPending}
                  className="btn-press flex items-center gap-1 text-[11px] font-mono text-grain hover:underline disabled:opacity-50"
                  title="Mark all as read"
                >
                  <CheckCheck className="size-3" />
                  <span>Mark all read</span>
                </button>
              )}
              <button
                onClick={() => setIsOpen(false)}
                className="rounded-md p-1 text-muted-foreground hover:bg-white/10 hover:text-paper"
                aria-label="Close"
              >
                <X className="size-3.5" />
              </button>
            </div>
          </div>

          {/* Internal Scrollable Content (Bounded Max-Height) */}
          <div className="overflow-y-auto divide-y divide-white/5" style={{ maxHeight: "340px" }}>
            {isLoading ? (
              <div className="p-8 text-center text-xs text-muted-foreground font-mono">
                Loading notifications...
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-8 text-center text-xs text-muted-foreground space-y-1">
                <Bell className="size-6 mx-auto text-muted-foreground/40 mb-2" />
                <p>No notifications yet.</p>
                <p className="text-[10px] text-muted-foreground/60">
                  Updates on your bookings, orders, and messages will appear here.
                </p>
              </div>
            ) : (
              notifications.slice(0, 15).map((n) => {
                const isNew = n.status === "pending";
                return (
                  <div
                    key={n.id}
                    className={`p-3.5 text-xs transition-colors ${
                      isNew ? "bg-grain/10 border-l-2 border-grain" : "hover:bg-white/5"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 mb-1">
                          <span
                            className={`size-1.5 rounded-full ${isNew ? "bg-grain" : "bg-muted-foreground/30"}`}
                          />
                          <p className="font-semibold text-xs text-paper truncate">
                            {n.title || "Notification"}
                          </p>
                        </div>
                        <p className="text-xs text-paper/80 leading-relaxed line-clamp-2">
                          {n.message}
                        </p>
                        <p className="mt-1 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                          {new Date(n.created_at).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}{" "}
                          • {new Date(n.created_at).toLocaleDateString()}
                        </p>
                      </div>

                      {isNew && (
                        <button
                          onClick={() => markRead.mutate(n.id)}
                          disabled={markRead.isPending}
                          className="btn-press shrink-0 rounded-lg border border-white/10 bg-white/5 p-1.5 text-[10px] text-paper/80 hover:bg-grain hover:text-ink transition-colors"
                          title="Mark read"
                        >
                          <Check className="size-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer with Link to Dedicated History Page */}
          <div className="border-t border-white/10 p-2.5 bg-white/5 text-center">
            <Link
              to="/notifications"
              onClick={() => setIsOpen(false)}
              className="inline-flex items-center gap-1 text-[11px] font-mono text-grain hover:underline font-medium"
            >
              <span>View All Notification History</span>
              <ChevronRight className="size-3" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

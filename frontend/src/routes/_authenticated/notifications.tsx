import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { requestPushPermissionAndRegister, getPushPermissionStatus } from "@/lib/push-notifications";
import { Capacitor } from "@capacitor/core";
import { toast } from "sonner";
import { djangoApi } from "@/lib/api";
import { useProfile } from "@/lib/auth";
import type { Notification } from "@/lib/django-types";
import { shortDate } from "@/lib/aaba";
import { Button } from "@/components/ui/button";
import {
  Bell,
  BellRing,
  Heart,
  FileText,
  CheckCircle2,
  Check,
  ExternalLink,
  Trash2,
  Clock,
  Building2,
  Sparkles,
  Inbox,
  Filter,
  Globe2,
  BookOpen,
  Eye,
  Handshake,
  Bot,
  Star,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/notifications")({
  head: () => ({
    meta: [
      { title: "Notifications — AABA" },
      { name: "description", content: "Trade alerts, product likes, and quote updates." },
      { property: "og:title", content: "Notifications — AABA" },
      { property: "og:description", content: "Trade alerts, product likes, and quote updates." },
    ],
  }),
  component: NotificationsPage,
});

function NotificationsPage() {
  const { data: profile } = useProfile();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [pushStatus, setPushStatus] = useState<"granted" | "denied" | "prompt">("granted");

  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      getPushPermissionStatus().then(setPushStatus);
    }
  }, []);

  const isSupplier = profile?.role === "supplier";

  const handleOpenNotification = (n: Notification) => {
    if (!n.is_read) {
      markReadMutation.mutate(n.id);
    }
    if (!n.link) return;

    let targetLink = n.link;
    if (isSupplier && targetLink === "/suppliers" && profile?.id) {
      targetLink = `/suppliers/${profile.id}`;
    }

    if (targetLink.includes("?")) {
      const [pathname, searchStr] = targetLink.split("?");
      const searchObj: Record<string, string> = {};
      const searchParams = new URLSearchParams(searchStr);
      searchParams.forEach((val, key) => {
        searchObj[key] = val;
      });
      navigate({ to: pathname as any, search: searchObj as any });
    } else {
      navigate({ to: targetLink as any });
    }
  };

  const { data: notifications = [], isLoading } = useQuery<Notification[]>({
    queryKey: ["notifications", profile?.id, filter],
    enabled: Boolean(profile?.id),
    queryFn: async () => {
      let query = djangoApi
        .from("notifications")
        .select("*")
        .order("created_at", { ascending: false });

      if (filter === "unread") {
        query = query.eq("unread", "true");
      }

      const { data, error } = await query;
      if (error) {
        console.error("Fetch notifications error:", error);
        return [];
      }
      return (data as Notification[]) ?? [];
    },
    refetchInterval: 10000, // Poll every 10s for new alerts
  });

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      await djangoApi.notifications.markAsRead(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["unread-notifications-count"] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: async () => {
      await djangoApi.notifications.markAllAsRead();
    },
    onSuccess: () => {
      toast.success("All notifications marked as read");
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["unread-notifications-count"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await djangoApi.from("notifications").delete().eq("id", id);
    },
    onSuccess: () => {
      toast.success("Notification removed");
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["unread-notifications-count"] });
    },
  });

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const getIcon = (type: string) => {
    switch (type) {
      case "counter_quote":
        return <Handshake className="size-4 text-emerald-500" />;
      case "trade_desk":
        return <Bot className="size-4 text-primary" />;
      case "product_viewed":
        return <Eye className="size-4 text-sky-500" />;
      case "new_rfq":
        return <Inbox className="size-4 text-blue-500" />;
      case "new_opportunity":
        return <Globe2 className="size-4 text-amber-500" />;
      case "new_knowledge":
        return <BookOpen className="size-4 text-purple-500" />;
      case "product_like":
        return <Heart className="size-4 text-rose-500 fill-rose-500" />;
      case "quote_request":
        return <FileText className="size-4 text-primary" />;
      case "quote_received":
        return <Sparkles className="size-4 text-amber-500 fill-amber-500/20" />;
      case "quote_accepted":
        return <CheckCircle2 className="size-4 text-emerald-500" />;
      case "supplier_review":
        return <Star className="size-4 text-amber-500 fill-amber-500" />;
      default:
        return <Bell className="size-4 text-primary" />;
    }
  };

  const getBadge = (type: string) => {
    switch (type) {
      case "counter_quote":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
            Counter-Offer
          </span>
        );
      case "trade_desk":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
            Trade Desk
          </span>
        );
      case "product_viewed":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
            Product Viewed
          </span>
        );
      case "new_rfq":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
            New RFQ Lead
          </span>
        );
      case "new_opportunity":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
            Trade Opportunity
          </span>
        );
      case "new_knowledge":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
            Knowledge Guide
          </span>
        );
      case "product_like":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
            Product Like
          </span>
        );
      case "quote_request":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
            Quote Request
          </span>
        );
      case "quote_received":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
            New Quote Received
          </span>
        );
      case "quote_accepted":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
            Quote Accepted
          </span>
        );
      case "supplier_review":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
            <Star className="size-2.5 fill-current" /> Trust Rating & Review
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-muted text-muted-foreground border border-border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
            Notice
          </span>
        );
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6 min-w-0">
      {/* Push Notification Banner on Mobile */}
      {Capacitor.isNativePlatform() && pushStatus !== "granted" && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-xl border border-primary/30 bg-primary/10 shadow-xs animate-in fade-in">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/20 text-primary">
              <BellRing className="size-5 shrink-0" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Turn on Instant Push Alerts</p>
              <p className="text-xs text-muted-foreground">Receive heads-up alerts on your phone whenever buyers request quotes or send messages.</p>
            </div>
          </div>
          <Button
            size="sm"
            onClick={async () => {
              const ok = await requestPushPermissionAndRegister();
              if (ok) {
                setPushStatus("granted");
                toast.success("Push notifications enabled!");
              } else {
                toast.error("Please allow notifications in your phone's Settings > Apps > AABA.");
              }
            }}
            className="shrink-0 text-xs font-semibold cursor-pointer gap-1.5"
          >
            <Bell className="size-3.5" />
            Allow Alerts
          </Button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/50 pb-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
              <Bell className="size-6 text-primary" />
              <span>Notifications</span>
            </h1>
            {unreadCount > 0 && (
              <span className="inline-flex items-center rounded-full bg-rose-500 text-white px-2.5 py-0.5 text-xs font-bold whitespace-nowrap">
                {unreadCount} unread
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            {isSupplier
              ? "Real-time alerts for new buyer RFQs in your sector, catalog views, accepted quotes with direct buyer contacts, and new trade opportunities."
              : "Real-time updates when verified suppliers submit competitive quotes for your requirements."}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => markAllMutation.mutate()}
              disabled={markAllMutation.isPending}
              className="text-xs font-semibold gap-1.5 cursor-pointer shadow-2xs"
            >
              <Check className="size-3.5" />
              <span>Mark all as read</span>
            </Button>
          )}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-1.5 p-1 rounded-lg bg-muted/60 border border-border/60">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={cn(
              "px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer",
              filter === "all"
                ? "bg-card text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            All Alerts ({notifications.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("unread")}
            className={cn(
              "px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5",
              filter === "unread"
                ? "bg-card text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <span>Unread</span>
            {unreadCount > 0 && (
              <span className="size-4 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>
        </div>

        <span className="text-xs text-muted-foreground">
          Auto-refreshes every 10 seconds
        </span>
      </div>

      {/* Loading state */}
      {isLoading && (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="surface p-4 rounded-xl animate-pulse flex items-center gap-3">
              <div className="size-10 bg-muted rounded-full shrink-0" />
              <div className="space-y-2 flex-1">
                <div className="h-4 bg-muted rounded w-2/5" />
                <div className="h-3 bg-muted rounded w-4/5" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Notifications list */}
      {!isLoading && (
        <div className="space-y-3">
          {notifications.map((n) => {
            const isClickable = Boolean(n.link);

            return (
              <div
                key={n.id}
                onClick={() => {
                  if (isClickable) handleOpenNotification(n);
                }}
                className={cn(
                  "p-4 sm:p-5 rounded-2xl border transition-all flex flex-col sm:flex-row items-start justify-between gap-4 group",
                  isClickable && "cursor-pointer hover:border-primary/60 hover:shadow-sm",
                  n.is_read
                    ? "bg-card/70 border-border/60 opacity-90"
                    : "bg-card border-primary/40 shadow-xs ring-1 ring-primary/10"
                )}
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <div
                    className={cn(
                      "size-10 rounded-xl flex items-center justify-center shrink-0 border mt-0.5",
                      n.is_read
                        ? "bg-muted/40 border-border text-muted-foreground"
                        : "bg-primary/10 border-primary/20 text-primary"
                    )}
                  >
                    {getIcon(n.notification_type)}
                  </div>

                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {getBadge(n.notification_type)}
                      {!n.is_read && (
                        <span className="size-2 rounded-full bg-primary shrink-0 animate-pulse" />
                      )}
                      <span className="text-[11px] text-muted-foreground flex items-center gap-1 ml-auto sm:ml-0">
                        <Clock className="size-3" />
                        <span>{shortDate(n.created_at)}</span>
                      </span>
                    </div>

                    <h2 className="font-display text-sm sm:text-base font-bold text-foreground leading-snug break-words group-hover:text-primary transition-colors">
                      {n.title}
                    </h2>

                    <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed break-words">
                      {n.message}
                    </p>

                    {n.sender?.company_name && n.notification_type !== "product_viewed" && (
                      <p className="text-xs text-foreground/80 font-medium flex items-center gap-1.5 pt-1">
                        <Building2 className="size-3.5 text-primary shrink-0" />
                        <span>
                          Company: <strong>{n.sender.company_name}</strong>
                          {n.sender.country ? ` (${n.sender.country})` : ""}
                        </span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div
                  className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-2 w-full sm:w-auto shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/50"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-1.5">
                    {n.link && (
                      <Button
                        size="sm"
                        variant="default"
                        className="text-xs font-bold gap-1 h-8 cursor-pointer shadow-2xs"
                        onClick={() => handleOpenNotification(n)}
                      >
                        <span>
                          {n.notification_type === "counter_quote" || n.notification_type === "trade_desk"
                            ? "Open Trade Desk"
                            : "View Details"}
                        </span>
                        <ExternalLink className="size-3" />
                      </Button>
                    )}

                    {!n.is_read && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => markReadMutation.mutate(n.id)}
                        disabled={markReadMutation.isPending}
                        className="text-xs h-8 cursor-pointer"
                        title="Mark as read"
                      >
                        <Check className="size-3.5" />
                        <span className="sm:hidden">Read</span>
                      </Button>
                    )}

                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => deleteMutation.mutate(n.id)}
                      disabled={deleteMutation.isPending}
                      className="text-xs h-8 text-muted-foreground hover:text-destructive cursor-pointer"
                      title="Delete notification"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Empty State */}
      {!isLoading && notifications.length === 0 && (
        <div className="surface p-10 sm:p-14 text-center space-y-4 rounded-2xl border border-dashed min-w-0">
          <div className="mx-auto size-14 rounded-full bg-muted/60 flex items-center justify-center text-muted-foreground">
            <Inbox className="size-7 text-muted-foreground/60" />
          </div>
          <div className="space-y-1.5">
            <h3 className="font-display text-lg font-bold">No notifications yet</h3>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
              {isSupplier
                ? "When buyers browse your products, post requirements in your sector, or accept your quotations, your notifications will appear right here."
                : "When suppliers submit competitive quotes for your requirements with company name and pricing, you will receive real-time notifications here."}
            </p>
          </div>
          <div className="pt-2">
            <Button asChild variant="default" size="sm">
              <Link to={isSupplier ? "/live-rfqs" : "/suppliers"}>
                {isSupplier ? "Browse Live RFQs" : "Explore Product Catalog"}
              </Link>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

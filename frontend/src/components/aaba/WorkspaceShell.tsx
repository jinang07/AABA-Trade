import { AppSplashScreen } from "@/components/aaba/AppSplashScreen";
import { Link, useNavigate, useRouterState, Navigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect, useRef, type ReactNode } from "react";
import { triggerHaptic } from "@/lib/capacitor";
import { playNotificationSound, triggerHapticAlert } from "@/lib/push-notifications";
import { djangoApi } from "@/lib/api";
import { useProfile } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BrandLockup, TierBadge } from "@/components/aaba/Brand";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { getProfileCompleteness, getTrustTier } from "@/lib/aaba";

import { SubscriptionModal } from "@/components/aaba/SubscriptionModal";
import { CompleteProfileModal } from "@/components/aaba/CompleteProfileModal";
import { CurrentPlanModal } from "@/components/aaba/CurrentPlanModal";

import {
  LayoutDashboard,
  FilePlus2,
  Building2,
  Package,
  Settings as SettingsIcon,
  Inbox,
  BookOpen,
  Globe2,
  LogOut,
  Crown,
  Lock,
  AlertCircle,
  Bell,
  ShieldCheck,
  Bot,
} from "lucide-react";

const buyerNav = [
  { to: "/workspace", label: "Overview", icon: LayoutDashboard },
  { to: "/my-needs", label: "Requirements", icon: FilePlus2 },
  { to: "/trade-desk", label: "Trade Desk", icon: Bot },
  { to: "/suppliers", label: "Product Catalog", icon: Package },
  { to: "/settings", label: "Settings", icon: SettingsIcon },
];

import { AddProductModal } from "@/components/aaba/AddProductModal";

const supplierNav = [
  { to: "/workspace", label: "Overview", icon: LayoutDashboard },
  { to: "/live-rfqs", label: "Live RFQs", icon: Inbox },
  { to: "/trade-desk", label: "Trade Desk", icon: Bot },
  { to: "/opportunities", label: "Tenders", icon: Globe2 },
  { to: "/knowledge", label: "Export Docs", icon: BookOpen },
  { to: "/settings", label: "Settings", icon: SettingsIcon },
];

const adminNav = [
  { to: "/admin", label: "Admin Overview", icon: ShieldCheck },
  { to: "/live-rfqs", label: "Running RFQs", icon: Inbox },
  { to: "/suppliers", label: "Product Catalog", icon: Package },
];


export function WorkspaceShell({ children }: { children: ReactNode }) {
  const { data: profile, isLoading } = useProfile();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [addProductModalOpen, setAddProductModalOpen] = useState(false);
  const [planModalOpen, setPlanModalOpen] = useState(false);

  const completeness = profile ? getProfileCompleteness(profile) : null;

  const { data: supplierCatalog = [] } = useQuery({
    queryKey: ["catalog", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return [];
      const { data, error } = await djangoApi
        .from("supplier_catalog")
        .select("id")
        .eq("supplier_id", profile.id);
      if (error) return [];
      return data ?? [];
    },
    enabled: profile?.role === "supplier" && Boolean(profile?.id),
  });

  const { data: buyerRfqCount = 0 } = useQuery({
    queryKey: ["buyer-rfqs-count", profile?.id],
    queryFn: async () => {
      if (!profile?.id || profile.role !== "buyer") return 0;
      const { data, error } = await djangoApi
        .from("rfq_requests")
        .select("id")
        .eq("buyer_id", profile.id);
      if (error) return 0;
      return (data ?? []).length;
    },
    enabled: profile?.role === "buyer" && Boolean(profile?.id),
  });

  const { data: unreadNotificationsCount = 0 } = useQuery({
    queryKey: ["unread-notifications-count", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return 0;
      return await djangoApi.notifications.getUnreadCount();
    },
    enabled: Boolean(profile?.id),
    refetchInterval: 8000,
  });

  const prevUnreadCountRef = useRef<number | null>(null);

  useEffect(() => {
    prevUnreadCountRef.current = null;
  }, [profile?.id]);

  useEffect(() => {
    if (typeof unreadNotificationsCount !== "number") return;

    if (prevUnreadCountRef.current === null) {
      prevUnreadCountRef.current = unreadNotificationsCount;
      return;
    }

    if (unreadNotificationsCount > prevUnreadCountRef.current) {
      playNotificationSound();
      triggerHapticAlert();

      djangoApi
        .from("notifications")
        .select("*")
        .eq("is_read", false)
        .order("created_at", { ascending: false })
        .limit(1)
        .then(({ data }) => {
          if (data && data.length > 0) {
            const notif = data[0];
            let targetLink = notif.link || "/notifications";
            if (profile?.role === "supplier" && targetLink === "/suppliers" && profile?.id) {
              targetLink = `/suppliers/${profile.id}`;
            }
            toast.info(notif.title || "New Notification", {
              action: {
                label: "View",
                onClick: () => navigate({ to: targetLink as any }),
              },
              duration: 5000,
            });
          }
        })
        .catch(() => {});
    }

    prevUnreadCountRef.current = unreadNotificationsCount;
  }, [unreadNotificationsCount, navigate, profile?.role, profile?.id]);

  const trustTier = getTrustTier(profile, profile?.role === "buyer" ? buyerRfqCount : undefined);

  useEffect(() => {
    if (!profile || profile.role !== "supplier" || profile.email === "admin@aaba.com" || Boolean((profile as any).is_staff)) return;

    // After login: only pop up Add Product if supplier has fewer than 3 compulsory products
    const justLoggedIn = sessionStorage.getItem("aaba_just_logged_in") === "true";
    if (justLoggedIn) {
      sessionStorage.removeItem("aaba_just_logged_in");
      if (supplierCatalog.length < 3) {
        setAddProductModalOpen(true);
      }
    }
  }, [profile?.id, profile?.role, supplierCatalog.length]);

  // Clean scroll to top on major tab navigation
  useEffect(() => {
    if (typeof window !== "undefined" && window.scrollY > 0) {
      window.scrollTo(0, 0);
    }
  }, [pathname]);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    sessionStorage.clear();
    await djangoApi.auth.signOut();
    navigate({ to: "/auth", search: { mode: "signin" }, replace: true });
  }

  if (isLoading || !profile) {
    return <AppSplashScreen inline message="AUTHENTICATING" />;
  }

  const isAdmin = profile.email === "admin@aaba.com" || Boolean((profile as any).is_staff);
  const baseNav = profile.role === "supplier" ? supplierNav : buyerNav;
  const nav = isAdmin ? adminNav : baseNav;

  const rawName = profile.contact_name?.trim() || profile.company_name?.trim() || "User";

  const displayName = rawName
    .split(" ")
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : ""))
    .join(" ");

  const initial = (displayName.charAt(0) || "U").toUpperCase();

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-background">
      <header
        className="hero-navy"
        style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 0.5rem)" }}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 py-2.5 sm:py-3.5 min-w-0">
          <Link to={isAdmin ? "/admin" : "/workspace"} className="shrink-0">
            <BrandLockup light />
          </Link>
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* Header Notification Bell Icon */}
            <Link
              to="/notifications"
              className="relative flex items-center justify-center size-8 sm:size-9 rounded-full border border-white/15 bg-white/10 hover:bg-white/20 text-navy-foreground transition-all cursor-pointer shrink-0"
              title="Notifications"
            >
              <Bell className="size-4 sm:size-4.5" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-1 -right-1 flex size-4 sm:size-4.5 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white shadow-xs animate-bounce">
                  {unreadNotificationsCount > 9 ? "9+" : unreadNotificationsCount}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => {
                if (profile.role === "supplier" && !profile.is_subscribed) {
                  setSubModalOpen(true);
                } else {
                  setPlanModalOpen(true);
                }
              }}
              className="flex items-center gap-1.5 sm:gap-2 rounded-full border border-white/15 bg-white/10 px-2 py-1 sm:px-3 sm:py-1.5 backdrop-blur-sm shrink-0 cursor-pointer hover:bg-white/20 transition-all text-left"
              title={
                profile.role === "supplier" && !profile.is_subscribed
                  ? "Subscribe to get Gold Shield & unlock buyer leads"
                  : "Click to view your current plan & badge status"
              }
            >
              <div className="flex size-6 sm:size-7 items-center justify-center rounded-full bg-saffron text-xs font-bold text-saffron-foreground shadow-sm shrink-0">
                {initial}
              </div>
              <span className="hidden md:inline text-sm font-semibold text-navy-foreground max-w-[120px] lg:max-w-[180px] truncate" title={displayName}>
                {displayName}
              </span>
              <TierBadge tier={trustTier} darkBg />
            </button>
            <Button
              variant="ghost"
              size="sm"
              className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 p-2 sm:px-3 sm:py-2 text-xs font-semibold text-navy-foreground hover:bg-white/20 transition-colors shrink-0"
              onClick={signOut}
              title="Sign out"
            >
              <LogOut className="size-4 text-saffron shrink-0" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </div>

        <nav className="mx-auto hidden max-w-7xl gap-1 overflow-x-auto px-4 pb-2 md:flex">
          {nav.map((item) => {
            const active = pathname === item.to || pathname.startsWith(item.to + "/");
            const isGated =
              profile.role === "supplier" &&
              !profile.is_subscribed &&
              (item.to === "/knowledge" || item.to === "/opportunities");
            return (
              <Link
                key={item.to}
                to={item.to}
                preload="render"
                onClick={() => triggerHaptic("light")}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-all duration-150 shrink-0 relative active:scale-95 select-none touch-manipulation",
                  active
                    ? "bg-white/15 text-navy-foreground shadow-xs font-semibold"
                    : "text-subtle hover:bg-white/10 hover:text-navy-foreground",
                )}
              >
                <span>{item.label}</span>
                {isGated && (
                  <span className="flex items-center gap-0.5 rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] text-amber-200 shrink-0">
                    <Lock className="size-2.5" />
                    <span>PRO</span>
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </header>

      {profile && completeness && !completeness.isComplete && !isAdmin && (
        <div className="border-b border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-saffron/10 to-amber-500/10 px-3 sm:px-6 py-2.5 min-w-0">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5 min-w-0">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-amber-500">
                <AlertCircle className="h-3.5 w-3.5" />
              </div>
              <div className="text-xs sm:text-sm min-w-0 flex-1">
                <span className="font-semibold text-foreground break-words">
                  Action required: Complete your profile ({completeness.percentage}% complete).
                </span>{" "}
                <span className="hidden md:inline text-muted-foreground break-words">
                  {profile.role === "buyer"
                    ? `Missing: ${completeness.missingFields.map((f) => f.label).join(", ")}. Required before posting RFQs.`
                    : "Complete your business details and GST/PAN to quote on live requirements."}
                </span>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setProfileModalOpen(true)}
              className="h-7 text-xs font-semibold border-amber-500/40 text-amber-600 dark:text-amber-400 hover:bg-amber-500/15 cursor-pointer shrink-0"
            >
              Complete Profile
            </Button>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-8 pb-28 sm:px-6 md:pb-8 w-full min-w-0 overflow-x-clip">
        <div key={pathname} className="page-enter-smooth w-full min-w-0">
          {children}
        </div>
      </main>

      <SubscriptionModal open={subModalOpen} onOpenChange={setSubModalOpen} />
      <CurrentPlanModal
        open={planModalOpen}
        onOpenChange={setPlanModalOpen}
        profile={profile}
        trustTier={trustTier}
        buyerRfqCount={buyerRfqCount}
        onUpgradeClick={() => setSubModalOpen(true)}
      />
      <CompleteProfileModal
        open={profileModalOpen}
        onOpenChange={setProfileModalOpen}
        profile={profile}
      />
      {profile?.role === "supplier" && (
        <AddProductModal
          open={addProductModalOpen}
          onOpenChange={setAddProductModalOpen}
          supplierId={profile.id}
        />
      )}

      <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-border/80 bg-background/95 backdrop-blur-md shadow-[0_-4px_24px_rgba(0,0,0,0.05)] md:hidden">
        <div className="flex items-stretch justify-around px-1 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          {nav.map((item) => {
            const active = pathname === item.to || pathname.startsWith(item.to + "/");
            const Icon = item.icon;
            const isGated =
              profile.role === "supplier" &&
              !profile.is_subscribed &&
              (item.to === "/knowledge" || item.to === "/opportunities");
            return (
              <Link
                key={item.to}
                to={item.to}
                preload="render"
                onClick={() => triggerHaptic("light")}
                className={cn(
                  "relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 transition-transform duration-150 select-none touch-manipulation active:scale-95",
                  active
                    ? "text-primary"
                    : "text-muted-foreground/80 hover:text-foreground",
                )}
              >
                {/* Active indicator bar */}
                {active && (
                  <span className="absolute -top-1 h-0.5 w-6 rounded-full bg-primary shadow-[0_0_8px_rgba(20,72,145,0.7)] transition-all duration-200" />
                )}
                <div className="relative flex size-6 items-center justify-center">
                  <Icon
                    className={cn(
                      "size-5 shrink-0 transition-transform duration-200",
                      active ? "scale-105 stroke-[2.4] text-primary" : "text-muted-foreground stroke-[1.8]",
                    )}
                  />
                  {isGated && (
                    <span className="absolute -top-1 -right-2 flex size-3 items-center justify-center rounded-full bg-saffron text-[8px] text-navy-dark font-bold shadow-xs">
                      <Lock className="size-2" />
                    </span>
                  )}
                </div>

                <span
                  className={cn(
                    "w-full truncate text-center text-[10px] leading-tight transition-colors duration-150",
                    active ? "font-bold text-primary" : "font-medium text-muted-foreground",
                  )}
                >
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

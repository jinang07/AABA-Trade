import { Link, useNavigate, useRouterState, Navigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState, useEffect, type ReactNode } from "react";
import { djangoApi } from "@/lib/api";
import { useProfile } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BrandLockup } from "@/components/aaba/Brand";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { getProfileCompleteness } from "@/lib/aaba";

import { SubscriptionModal } from "@/components/aaba/SubscriptionModal";
import { CompleteProfileModal } from "@/components/aaba/CompleteProfileModal";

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
  Sparkles,
  Lock,
  AlertCircle,
} from "lucide-react";

const buyerNav = [
  { to: "/workspace", label: "Overview", icon: LayoutDashboard },
  { to: "/post-rfq", label: "Post RFQ", icon: FilePlus2 },
  { to: "/suppliers", label: "Suppliers", icon: Building2 },
  { to: "/orders", label: "Orders", icon: Package },
  { to: "/settings", label: "Settings", icon: SettingsIcon },
];

const supplierNav = [
  { to: "/workspace", label: "Overview", icon: LayoutDashboard },
  { to: "/live-rfqs", label: "Live RFQs", icon: Inbox },
  { to: "/orders", label: "Orders", icon: Package },
  { to: "/knowledge", label: "Knowledge", icon: BookOpen },
  { to: "/opportunities", label: "Tenders", icon: Globe2 },
  { to: "/settings", label: "Settings", icon: SettingsIcon },
];

export function WorkspaceShell({ children }: { children: ReactNode }) {
  const { data: profile, isLoading } = useProfile();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  const completeness = profile ? getProfileCompleteness(profile) : null;

  useEffect(() => {
    if (!profile || !completeness) return;
    if (completeness.isComplete) return;

    // Check if this is a fresh login or if not yet dismissed in the current browser session
    const justLoggedIn = sessionStorage.getItem("aaba_just_logged_in") === "true";
    const dismissedKey = `aaba_profile_dismissed_${profile.id}`;
    const isDismissed = sessionStorage.getItem(dismissedKey) === "true";

    if (justLoggedIn || !isDismissed) {
      setProfileModalOpen(true);
      if (justLoggedIn) {
        sessionStorage.removeItem("aaba_just_logged_in");
      }
    }
  }, [profile?.id, completeness?.isComplete]);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    sessionStorage.clear();
    await djangoApi.auth.signOut();
    navigate({ to: "/auth", search: { mode: "signin" }, replace: true });
  }

  if (isLoading) {
    return <div className="p-10 text-sm text-muted-foreground">Loading your workspace…</div>;
  }

  if (!profile) return <Navigate to="/auth" search={{ mode: "signin" }} replace />;

  const nav = profile.role === "supplier" ? supplierNav : buyerNav;

  const rawName = profile.contact_name?.trim() || profile.company_name?.trim() || "User";

  const displayName = rawName
    .split(" ")
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : ""))
    .join(" ");

  const initial = (displayName.charAt(0) || "U").toUpperCase();

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-background">
      <header className="hero-navy" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 py-2.5 sm:py-3.5">
          <Link to="/workspace" className="shrink-0">
            <BrandLockup light />
          </Link>
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {profile.role === "supplier" && (
              <button
                type="button"
                onClick={() => setSubModalOpen(true)}
                className={cn(
                  "flex items-center gap-1 sm:gap-1.5 rounded-full px-2.5 py-1 sm:px-3 sm:py-1.5 text-xs font-semibold transition-all cursor-pointer shadow-xs shrink-0",
                  profile.is_subscribed
                    ? "border border-amber-400/40 bg-gradient-to-r from-amber-500/20 to-saffron/20 text-amber-200 hover:bg-amber-500/30"
                    : "border border-saffron/50 bg-saffron text-navy-dark font-bold hover:bg-saffron/90 animate-pulse",
                )}
                title={
                  profile.is_subscribed
                    ? "Manage PRO Supplier Subscription"
                    : "Upgrade to PRO Supplier"
                }
              >
                {profile.is_subscribed ? (
                  <>
                    <Crown className="size-3.5 text-saffron fill-saffron" />
                    <span className="hidden sm:inline">PRO Active</span>
                    <span className="sm:hidden">PRO</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="size-3.5 fill-current" />
                    <span className="hidden sm:inline">Upgrade ₹4,999/mo</span>
                    <span className="sm:hidden">Upgrade</span>
                  </>
                )}
              </button>
            )}
            <div className="flex items-center gap-1.5 sm:gap-2 rounded-full border border-white/15 bg-white/10 px-2 py-1 sm:px-3 sm:py-1.5 backdrop-blur-sm shrink-0">
              <div className="flex size-6 sm:size-7 items-center justify-center rounded-full bg-saffron text-xs font-bold text-saffron-foreground shadow-sm">
                {initial}
              </div>
              <span className="hidden md:inline text-sm font-semibold text-navy-foreground max-w-[120px] lg:max-w-[180px] truncate">
                {displayName}
              </span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 p-2 sm:px-3 sm:py-2 text-xs font-semibold text-navy-foreground hover:bg-white/20 transition-colors shrink-0"
              onClick={signOut}
              title="Sign out"
            >
              <LogOut className="size-4 text-saffron" />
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
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors",
                  active
                    ? "bg-white/15 text-navy-foreground"
                    : "text-subtle hover:bg-white/10 hover:text-navy-foreground",
                )}
              >
                <span>{item.label}</span>
                {isGated && (
                  <span className="flex items-center gap-0.5 rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] text-amber-200">
                    <Lock className="size-2.5" />
                    <span>PRO</span>
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </header>

      {profile && completeness && !completeness.isComplete && (
        <div className="border-b border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-saffron/10 to-amber-500/10 px-3 sm:px-6 py-2.5">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-amber-500">
                <AlertCircle className="h-3.5 w-3.5" />
              </div>
              <div className="text-xs sm:text-sm">
                <span className="font-semibold text-foreground">
                  Action required: Profile is {completeness.percentage}% complete.
                </span>{" "}
                <span className="hidden md:inline text-muted-foreground">
                  {profile.role === "supplier"
                    ? "Complete your export ports, contact numbers, and capabilities to unlock verified buyer RFQ quotes."
                    : "Complete your destination ports, contact numbers, and company overview to receive accurate FOB/CIF quotes."}
                </span>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setProfileModalOpen(true)}
              className="h-7 text-xs font-semibold border-amber-500/40 text-amber-600 dark:text-amber-400 hover:bg-amber-500/15 cursor-pointer shrink-0"
            >
              Complete Profile ({completeness.percentage}%)
            </Button>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-8 pb-28 sm:px-6 md:pb-8">{children}</main>

      <SubscriptionModal open={subModalOpen} onOpenChange={setSubModalOpen} />
      <CompleteProfileModal
        open={profileModalOpen}
        onOpenChange={setProfileModalOpen}
        profile={profile}
      />

      <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-background/95 backdrop-blur md:hidden">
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
                className={cn(
                  "relative flex min-w-0 flex-1 flex-col items-center gap-1 rounded-lg px-1 py-1.5 transition-colors",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <div className="relative">
                  <Icon className={cn("size-5 shrink-0", active && "stroke-[2.5]")} />
                  {isGated && (
                    <span className="absolute -top-1 -right-2 flex size-3 items-center justify-center rounded-full bg-saffron text-[8px] text-navy-dark font-bold">
                      <Lock className="size-2" />
                    </span>
                  )}
                </div>
                <span className="w-full truncate text-center text-[10px] leading-tight font-medium">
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

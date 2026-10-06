import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { djangoApi } from "@/lib/api";
import { useProfile } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Crown,
  Check,
  Sparkles,
  Lock,
  ArrowRight,
  ShieldCheck,
  Zap,
  BadgeIndianRupee,
  Users,
  Star,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface SubscriptionModalProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: React.ReactNode;
  /** If set, pre-selects a plan tab when opening */
  defaultPlan?: "single" | "monthly";
}

const MONTHLY_PRICE = 4999; // ₹ per month
const SINGLE_PRICE = 499; // ₹ per single RFQ lead

export function SubscriptionModal({
  open,
  onOpenChange,
  trigger,
  defaultPlan = "monthly",
}: SubscriptionModalProps) {
  const { data: profile } = useProfile();
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<"single" | "monthly">(defaultPlan);
  const [internalOpen, setInternalOpen] = useState(false);

  const isControlled = open !== undefined;
  const showModal = isControlled ? open : internalOpen;
  const setShowModal = isControlled ? (onOpenChange ?? (() => {})) : setInternalOpen;

  const isSubscribed = Boolean(profile?.is_subscribed);

  async function handleSubscribe(plan: "single" | "monthly") {
    if (!profile) return;
    setLoading(true);
    try {
      const expiresAt = new Date(
        Date.now() + (plan === "monthly" ? 30 : 7) * 24 * 60 * 60 * 1000,
      ).toISOString();

      const { error } = await djangoApi
        .from("profiles")
        .update({
          is_subscribed: true,
          subscription_plan: plan,
          subscription_expires_at: expiresAt,
        })
        .eq("id", profile.id);

      if (error) throw error;

      await queryClient.invalidateQueries();

      if (plan === "monthly") {
        toast.success("🎉 Monthly Pro activated!", {
          description:
            "Full access to Knowledge, Tenders, Quotations & recommended first to buyers.",
        });
      } else {
        toast.success("✅ Single RFQ lead unlocked!", {
          description: "Buyer contact details for this RFQ are now visible.",
        });
      }
      setShowModal(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to activate subscription");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={showModal} onOpenChange={setShowModal}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="border-border/80 p-0 overflow-hidden bg-card max-h-[92dvh] sm:max-h-[88dvh] flex flex-col gap-0 w-[calc(100%-1.25rem)] sm:w-full max-w-md sm:max-w-lg [&_[data-slot=dialog-close]]:text-white/80 [&_[data-slot=dialog-close]]:bg-white/10 [&_[data-slot=dialog-close]]:hover:bg-white/20 [&_[data-slot=dialog-close]]:hover:text-white">
        {/* Header — compact, never scrolls */}
        <div className="shrink-0 bg-gradient-to-br from-navy via-navy to-saffron/20 px-4 py-3 sm:px-5 sm:py-3.5 text-white border-b border-white/10">
          {/* Top row: badge + status */}
          <div className="flex items-center justify-between gap-2 min-w-0 pr-9">
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-saffron/20 border border-saffron/40 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold text-saffron uppercase tracking-wide">
              <Crown className="size-3 fill-current" />
              AABA Pro
            </span>
            {isSubscribed ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 text-[11px] font-semibold">
                <Check className="size-3" /> Active
              </span>
            ) : (
              <span className="text-[11px] text-white/70 font-medium shrink-0">Cancel anytime</span>
            )}
          </div>
          <DialogTitle className="mt-2 font-display text-base sm:text-lg font-bold text-white leading-tight">
            {isSubscribed
              ? "Manage Your Pro Subscription"
              : "View buyer contact details — choose a plan"}
          </DialogTitle>
          <DialogDescription className="mt-0.5 text-[11px] sm:text-xs text-white/70 leading-normal">
            Unlock buyer contacts, live tenders & knowledge hub.
          </DialogDescription>
        </div>

        {/* Scrollable body — min-h-0 is critical for flex scroll on mobile */}
        <div className="overflow-y-auto flex-1 min-h-0 p-3 sm:p-4">
          {/* Social proof */}
          {!isSubscribed && (
            <div className="mb-3 flex items-center gap-2 rounded-lg bg-muted border border-border px-2.5 py-1.5 text-[11px] sm:text-xs text-foreground">
              <Users className="size-3.5 text-saffron shrink-0" />
              <span>
                <b>1,247 exporters</b> consumed AABA Pro leads in the last 30 days
              </span>
            </div>
          )}
          {isSubscribed ? (
            /* ── Active subscriber view ── */
            <div className="space-y-4">
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-3.5 flex items-start gap-3">
                <ShieldCheck className="size-5 text-emerald-500 mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold text-sm">
                    {profile?.subscription_plan === "monthly"
                      ? "Monthly Pro — ₹4,999/month"
                      : "Single RFQ Plan — ₹499"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                    You have full access to buyer contacts, quotation sending, tenders, and
                    knowledge hub. Your profile is recommended first to importers.
                  </p>
                </div>
              </div>
              <div className="pt-2">
                <Button
                  variant="secondary"
                  className="w-full cursor-pointer text-xs sm:text-sm font-semibold h-10"
                  onClick={() => setShowModal(false)}
                >
                  Close
                </Button>
              </div>
            </div>
          ) : (
            /* ── Plan picker view ── */
            <div className="space-y-3">
              {/* Plan cards — stacked vertically, full width */}

              {/* ── Card 1: Single RFQ Lead ── */}
              <button
                type="button"
                onClick={() => setSelectedPlan("single")}
                className={cn(
                  "relative w-full text-left rounded-xl border-2 p-3.5 sm:p-4 transition-all cursor-pointer",
                  selectedPlan === "single"
                    ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                    : "border-border hover:border-primary/40 hover:bg-muted/50",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-display text-sm sm:text-base font-bold text-foreground">
                    Single RFQ Lead
                  </p>
                  {selectedPlan === "single" && (
                    <span className="shrink-0 size-4.5 sm:size-5 flex items-center justify-center rounded-full bg-primary text-white text-[10px] font-bold">
                      ✓
                    </span>
                  )}
                </div>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="font-display text-2xl sm:text-3xl font-extrabold text-foreground">
                    ₹{SINGLE_PRICE}
                  </span>
                  <span className="text-xs text-muted-foreground">per lead</span>
                </div>
                <p className="mt-1 text-[11px] sm:text-xs text-muted-foreground leading-relaxed">
                  Unlock buyer contact for <em>one specific RFQ</em>. Pay only when interested.
                </p>
                <ul className="mt-2.5 space-y-1 text-[11px] sm:text-xs text-foreground">
                  {[
                    "View buyer name, phone & email",
                    "Send one quotation on this RFQ",
                    "WhatsApp direct chat enabled",
                  ].map((f) => (
                    <li key={f} className="flex items-center gap-1.5">
                      <Check className="size-3.5 text-primary shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </button>

              {/* ── Card 2: Monthly Pro ── */}
              <div className="relative pt-2.5">
                {/* Best value badge */}
                <div className="absolute top-0 right-3 z-10">
                  <span className="inline-flex items-center gap-1 rounded-full bg-saffron px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold text-navy-dark shadow-xs whitespace-nowrap">
                    <Star className="size-2.5 fill-current" /> Best Value — Save 70%
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedPlan("monthly")}
                  className={cn(
                    "relative w-full text-left rounded-xl border-2 p-3.5 sm:p-4 transition-all cursor-pointer",
                    selectedPlan === "monthly"
                      ? "border-saffron bg-saffron/5 ring-2 ring-saffron/20"
                      : "border-border hover:border-saffron/50 hover:bg-muted/50",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-display text-sm sm:text-base font-bold text-foreground">
                        AABA Pro Monthly
                      </p>
                      <p className="text-[10px] sm:text-[11px] text-muted-foreground">
                        Full access · Recommended to buyers
                      </p>
                    </div>
                    {selectedPlan === "monthly" && (
                      <span className="shrink-0 size-4.5 sm:size-5 flex items-center justify-center rounded-full bg-saffron text-navy-dark text-[10px] font-bold">
                        ✓
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-baseline gap-1.5">
                    <span className="font-display text-2xl sm:text-3xl font-extrabold text-foreground">
                      ₹{MONTHLY_PRICE.toLocaleString("en-IN")}
                    </span>
                    <span className="text-xs text-muted-foreground">/ month</span>
                    <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                      ₹167/day
                    </span>
                  </div>
                  <ul className="mt-2.5 space-y-1 text-[11px] sm:text-xs text-foreground">
                    {[
                      "Unlimited buyer contact reveals & WhatsApp",
                      "Send FOB & CIF quotations directly",
                      "Recommended FIRST to international buyers",
                      "Full Knowledge Hub access & Live Tenders",
                    ].map((f) => (
                      <li key={f} className="flex items-center gap-1.5">
                        <Check className="size-3.5 text-saffron shrink-0" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Sticky bottom CTA footer */}
        {!isSubscribed && (
          <div className="shrink-0 border-t border-border bg-card p-3 sm:p-3.5 space-y-1.5">
            <Button
              size="lg"
              className={cn(
                "w-full h-11 text-xs sm:text-sm font-bold shadow-md cursor-pointer transition-all",
                selectedPlan === "monthly"
                  ? "bg-saffron text-navy-dark hover:bg-saffron/90"
                  : "bg-primary text-primary-foreground hover:bg-primary/90",
              )}
              disabled={loading}
              onClick={() => handleSubscribe(selectedPlan)}
            >
              {loading ? (
                "Activating…"
              ) : selectedPlan === "monthly" ? (
                <>
                  Buy Now — ₹{MONTHLY_PRICE.toLocaleString("en-IN")}/mo
                  <ArrowRight className="ml-1.5 size-4" />
                </>
              ) : (
                <>
                  Buy Now — ₹{SINGLE_PRICE} per lead
                  <ArrowRight className="ml-1.5 size-4" />
                </>
              )}
            </Button>
            <p className="text-center text-[10px] text-muted-foreground">
              *GST @18% on all services · Instant activation · 14-day refund guarantee
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/**
 * Gate component — barely-visible teaser with heavy lock overlay.
 * Free suppliers see blurred, darkened content to spark curiosity.
 */
export function SubscriptionGate({
  title,
  description,
  featureName,
  children,
}: {
  title: string;
  description: string;
  featureName: string;
  children: React.ReactNode;
}) {
  const { data: profile } = useProfile();
  const [modalOpen, setModalOpen] = useState(false);

  const isSupplier = profile?.role === "supplier";
  const isSubscribed = Boolean(profile?.is_subscribed);

  if (!isSupplier || isSubscribed) {
    return <>{children}</>;
  }

  return (
    <div className="relative min-h-[420px]">
      {/* Barely-visible teaser — heavy blur + dark overlay so content is recognisable but unreadable */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none overflow-hidden rounded-xl"
        style={{
          filter: "blur(14px) brightness(0.35) saturate(0.4)",
          maxHeight: "520px",
          maskImage: "linear-gradient(to bottom, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0) 100%)",
          WebkitMaskImage: "linear-gradient(to bottom, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0) 100%)",
        }}
      >
        {children}
      </div>

      {/* Lock Overlay */}
      <div className="absolute inset-0 z-10 flex flex-col items-center justify-start pt-10 px-4 text-center">
        {/* Lock icon */}
        <div className="flex size-16 items-center justify-center rounded-2xl bg-card border-2 border-saffron/40 shadow-2xl ring-4 ring-saffron/10">
          <Lock className="size-8 text-saffron" />
        </div>

        <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-saffron/15 border border-saffron/30 px-3 py-1 text-xs font-bold text-saffron uppercase tracking-wider">
          <Crown className="size-3.5 fill-current" />
          Pro Subscribers Only
        </span>

        <h2 className="mt-3 font-display text-2xl font-bold">{title}</h2>
        <p className="mt-2 max-w-sm text-sm text-muted-foreground leading-relaxed">{description}</p>

        {/* Stats row */}
        <div className="mt-5 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Users className="size-3.5" />
          <span>1,247 exporters already subscribed this month</span>
        </div>

        <div className="mt-5 w-full max-w-sm space-y-3">
          <Button
            size="lg"
            className="w-full bg-saffron text-saffron-foreground hover:bg-saffron/90 font-bold shadow-lg cursor-pointer"
            onClick={() => setModalOpen(true)}
          >
            <Crown className="mr-2 size-4 fill-current" />
            Unlock {featureName} — ₹{MONTHLY_PRICE.toLocaleString("en-IN")}/mo
          </Button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="block w-full text-xs text-muted-foreground hover:text-foreground underline underline-offset-2 cursor-pointer transition-colors"
          >
            Or buy a single lead for ₹{SINGLE_PRICE} →
          </button>
        </div>

        {/* Mini feature pills */}
        <div className="mt-6 flex flex-wrap justify-center gap-2 max-w-md">
          {[
            { icon: Zap, label: "Send Quotations" },
            { icon: ShieldCheck, label: "Buyer Contacts" },
            { icon: Sparkles, label: "Recommended First" },
          ].map(({ icon: Icon, label }) => (
            <span
              key={label}
              className="inline-flex items-center gap-1.5 rounded-full bg-card border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground shadow-sm"
            >
              <Icon className="size-3.5 text-saffron" />
              {label}
            </span>
          ))}
        </div>
      </div>

      <SubscriptionModal open={modalOpen} onOpenChange={setModalOpen} defaultPlan="monthly" />
    </div>
  );
}

/**
 * Banner for supplier workspace / live-rfqs pages
 */
export function SubscriptionBanner({ className }: { className?: string }) {
  const { data: profile } = useProfile();
  const [open, setOpen] = useState(false);

  if (profile?.role !== "supplier") return null;

  const isSubscribed = Boolean(profile?.is_subscribed);

  if (isSubscribed) {
    return (
      <div
        className={cn(
          "surface relative overflow-hidden p-5 border-l-4 border-l-saffron bg-gradient-to-r from-saffron/10 via-card to-card",
          className,
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-saffron text-saffron-foreground shadow-sm">
              <Crown className="size-5 fill-current" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <p className="font-display font-bold text-base">Exporter Pro Active</p>
                <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                  Recommended to Buyers
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Your profile is prioritised to African & Arab importers. Quotations, Tenders &
                Knowledge unlocked.
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setOpen(true)}
            className="cursor-pointer"
          >
            Manage Plan
          </Button>
        </div>
        <SubscriptionModal open={open} onOpenChange={setOpen} />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "surface relative overflow-hidden p-4 sm:p-5 border-l-4 border-l-amber-500 bg-gradient-to-r from-amber-500/15 via-card to-card shadow-sm",
        className,
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-start gap-3 sm:gap-3.5 min-w-0">
          <div className="flex size-9 sm:size-11 items-center justify-center rounded-xl bg-amber-500 text-amber-950 shadow-sm shrink-0 mt-0.5">
            <Crown className="size-5 sm:size-6 fill-current" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <p className="font-display font-bold text-sm sm:text-base leading-snug">
                Upgrade to Pro — Get Recommended First to Buyers
              </p>
              <span className="rounded-full bg-amber-500/20 border border-amber-500/40 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-400 shrink-0">
                ₹{MONTHLY_PRICE.toLocaleString("en-IN")}/mo
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground leading-relaxed max-w-2xl">
              Free plan: view requirements only.{" "}
              <strong>
                Subscribe to send quotations, view live GCC tenders, access the Knowledge Hub, and
                be recommended first to importers.
              </strong>{" "}
              Or buy a single lead for ₹{SINGLE_PRICE}.
            </p>
          </div>
        </div>
        <Button
          size="sm"
          className="bg-saffron text-saffron-foreground hover:bg-saffron/90 font-bold shadow-sm shrink-0 cursor-pointer self-start sm:self-center"
          onClick={() => setOpen(true)}
        >
          <Sparkles className="mr-1.5 size-4" />
          View Plans
        </Button>
      </div>
      <SubscriptionModal open={open} onOpenChange={setOpen} />
    </div>
  );
}

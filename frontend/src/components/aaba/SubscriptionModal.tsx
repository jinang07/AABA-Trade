
import { useState, useEffect } from "react";
import { launchRazorpayPayment } from "@/lib/razorpay";
import { isNative } from "@/lib/capacitor";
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
  Users,
  Star,
  MailCheck,
  Building2,
} from "lucide-react";
import { cn } from "@/lib/utils";

import { CompleteProfileModal } from "@/components/aaba/CompleteProfileModal";
import { AddProductModal } from "@/components/aaba/AddProductModal";
import { getProfileCompleteness, isSupplierReadyToQuote } from "@/lib/aaba";

interface SubscriptionModalProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: React.ReactNode;
  /** If set, pre-selects a plan tab when opening */
  defaultPlan?: "single" | "annual" | "monthly";
  rfqId?: string;
  rfqTitle?: string;
  onLeadUnlocked?: () => void;
}

const ANNUAL_PRICE = 9999; // ₹ per year (first 100 customers)
const REGULAR_ANNUAL_PRICE = 15000; // ₹ per year (after first 100 customers)
const SINGLE_PRICE = 999; // ₹ per single RFQ lead

export function SubscriptionModal({
  open,
  onOpenChange,
  trigger,
  defaultPlan = "annual",
  rfqId,
  rfqTitle,
  onLeadUnlocked,
}: SubscriptionModalProps) {
  const { data: profile } = useProfile();
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<"single" | "annual" | "monthly">(
    defaultPlan === "monthly" ? "annual" : defaultPlan,
  );

  useEffect(() => {
    if (open) {
      setSelectedPlan(defaultPlan === "monthly" ? "annual" : defaultPlan);
    }
  }, [open, defaultPlan]);
  const [internalOpen, setInternalOpen] = useState(false);
  const [compulsoryProfileOpen, setCompulsoryProfileOpen] = useState(false);
  const [compulsoryProductOpen, setCompulsoryProductOpen] = useState(false);
  const [linkConfirmation, setLinkConfirmation] = useState<{
    email?: string;
    phone?: string;
    plan: "single" | "annual";
  } | null>(null);

  useEffect(() => {
    if (!open && !internalOpen) {
      setLinkConfirmation(null);
    }
  }, [open, internalOpen]);

  const isControlled = open !== undefined;
  const showModal = isControlled ? open : internalOpen;
  const setShowModal = isControlled ? (onOpenChange ?? (() => {})) : setInternalOpen;

  const isSubscribed = Boolean(profile?.is_subscribed);

  async function checkCatalogCount(): Promise<number> {
    if (!profile?.id) return 0;
    try {
      const { data } = await djangoApi
        .from("supplier_catalog")
        .select("id")
        .eq("supplier_id", profile.id);
      return data?.length ?? 0;
    } catch {
      return 0;
    }
  }

  async function handleSubscribe(plan: "single" | "annual" | "monthly") {
    if (!profile) return;

    if (plan === "single") {
      if (profile.role === "supplier") {
        const { ready, missingFields } = isSupplierReadyToQuote(profile);
        if (!ready) {
          toast.error("Profile Incomplete: GST & PAN Required", {
            description: `Please complete your profile (${missingFields.join(", ")}) before purchasing single leads to quote.`,
          });
          setShowModal(false);
          setCompulsoryProfileOpen(true);
          return;
        }
      }
    }

    setLoading(true);
    const targetPlan = plan === "single" ? "single" : "annual";

    if (isNative) {
      try {
        const linkRes = await djangoApi.payments.createPaymentLink({
          plan: targetPlan,
          rfq_id: rfqId,
        });

        if (linkRes.error || !linkRes.payment_link_id) {
          throw new Error(linkRes.error || "Failed to send payment link.");
        }

        setLinkConfirmation({
          email: linkRes.sent_to_email || profile?.email || undefined,
          phone: linkRes.sent_to_phone || profile?.whatsapp || profile?.phone || undefined,
          plan: targetPlan,
        });
      } catch (err: any) {
        toast.error(err?.message || "Could not send payment link. Please try again.");
      } finally {
        setLoading(false);
      }
      return;
    }

    setShowModal(false); // Close dialog so Radix modal focus trap doesn't block Razorpay

    await launchRazorpayPayment({
      plan: targetPlan,
      rfqId,
      rfqTitle,
      profile,
      queryClient,
      onSuccess: async () => {
        setLoading(false);
        if (targetPlan === "single") {
          onLeadUnlocked?.();
          toast.success("Single Buy Lead Unlocked!", {
            description: `Payment verified. You can now submit your quotation for ${rfqTitle ? `'${rfqTitle}'` : "this requirement"}.`,
          });
        } else {
          const completeness = getProfileCompleteness(profile);
          const productCount = await checkCatalogCount();

          if (!completeness.isComplete) {
            toast.success("Pro Annual Subscription activated — Gold Shield awarded!", {
              description: "Please complete your compulsory business compliance details (WhatsApp, GST, PAN).",
            });
            setCompulsoryProfileOpen(true);
          } else if (productCount < 3) {
            toast.success("Pro Annual Subscription activated — Gold Shield awarded!", {
              description: `Add your 3 compulsory export catalog products (${productCount}/3 added).`,
            });
            setCompulsoryProductOpen(true);
          } else {
            toast.success("AABA Verified Exporter status activated — Gold Shield awarded!", {
              description: "Gold Shield verification active. Unlimited FOB/CIF quoting on all RFQs, live tenders, and Export Docs enabled.",
            });
          }
        }
      },
      onDismiss: () => {
        setLoading(false);
      },
      onError: () => {
        setLoading(false);
      },
    });
  }

  async function handleProfileCompleteSuccess() {
    await queryClient.invalidateQueries();
    const productCount = await checkCatalogCount();
    if (productCount < 3) {
      toast.info(`Next step: Add your 3 compulsory export products (${productCount}/3 added) to activate your catalog.`);
      setCompulsoryProductOpen(true);
    } else {
      toast.success("Account setup completed. Your business profile and catalog are active.");
    }
  }

  return (
    <>
      {profile && (
        <CompleteProfileModal
          open={compulsoryProfileOpen}
          onOpenChange={setCompulsoryProfileOpen}
          profile={profile}
          compulsory={true}
          onSuccess={handleProfileCompleteSuccess}
        />
      )}
      {profile && (
        <AddProductModal
          open={compulsoryProductOpen}
          onOpenChange={setCompulsoryProductOpen}
          supplierId={profile.id}
          onSuccess={async () => {
            await queryClient.invalidateQueries();
            const productCount = await checkCatalogCount();
            if (productCount >= 3) {
              setCompulsoryProductOpen(false);
              toast.success("Catalog setup complete. All 3 required export products are published.");
            }
          }}
        />
      )}
      <Dialog open={showModal} onOpenChange={setShowModal}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="inset-0 left-0 top-0 translate-x-0 translate-y-0 w-screen h-[100dvh] max-w-none max-h-none rounded-none z-[100] sm:inset-auto sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:w-full sm:max-w-lg sm:h-auto sm:max-h-[90dvh] sm:rounded-2xl border-border/80 p-0 overflow-hidden bg-card flex flex-col gap-0 [&_[data-slot=dialog-close]]:text-white/80 [&_[data-slot=dialog-close]]:bg-white/10 [&_[data-slot=dialog-close]]:hover:bg-white/20 [&_[data-slot=dialog-close]]:hover:text-white">
        {/* Header — compact, never scrolls */}
        <div className="shrink-0 bg-gradient-to-br from-navy via-navy to-saffron/20 px-4 pt-[calc(0.85rem+env(safe-area-inset-top))] pb-3.5 sm:px-5 sm:py-4 text-white border-b border-white/10">
          {/* Top row: badge + status */}
          <div className="flex items-center justify-between gap-2 min-w-0 pr-9">
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-saffron/20 border border-saffron/40 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold text-saffron uppercase tracking-wide">
              <Crown className="size-3 fill-current" />
              AABA EXPORTER MEMBERSHIP
            </span>
            {isSubscribed ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 text-[11px] font-semibold">
                <Check className="size-3" /> Active
              </span>
            ) : (
              <span className="text-[11px] text-white/70 font-medium shrink-0">B2B Trade Verification</span>
            )}
          </div>
          <DialogTitle className="mt-2 font-display text-base sm:text-lg font-bold text-white leading-tight">
            {isSubscribed
              ? "Manage Your Exporter Membership"
              : linkConfirmation
                ? "Trade Invoice & Payment Link Requested"
                : "Become a Verified Exporter & Bid on Live GCC/Africa Tenders"}
          </DialogTitle>
          <DialogDescription className="mt-1 text-[11px] sm:text-xs text-white/75 leading-normal">
            {linkConfirmation
              ? "Complete your payment via Email or WhatsApp/SMS to activate your membership."
              : "Complete your IEC/GST exporter verification, submit FOB/CIF quotes, and connect with verified international buyers."}
          </DialogDescription>
        </div>

        {/* Scrollable body — min-h-0 is critical for flex scroll on mobile */}
        <div className="overflow-y-auto flex-1 min-h-0 p-3.5 sm:p-4">
          {isSubscribed ? (
            /* ── Active subscriber view ── */
            <div className="space-y-4">
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-3.5 flex items-start gap-3">
                <ShieldCheck className="size-5 text-emerald-500 mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold text-sm">
                    {profile?.subscription_plan === "single"
                      ? "Single RFQ / Tender Quote Submission — ₹999 + GST"
                      : "AABA Verified Exporter Annual Plan — ₹9,999/year"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                    You have full access to buyer trade introductions, FOB/CIF quotation submission, live GCC/Africa tenders, and our Export Trade Desk.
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
          ) : linkConfirmation ? (
            /* ── Confirmation screen after requesting payment link ── */
            <div className="py-4 sm:py-6 space-y-5 text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-500">
                <MailCheck className="size-7" />
              </div>

              <div className="space-y-2 max-w-md mx-auto">
                <h3 className="font-display text-lg font-bold text-foreground">
                  Trade Invoice & Payment Link Requested
                </h3>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  We have sent an official proforma invoice and secure payment link to your registered business email{" "}
                  <strong className="text-foreground">
                    ({linkConfirmation.email || "your registered email"})
                  </strong>{" "}
                  and WhatsApp/SMS{" "}
                  <strong className="text-foreground">
                    ({linkConfirmation.phone || "your registered phone"})
                  </strong>
                  . Need help with IEC verification or GST billing? Contact our Export Trade Desk.
                </p>
              </div>

              <div className="rounded-xl border border-border bg-muted/40 p-3.5 text-left space-y-1.5 max-w-md mx-auto">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <Building2 className="size-4 text-saffron shrink-0" />
                  <span>What happens next?</span>
                </div>
                <p className="text-[11px] sm:text-xs text-muted-foreground leading-relaxed">
                  Complete the invoice payment from your Email or WhatsApp/SMS in your browser. Once confirmed, your AABA Verified Exporter status activates automatically.
                </p>
              </div>

              <div className="pt-2 max-w-md mx-auto space-y-2">
                <Button
                  size="lg"
                  className="w-full h-11 font-bold cursor-pointer bg-saffron text-navy-dark hover:bg-saffron/90"
                  onClick={() => {
                    setLinkConfirmation(null);
                    setShowModal(false);
                  }}
                >
                  Done
                </Button>
              </div>
            </div>
          ) : (
            /* ── Plan picker view ── */
            <div className="space-y-3 pb-2">
              {/* Plan cards — stacked vertically, full width */}

              {/* ── Card 1: Single RFQ / Tender Quote Submission ── */}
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
                    Single RFQ / Tender Quote Submission
                  </p>
                  {selectedPlan === "single" && (
                    <span className="shrink-0 size-4.5 sm:size-5 flex items-center justify-center rounded-full bg-primary text-white text-[10px] font-bold">
                      ✓
                    </span>
                  )}
                </div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="font-display text-2xl sm:text-3xl font-extrabold text-foreground">
                    ₹{SINGLE_PRICE.toLocaleString("en-IN")}
                  </span>
                  <span className="text-xs text-muted-foreground">+ GST per quote</span>
                </div>
                <p className="mt-1 text-[11px] sm:text-xs text-muted-foreground leading-relaxed">
                  Submit an official FOB/CIF export quotation for one specific buyer requirement. Pay only when bidding on an active order.
                </p>
                <ul className="mt-2.5 space-y-1 text-[11px] sm:text-xs text-foreground">
                  {[
                    "Official export quotation submission for 1 verified buyer RFQ",
                    "Direct buyer trade introduction & coordination once quote is accepted",
                    "Does not include Gold Shield IEC/GST Exporter Verification",
                    "Does not include Live GCC/Africa Tender bidding or Trade Desk",
                  ].map((f, i) => (
                    <li key={f} className="flex items-start gap-1.5">
                      {i < 2 ? (
                        <Check className="size-3.5 text-primary shrink-0 mt-0.5" />
                      ) : (
                        <Lock className="size-3.5 text-muted-foreground/70 shrink-0 mt-0.5" />
                      )}
                      <span className={i >= 2 ? "text-muted-foreground" : ""}>{f}</span>
                    </li>
                  ))}
                </ul>
              </button>

              {/* ── Card 2: AABA Verified Exporter Annual Plan ── */}
              <div className="relative pt-2.5">
                {/* Early bird offer badge */}
                <div className="absolute top-0 right-3 z-10">
                  <span className="inline-flex items-center gap-1 rounded-full bg-saffron px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold text-navy-dark shadow-xs whitespace-nowrap">
                    <Star className="size-2.5 fill-current" /> Early Bird • First 100 Customers
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedPlan("annual")}
                  className={cn(
                    "relative w-full text-left rounded-xl border-2 p-3.5 sm:p-4 transition-all cursor-pointer",
                    selectedPlan === "annual" || selectedPlan === "monthly"
                      ? "border-saffron bg-saffron/5 ring-2 ring-saffron/20"
                      : "border-border hover:border-saffron/50 hover:bg-muted/50",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-display text-sm sm:text-base font-bold text-foreground">
                          AABA Verified Exporter Annual Plan
                        </p>
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-500/40 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-400">
                          <ShieldCheck className="size-3 fill-amber-500/20 text-amber-500" /> Gold Shield Verified
                        </span>
                      </div>
                      <p className="text-[10px] sm:text-[11px] text-muted-foreground mt-0.5">
                        Includes IEC/GST business verification & full access to GCC/Africa export tenders
                      </p>
                    </div>
                    {(selectedPlan === "annual" || selectedPlan === "monthly") && (
                      <span className="shrink-0 size-4.5 sm:size-5 flex items-center justify-center rounded-full bg-saffron text-navy-dark text-[10px] font-bold">
                        ✓
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-baseline gap-1.5">
                    <span className="font-display text-2xl sm:text-3xl font-extrabold text-foreground">
                      ₹{ANNUAL_PRICE.toLocaleString("en-IN")}
                    </span>
                    <span className="text-xs text-muted-foreground">+ GST / year</span>
                    <span className="text-[11px] text-muted-foreground line-through ml-1">
                      ₹{REGULAR_ANNUAL_PRICE.toLocaleString("en-IN")}/yr
                    </span>
                  </div>
                  <p className="text-[10px] sm:text-[11px] text-amber-600 dark:text-amber-400 font-medium mt-1">
                    Special ₹{ANNUAL_PRICE.toLocaleString("en-IN")}/- + GST for first 100 customers (₹{REGULAR_ANNUAL_PRICE.toLocaleString("en-IN")}/- + GST afterward)
                  </p>
                  <ul className="mt-2.5 space-y-1.5 text-[11px] sm:text-xs text-foreground">
                    {[
                      "Gold Shield Exporter Verification (IEC, GST & Business Credential Audit + Certificate)",
                      "Featured Verified Exporter Listing in GCC & Africa Importer Directory",
                      "Unlimited direct trade introductions & buyer coordination",
                      "Submit unlimited FOB & CIF export quotations on open RFQs",
                      "Full access to Live GCC/Africa Tenders & Dedicated Export Trade Desk",
                      "Complete 1-year trade membership & priority export manager support",
                    ].map((f) => (
                      <li key={f} className="flex items-start gap-1.5">
                        <Check className="size-3.5 text-saffron shrink-0 mt-0.5" />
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
        {!isSubscribed && !linkConfirmation && (
          <div className="shrink-0 border-t border-border bg-card px-3.5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:p-3.5 space-y-1.5">
            <Button
              size="lg"
              className={cn(
                "w-full h-11 text-xs sm:text-sm font-bold shadow-md cursor-pointer transition-all",
                selectedPlan === "annual" || selectedPlan === "monthly"
                  ? "bg-saffron text-navy-dark hover:bg-saffron/90"
                  : "bg-primary text-primary-foreground hover:bg-primary/90",
              )}
              disabled={loading}
              onClick={() => handleSubscribe(selectedPlan)}
            >
              {loading ? (
                isNative ? "Sending Payment Link…" : "Activating…"
              ) : selectedPlan === "annual" || selectedPlan === "monthly" ? (
                <>
                  {isNative ? "Request Payment Link" : "Buy Now"} — ₹{ANNUAL_PRICE.toLocaleString("en-IN")}/yr + GST
                  <ArrowRight className="ml-1.5 size-4" />
                </>
              ) : (
                <>
                  {isNative ? "Request Payment Link" : "Buy Now"} — ₹{SINGLE_PRICE.toLocaleString("en-IN")} + GST
                  <ArrowRight className="ml-1.5 size-4" />
                </>
              )}
            </Button>
            <p className="text-center text-[10px] text-muted-foreground leading-snug">
              {isNative
                ? "*18% GST invoice provided for Input Tax Credit · Payment link sent via Email & SMS"
                : "*18% GST invoice provided for Input Tax Credit · Instant activation · 1-year trade membership"}
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
    </>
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
          Verified Exporters Only
        </span>

        <h2 className="mt-3 font-display text-2xl font-bold">{title}</h2>
        <p className="mt-2 max-w-sm text-sm text-muted-foreground leading-relaxed">{description}</p>

        <div className="mt-6 w-full max-w-sm space-y-3">
          <Button
            size="lg"
            className="w-full bg-saffron text-saffron-foreground hover:bg-saffron/90 font-bold shadow-lg cursor-pointer"
            onClick={() => setModalOpen(true)}
          >
            <Crown className="mr-2 size-4 fill-current" />
            Become a Verified Exporter — ₹{ANNUAL_PRICE.toLocaleString("en-IN")}/yr
          </Button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="block w-full text-xs text-muted-foreground hover:text-foreground underline underline-offset-2 cursor-pointer transition-colors"
          >
            Or submit a single RFQ quote for ₹{SINGLE_PRICE.toLocaleString("en-IN")} + GST →
          </button>
        </div>

        {/* Mini feature pills */}
        <div className="mt-6 flex flex-wrap justify-center gap-2 max-w-md">
          {[
            { icon: Zap, label: "FOB/CIF Quotations" },
            { icon: ShieldCheck, label: "IEC/GST Verified" },
            { icon: Sparkles, label: "Live GCC Tenders" },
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

      <SubscriptionModal open={modalOpen} onOpenChange={setModalOpen} defaultPlan="annual" />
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

  if (isSubscribed) return null;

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
                Become a Verified Exporter — Bid on GCC & Africa Tenders
              </p>
              <span className="rounded-full bg-amber-500/20 border border-amber-500/40 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-400 shrink-0">
                ₹{ANNUAL_PRICE.toLocaleString("en-IN")}/yr + GST
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground leading-relaxed max-w-2xl">
              Free plan: view requirements only.{" "}
              <strong>
                Complete IEC/GST Gold Shield verification to submit unlimited FOB/CIF quotes, bid on live GCC/Africa tenders, and access the Export Trade Desk (₹9,999/- + GST/yr for first 100 members, ₹15,000/- + GST after).
              </strong>{" "}
              Or submit a single RFQ quote for ₹{SINGLE_PRICE.toLocaleString("en-IN")} + GST.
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

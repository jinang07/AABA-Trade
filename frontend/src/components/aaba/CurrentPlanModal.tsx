import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { TierBadge } from "@/components/aaba/Brand";
import { Profile } from "@/lib/django-types";
import { shortDate } from "@/lib/aaba";
import {
  ShieldCheck,
  Check,
  Sparkles,
  Building2,
  MapPin,
  Calendar,
  Plus,
  ExternalLink,
  ArrowRight,
  Zap,
  TrendingDown,
  Star,
  Award,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

interface CurrentPlanModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profile: Profile | null;
  trustTier: "gold" | "verified" | "basic";
  buyerRfqCount?: number;
  onUpgradeClick?: () => void;
}

export function CurrentPlanModal({
  open,
  onOpenChange,
  profile,
  trustTier,
  buyerRfqCount = 0,
  onUpgradeClick,
}: CurrentPlanModalProps) {
  if (!profile) return null;

  const isSupplier = profile.role === "supplier";
  const isSubscribed = Boolean(profile.is_subscribed);
  const initial = (profile.company_name || profile.contact_name || "U")[0].toUpperCase();
  const displayName = profile.company_name || profile.contact_name || "Account";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-border/80 p-0 overflow-hidden bg-card max-h-[92dvh] sm:max-h-[88dvh] flex flex-col gap-0 w-[calc(100%-1.25rem)] sm:w-full max-w-md sm:max-w-lg">
        {/* Header */}
        <div className="shrink-0 bg-gradient-to-br from-navy via-navy to-saffron/20 px-5 py-4 text-white border-b border-white/10">
          <div className="flex items-center justify-between gap-2 pr-8">
            <span className="text-[11px] font-bold uppercase tracking-wider text-saffron">
              {isSupplier ? "Exporter Account" : "Importer Account"}
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-white/80 font-medium">Trust Mark:</span>
              <TierBadge tier={trustTier} />
            </div>
          </div>
          <DialogTitle className="mt-2 font-display text-lg sm:text-xl font-bold text-white leading-tight">
            Account & Subscription Plan
          </DialogTitle>
          <DialogDescription className="mt-0.5 text-xs text-white/70">
            View your current active tier, verification status, and platform credentials.
          </DialogDescription>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 min-h-0 p-4 sm:p-5 space-y-4">
          {/* User Summary Card */}
          <div className="surface rounded-xl border border-border/70 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex size-11 items-center justify-center rounded-full bg-saffron text-sm font-bold text-saffron-foreground shadow-sm shrink-0">
                {initial}
              </div>
              <div className="min-w-0">
                <p className="font-display text-base font-bold text-foreground truncate" title={displayName}>
                  {displayName}
                </p>
                <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5 truncate">
                  <MapPin className="size-3 shrink-0" />
                  <span>{profile.city ? `${profile.city}, ` : ""}{profile.country || "Global"}</span>
                </p>
              </div>
            </div>
            <div className="shrink-0">
              <TierBadge tier={trustTier} />
            </div>
          </div>

          {/* Supplier Subscribed (Gold Shield) View */}
          {isSupplier && isSubscribed && (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-500/40 bg-gradient-to-br from-amber-500/10 via-card to-card p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 border border-amber-500/40 px-2.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                      <ShieldCheck className="size-3.5" /> Gold Shield Pro Member
                    </div>
                    <h3 className="font-display text-base font-bold text-foreground">
                      {profile.subscription_plan === "single"
                        ? "Single Lead Pass"
                        : "AABA Pro Annual Subscription"}
                    </h3>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                    <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Active
                  </span>
                </div>

                {profile.subscription_expires_at && (
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <Calendar className="size-3.5 text-muted-foreground" />
                    <span>Valid until: <strong>{shortDate(profile.subscription_expires_at)}</strong></span>
                  </p>
                )}

                <div className="pt-2 border-t border-border/60">
                  <p className="text-xs font-semibold text-foreground mb-2">Unlocked Pro Privileges:</p>
                  <ul className="space-y-1.5 text-xs text-muted-foreground">
                    <li className="flex items-center gap-2 text-foreground">
                      <ShieldCheck className="size-3.5 text-amber-500 shrink-0" />
                      <span><strong>Gold Shield badge</strong> displayed on company profile and product listings</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="size-3.5 text-emerald-500 shrink-0" />
                      <span>Unlimited FOB/CIF quotation submissions on open buyer RFQs</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="size-3.5 text-emerald-500 shrink-0" />
                      <span>Direct unmasked buyer WhatsApp & phone contacts</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="size-3.5 text-emerald-500 shrink-0" />
                      <span>Full access to GCC & African high-value trade opportunities & tenders</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="size-3.5 text-emerald-500 shrink-0" />
                      <span>Priority recommendation and search ranking to overseas importers</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Supplier Free (Unsubscribed) View */}
          {isSupplier && !isSubscribed && (
            <div className="space-y-4">
              <div className="rounded-xl border border-border bg-card p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-muted border border-border px-2 py-0.5 text-[10px] font-semibold text-muted-foreground uppercase">
                      Current Plan
                    </span>
                    <h3 className="font-display text-base font-bold text-foreground mt-1">
                      Free Exporter Account
                    </h3>
                  </div>
                  <TierBadge tier={trustTier} />
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  You are currently on the free plan. You can view open buying requirements and explore market opportunities, but quotations and buyer contact reveals are restricted.
                </p>
              </div>

              {/* Upgrade prompt to get Gold Shield */}
              <div className="rounded-xl border-2 border-amber-500/40 bg-gradient-to-br from-amber-500/15 via-card to-card p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <div className="flex size-7 items-center justify-center rounded-lg bg-amber-500 text-slate-950">
                    <ShieldCheck className="size-4" />
                  </div>
                  <h4 className="font-display text-sm font-bold text-foreground">
                    Unlock the Gold Shield Trust Badge
                  </h4>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Subscribe to AABA Pro to receive the official <strong>Gold Shield</strong> badge, unlock unlimited buyer RFQ quotations, and get recommended first to GCC & African importers.
                </p>
                <Button
                  className="w-full bg-saffron text-navy-dark hover:bg-saffron/90 font-bold text-xs sm:text-sm h-10 shadow-sm cursor-pointer"
                  onClick={() => {
                    onOpenChange(false);
                    onUpgradeClick?.();
                  }}
                >
                  <Sparkles className="size-3.5 mr-1.5" />
                  Upgrade to Pro for Gold Shield — ₹9,999/yr
                </Button>
              </div>
            </div>
          )}

          {/* Buyer View (Gold Shield) */}
          {!isSupplier && trustTier === "gold" && (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-500/40 bg-gradient-to-br from-amber-500/10 via-card to-card p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 border border-amber-500/40 px-2.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                      <ShieldCheck className="size-3.5" /> Gold Shield Importer
                    </div>
                    <h3 className="font-display text-base font-bold text-foreground">
                      Verified Buyer Status Active
                    </h3>
                  </div>
                  <TierBadge tier="gold" />
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  You have published <strong>{buyerRfqCount} trade requirements</strong> with a complete business profile.
                </p>
              </div>

              {/* Active Gold Shield Privileges & Value */}
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <div className="flex size-7 items-center justify-center rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-400">
                    <Award className="size-4" />
                  </div>
                  <div>
                    <h4 className="font-display text-sm font-bold text-foreground">
                      Active Gold Shield Privileges
                    </h4>
                    <p className="text-[11px] text-muted-foreground">
                      Why your account enjoys maximum priority on AABA
                    </p>
                  </div>
                </div>

                <div className="grid gap-2 pt-1 text-xs">
                  <div className="flex items-start gap-2.5 rounded-lg bg-background/60 p-2.5 border border-border/60">
                    <Zap className="size-4 text-amber-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-foreground">3x Faster Supplier Quotations</p>
                      <p className="text-muted-foreground text-[11px] mt-0.5 leading-relaxed">
                        Exporters prioritize Gold Shield RFQs above all others, delivering formal bids in hours.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5 rounded-lg bg-background/60 p-2.5 border border-border/60">
                    <TrendingDown className="size-4 text-emerald-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-foreground">Best Wholesale FOB & CIF Rates</p>
                      <p className="text-muted-foreground text-[11px] mt-0.5 leading-relaxed">
                        Manufacturers quote their lowest volume pricing to verified, high-intent importers.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5 rounded-lg bg-background/60 p-2.5 border border-border/60">
                    <Star className="size-4 text-amber-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-foreground">Top-of-Feed Placement</p>
                      <p className="text-muted-foreground text-[11px] mt-0.5 leading-relaxed">
                        Your RFQs are marked with the Gold Shield badge and featured at the top of exporter feeds.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5 rounded-lg bg-background/60 p-2.5 border border-border/60">
                    <ShieldCheck className="size-4 text-sky-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-foreground">Direct Trade Concierge</p>
                      <p className="text-muted-foreground text-[11px] mt-0.5 leading-relaxed">
                        Direct bilateral assistance for sample dispatch, shipping logistics, and customs documentation.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Buyer View (Verified - under 3 RFQs) */}
          {!isSupplier && trustTier !== "gold" && (
            <div className="space-y-4">
              <div className="rounded-xl border border-border bg-card p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full border border-slate-300/80 dark:border-white/20 bg-slate-200/50 dark:bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-500 dark:text-white/70">
                      <ShieldCheck className="size-3" /> Verified Importer
                    </span>
                    <h3 className="font-display text-base font-bold text-foreground mt-1.5">
                      Verified Account Status
                    </h3>
                  </div>
                  <TierBadge tier="verified" />
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Your business credentials are verified with the grey shield mark.
                </p>
              </div>

              {/* Importance of Gold Shield for Buyers */}
              <div className="rounded-xl border border-amber-500/40 bg-gradient-to-br from-amber-500/10 via-card to-card p-4 space-y-3 shadow-xs">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-amber-500 text-slate-950 shrink-0 shadow-xs">
                    <Award className="size-4" />
                  </div>
                  <div>
                    <h4 className="font-display text-sm font-bold text-foreground">
                      Why Gold Shield Matters for Importers
                    </h4>
                    <p className="text-[11px] text-muted-foreground">
                      Unlock premium privileges that give you an unfair advantage in sourcing
                    </p>
                  </div>
                </div>

                <div className="grid gap-2 pt-1">
                  <div className="flex items-start gap-2.5 text-xs rounded-lg bg-background/60 p-2.5 border border-border/60">
                    <Zap className="size-4 text-amber-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-foreground">3x Faster Supplier Quotations</p>
                      <p className="text-muted-foreground text-[11px] mt-0.5 leading-relaxed">
                        Verified Indian manufacturers prioritize Gold Shield inquiries first, responding in hours rather than days.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 text-xs rounded-lg bg-background/60 p-2.5 border border-border/60">
                    <TrendingDown className="size-4 text-emerald-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-foreground">Best Wholesale FOB & CIF Rates</p>
                      <p className="text-muted-foreground text-[11px] mt-0.5 leading-relaxed">
                        Exporters recognize you as a serious institutional importer and quote their bottom-line volume prices.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 text-xs rounded-lg bg-background/60 p-2.5 border border-border/60">
                    <Star className="size-4 text-amber-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-foreground">Top-of-Feed RFQ Visibility</p>
                      <p className="text-muted-foreground text-[11px] mt-0.5 leading-relaxed">
                        Your requirements carry the prestigious Gold Shield mark and are pinned at the top of exporter feeds.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 text-xs rounded-lg bg-background/60 p-2.5 border border-border/60">
                    <ShieldCheck className="size-4 text-sky-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-foreground">Instant Trust & Trade Concierge</p>
                      <p className="text-muted-foreground text-[11px] mt-0.5 leading-relaxed">
                        Eliminates supplier hesitation regarding overseas legitimacy and unlocks priority AABA export documentation assistance.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Progress to Gold Shield */}
              <div className="rounded-xl border border-amber-500/40 bg-gradient-to-br from-amber-500/10 via-card to-card p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="size-4 text-amber-500" />
                    <h4 className="font-display text-sm font-bold text-foreground">
                      How to Get the Gold Shield Badge
                    </h4>
                  </div>
                  <span className="text-xs font-bold text-amber-600 dark:text-amber-400 bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 rounded-full">
                    {buyerRfqCount}/3 RFQs Added
                  </span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Buyers automatically activate the prestigious <strong>Gold Shield</strong> badge by adding at least <strong>3 buying requirements (RFQs)</strong> to their trade history!
                </p>

                {/* Progress bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
                    <span>Progress: {Math.min(3, buyerRfqCount)} of 3 RFQs</span>
                    <span className="text-amber-600 dark:text-amber-400 font-bold">
                      {Math.max(0, 3 - buyerRfqCount) === 0 ? "Unlocked!" : `${3 - buyerRfqCount} more required`}
                    </span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-2.5 overflow-hidden ring-1 ring-border/50">
                    <div
                      className="bg-gradient-to-r from-amber-500 to-amber-400 h-2.5 rounded-full transition-all duration-300"
                      style={{ width: `${Math.min(100, Math.round((buyerRfqCount / 3) * 100))}%` }}
                    />
                  </div>
                </div>

                {/* 3 Step Criteria */}
                <div className="space-y-2 pt-1 border-t border-border/60">
                  <p className="text-xs font-semibold text-foreground">Criteria to Activate Gold Shield:</p>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center gap-2 text-foreground">
                      <div className="flex size-4 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-600 shrink-0">
                        <Check className="size-3" />
                      </div>
                      <span>1. Complete Business Profile & Contact Details (Done)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className={cn(
                        "flex size-4 items-center justify-center rounded-full text-xs font-bold shrink-0",
                        buyerRfqCount >= 1 ? "bg-emerald-500/20 text-emerald-600" : "bg-muted text-muted-foreground"
                      )}>
                        {buyerRfqCount >= 1 ? <Check className="size-3" /> : "1"}
                      </div>
                      <span className={buyerRfqCount >= 1 ? "text-foreground font-medium" : "text-muted-foreground"}>
                        2. Post 1st Buying Requirement (RFQ)
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className={cn(
                        "flex size-4 items-center justify-center rounded-full text-xs font-bold shrink-0",
                        buyerRfqCount >= 3 ? "bg-emerald-500/20 text-emerald-600" : "bg-muted text-muted-foreground"
                      )}>
                        {buyerRfqCount >= 3 ? <Check className="size-3" /> : "3"}
                      </div>
                      <span className={buyerRfqCount >= 3 ? "text-foreground font-medium" : "text-muted-foreground"}>
                        3. Reach 3 Total Buying Requirements (Active or Past)
                      </span>
                    </div>
                  </div>
                </div>

                <Button
                  asChild
                  className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-bold text-xs h-9 mt-2 cursor-pointer"
                  onClick={() => onOpenChange(false)}
                >
                  <Link to="/post-rfq">
                    <Plus className="size-3.5 mr-1" />
                    Post Requirement ({buyerRfqCount}/3) →
                  </Link>
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 border-t border-border bg-card p-3 sm:p-4">
          <Button
            variant="outline"
            className="w-full text-xs font-semibold h-9 cursor-pointer"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

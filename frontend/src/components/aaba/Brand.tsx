import { cn } from "@/lib/utils";
import aabaLogo from "@/assets/aaba-logo.webp";
import { Crown, Sparkles, ShieldCheck, Check } from "lucide-react";

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex size-9 sm:size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white shadow-xs ring-1 ring-white/25",
        className,
      )}
    >
      <img
        src={aabaLogo}
        alt="AABA Logo"
        width={40}
        height={40}
        className="size-full object-contain"
      />
    </span>
  );
}

export function BrandLockup({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 sm:gap-3">
      <BrandMark />
      <span className="leading-tight">
        <span
          className={cn(
            "block font-display text-sm sm:text-base font-bold",
            light ? "text-navy-foreground" : "text-foreground",
          )}
        >
          AABA
        </span>
        <span
          className={cn(
            "hidden sm:block text-[10px] sm:text-[11px] tracking-wide uppercase",
            light ? "text-subtle" : "text-muted-foreground",
          )}
        >
          Afro Arab Business Association
        </span>
      </span>
    </span>
  );
}

export function TierBadge({
  tier,
  className,
  showLabel = false,
  showBasic = false,
  darkBg = false,
  onClick,
}: {
  tier?: string | null;
  className?: string;
  showLabel?: boolean;
  showBasic?: boolean;
  darkBg?: boolean;
  onClick?: (e: React.MouseEvent) => void;
}) {
  if (tier === "gold") {
    return (
      <span
        onClick={onClick}
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-gradient-to-r from-amber-500/20 via-amber-500/15 to-amber-500/20 px-2 py-0.5 text-amber-600 dark:text-amber-400 shadow-2xs whitespace-nowrap shrink-0",
          onClick && "cursor-pointer hover:scale-105 active:scale-95 transition-all",
          className,
        )}
        title="Gold Shield Verified"
      >
        <ShieldCheck className="size-3.5 fill-amber-500/30 text-amber-500 dark:text-amber-400 shrink-0" />
        {showLabel && <span className="text-[11px] font-bold">Gold Shield</span>}
      </span>
    );
  }

  if (tier === "verified") {
    return (
      <span
        onClick={onClick}
        className={cn(
          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 shadow-2xs whitespace-nowrap shrink-0 transition-all",
          darkBg
            ? "border border-emerald-400/50 bg-emerald-500/25 text-emerald-300 hover:bg-emerald-500/35 shadow-[0_0_10px_rgba(16,185,129,0.25)]"
            : "border border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
          onClick && "cursor-pointer hover:scale-105 active:scale-95",
          className,
        )}
        title="Trusted / Verified Member"
      >
        <ShieldCheck
          className={cn(
            "size-3.5 shrink-0",
            darkBg
              ? "fill-emerald-400/25 text-emerald-400"
              : "fill-emerald-500/20 text-emerald-600 dark:text-emerald-400",
          )}
        />
        {showLabel && (
          <span
            className={cn(
              "text-[11px] font-bold",
              darkBg ? "text-emerald-300" : "text-emerald-700 dark:text-emerald-400",
            )}
          >
            Trusted
          </span>
        )}
      </span>
    );
  }

  if (showBasic && showLabel) {
    return (
      <span
        className={cn(
          "inline-flex items-center rounded-full border border-border bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-muted-foreground whitespace-nowrap shrink-0",
          className,
        )}
      >
        Basic
      </span>
    );
  }

  return null;
}

export function StatusPill({ status }: { status: string }) {
  const tone: Record<string, string> = {
    open: "bg-teal/12 text-teal border-teal/25",
    pending: "bg-accent text-accent-foreground border-gold/25",
    accepted: "bg-teal/12 text-teal border-teal/25",
    fulfilled: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/35 font-bold",
    fulfillment: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/35 font-bold",
    rejected: "bg-destructive/10 text-destructive border-destructive/25",
    completed: "bg-teal/12 text-teal border-teal/25",
  };
  const label =
    status === "fulfilled" || status === "fulfillment"
      ? "Fulfilled · Deal Closed"
      : status.replace(/_/g, " ");
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize whitespace-nowrap shrink-0",
        tone[status] ?? "bg-secondary text-secondary-foreground border-border",
      )}
    >
      {label}
    </span>
  );
}

export function SubscriptionBadge(_props?: {
  isSubscribed?: boolean;
  className?: string;
}) {
  return null;
}

export function RecommendedBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-400 shadow-xs whitespace-nowrap shrink-0",
        className,
      )}
    >
      <Sparkles className="size-3 fill-current" />
      Recommended First
    </span>
  );
}

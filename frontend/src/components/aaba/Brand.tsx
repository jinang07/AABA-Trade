import { cn } from "@/lib/utils";
import aabaLogo from "@/assets/aaba-logo.webp";
import { Crown, Sparkles } from "lucide-react";

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1 shadow-sm ring-1 ring-white/20",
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

export function TierBadge({ tier }: { tier: string }) {
  const map: Record<string, { label: string; className: string }> = {
    gold: { label: "Gold Shield", className: "bg-gold/15 text-gold border-gold/30" },
    verified: { label: "Verified Exporter", className: "bg-teal/15 text-teal border-teal/30" },
    basic: { label: "Basic", className: "bg-muted text-muted-foreground border-border" },
  };
  const t = map[tier] ?? map["basic"]!;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
        t.className,
      )}
    >
      {t.label}
    </span>
  );
}

export function StatusPill({ status }: { status: string }) {
  const tone: Record<string, string> = {
    open: "bg-teal/12 text-teal border-teal/25",
    pending: "bg-accent text-accent-foreground border-gold/25",
    accepted: "bg-teal/12 text-teal border-teal/25",
    rejected: "bg-destructive/10 text-destructive border-destructive/25",
    completed: "bg-teal/12 text-teal border-teal/25",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize",
        tone[status] ?? "bg-secondary text-secondary-foreground border-border",
      )}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

export function SubscriptionBadge({
  isSubscribed,
  className,
}: {
  isSubscribed?: boolean;
  className?: string;
}) {
  if (!isSubscribed) {
    return (
      <span
        className={cn(
          "inline-flex items-center rounded-full border border-border bg-muted/60 px-2.5 py-0.5 text-[10px] font-semibold text-muted-foreground",
          className,
        )}
      >
        Free Plan
      </span>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-saffron/40 bg-saffron/15 px-2.5 py-0.5 text-[11px] font-bold text-saffron-foreground dark:text-saffron shadow-xs",
        className,
      )}
    >
      <Crown className="size-3 fill-current text-saffron" />
      PRO Subscribed
    </span>
  );
}

export function RecommendedBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-400 shadow-xs",
        className,
      )}
    >
      <Sparkles className="size-3 fill-current" />
      Recommended First
    </span>
  );
}

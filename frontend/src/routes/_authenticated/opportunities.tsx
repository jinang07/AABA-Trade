import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { djangoApi } from "@/lib/api";
import { money, shortDate } from "@/lib/aaba";
import { useProfile } from "@/lib/auth";
import { SubscriptionModal } from "@/components/aaba/SubscriptionModal";
import { Button } from "@/components/ui/button";
import {
  Crown,
  Lock,
  Sparkles,
  Globe2,
  Building2,
  Calendar,
  Check,
  ArrowRight,
  Eye,
  Users,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/opportunities")({
  head: () => ({
    meta: [
      { title: "Arab Opportunities — AABA" },
      { name: "description", content: "Live government and private tenders across the GCC." },
      { property: "og:title", content: "Arab Opportunities — AABA" },
      {
        property: "og:description",
        content: "Live government and private tenders across the GCC.",
      },
    ],
  }),
  component: Opportunities,
});

function Opportunities() {
  const { data: profile } = useProfile();
  const [subModalOpen, setSubModalOpen] = useState(false);

  const isSubscribed = Boolean(profile?.is_subscribed);
  const isSupplier = profile?.role === "supplier";
  const isGated = isSupplier && !isSubscribed;

  const { data = [], isLoading } = useQuery({
    queryKey: ["opportunities"],
    queryFn: async () => {
      const { data, error } = await djangoApi
        .from("arab_opportunities")
        .select("*")
        .order("deadline");
      if (error) throw error;
      return data;
    },
  });

  return (
    <div className="max-w-5xl space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2">
          <h1 className="font-display text-2xl sm:text-3xl font-bold">
            Arab Opportunities & Tenders
          </h1>
          {isGated && (
            <span className="rounded-full bg-saffron/20 border border-saffron/40 px-2.5 py-0.5 text-xs font-bold text-saffron uppercase tracking-wider">
              Preview Mode
            </span>
          )}
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Live government procurement tenders and bulk buying programmes across the GCC and Africa.
        </p>
      </div>

      {/* Free Preview Notification Banner for non-subscribed suppliers */}
      {isGated && (
        <div className="rounded-xl border border-saffron/30 bg-gradient-to-r from-saffron/10 via-amber-500/10 to-transparent p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="flex size-8 items-center justify-center rounded-lg bg-saffron text-navy-dark shrink-0 mt-0.5">
              <Eye className="size-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                Free Preview: 1 Live Procurement Tender Unlocked
              </p>
              <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                You can review the first tender specifications for free. Upgrade to AABA Pro to
                reveal official buyer organizations, bid documents, and direct application links
                across all tenders.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            onClick={() => setSubModalOpen(true)}
            className="bg-saffron text-navy-dark hover:bg-saffron/90 font-bold text-xs shrink-0 cursor-pointer shadow-xs self-start sm:self-center"
          >
            <Crown className="size-3.5 mr-1.5 fill-current" />
            Unlock All Tenders
          </Button>
        </div>
      )}

      {isLoading && (
        <p className="text-sm text-muted-foreground">Loading tenders & opportunities…</p>
      )}

      {/* Tenders Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {data.map((o, index) => {
          const isSampleUnlocked = index === 0;
          const isLocked = isGated && !isSampleUnlocked;

          return (
            <div
              key={o.id}
              className={cn(
                "surface p-5 sm:p-6 flex flex-col justify-between transition-all relative overflow-hidden",
                isLocked ? "border-dashed border-border/80 bg-card/60" : "hover:border-primary/40",
              )}
            >
              <div>
                {/* Sector & Status Pill */}
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-saffron">
                    {o.sector} · {o.country}
                  </p>
                  {isGated && (
                    <div>
                      {isSampleUnlocked ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                          <Check className="size-3" /> Free Preview
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-saffron/15 border border-saffron/30 px-2 py-0.5 text-[11px] font-bold text-saffron">
                          <Lock className="size-3" /> Pro Exclusive
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Title */}
                <h2 className="mt-2 font-display text-lg font-bold text-foreground leading-snug">
                  {o.title}
                </h2>

                {/* Buyer Entity */}
                <div className="mt-2">
                  {!isLocked ? (
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Building2 className="size-3.5 text-primary shrink-0" />
                      <span className="font-semibold text-foreground">{o.buyer_entity}</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Lock className="size-3 text-saffron shrink-0" />
                      <span>
                        Buyer Entity:{" "}
                        <strong className="text-foreground/80 font-medium">
                          [Locked — Pro Members Only]
                        </strong>
                      </span>
                    </div>
                  )}
                </div>

                {/* Description */}
                <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
                  {!isLocked
                    ? (o.description ?? "No description provided.")
                    : `${(o.description ?? "Government and private enterprise procurement tender.").slice(0, 50)}… [Full scope of supply, BOQ & submission criteria reserved for Pro members]`}
                </p>
              </div>

              {/* Footer details: Value, Deadline, and Action */}
              <div className="mt-5 pt-3 border-t border-border/60">
                <div className="flex items-center justify-between text-xs">
                  <div>
                    <span className="text-muted-foreground">Budget Value: </span>
                    <strong className="font-display text-sm font-bold text-foreground">
                      {money(o.value_usd)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Deadline: </span>
                    <strong className="font-semibold text-foreground">
                      {shortDate(o.deadline)}
                    </strong>
                  </div>
                </div>

                {/* Action button */}
                <div className="mt-3.5">
                  {!isLocked ? (
                    <div className="flex items-center justify-between">
                      {o.source_url ? (
                        <a
                          href={o.source_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                        >
                          View tender documents <ExternalLink className="size-3.5" />
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                          <Check className="size-3" /> Direct procurement portal open
                        </span>
                      )}
                    </div>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() => setSubModalOpen(true)}
                      className="w-full bg-saffron text-navy-dark hover:bg-saffron/90 font-bold text-xs h-8.5 shadow-xs cursor-pointer"
                    >
                      <Crown className="size-3.5 mr-1.5 fill-current" />
                      Unlock Tender & Buyer Details
                    </Button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Upgrade Paywall Card at the bottom for free suppliers */}
      {isGated && (
        <div className="surface overflow-hidden border-2 border-saffron/40 bg-gradient-to-br from-card via-card to-saffron/5 p-6 sm:p-8 mt-8 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2.5 max-w-xl">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-saffron/20 border border-saffron/40 px-3 py-1 text-xs font-bold text-saffron uppercase tracking-wider">
                <Crown className="size-3.5 fill-current" />
                AABA Pro Exporter Pipeline
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold leading-tight">
                Unlock 20+ Active GCC & African Tenders
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Gain direct access to high-value government procurement contracts, infrastructure
                mega-projects, and corporate tenders across Saudi Arabia, UAE, Qatar, Egypt, and
                Kenya. Unblur official buyer contacts and bidding dossiers.
              </p>
              <div className="flex items-center gap-2 text-xs text-muted-foreground pt-1">
                <Users className="size-3.5 text-saffron" />
                <span>
                  <b>$50M+ in active tenders</b> published for verified exporters this quarter.
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2 shrink-0 lg:min-w-[240px]">
              <Button
                size="lg"
                className="w-full bg-saffron text-navy-dark hover:bg-saffron/90 font-bold shadow-md cursor-pointer h-12 text-sm"
                onClick={() => setSubModalOpen(true)}
              >
                <Sparkles className="size-4 mr-2" />
                Upgrade to Pro — ₹4,999/mo
              </Button>
              <button
                type="button"
                onClick={() => setSubModalOpen(true)}
                className="text-xs text-center text-muted-foreground hover:text-foreground underline underline-offset-2 cursor-pointer transition-colors"
              >
                Or buy a single lead for ₹499 →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subscription modal */}
      <SubscriptionModal open={subModalOpen} onOpenChange={setSubModalOpen} defaultPlan="monthly" />
    </div>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { djangoApi } from "@/lib/api";
import { useProfile } from "@/lib/auth";
import { SubscriptionModal } from "@/components/aaba/SubscriptionModal";
import { Button } from "@/components/ui/button";
import {
  Crown,
  Lock,
  Sparkles,
  BookOpen,
  Check,
  ArrowRight,
  ShieldCheck,
  Users,
  Eye,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/knowledge")({
  head: () => ({
    meta: [
      { title: "Knowledge Hub — AABA" },
      { name: "description", content: "Trade compliance guides for GCC and African markets." },
      { property: "og:title", content: "Knowledge Hub — AABA" },
      {
        property: "og:description",
        content: "Trade compliance guides for GCC and African markets.",
      },
    ],
  }),
  component: Knowledge,
});

function Knowledge() {
  const { data: profile } = useProfile();
  const [open, setOpen] = useState<string | null>(null);
  const [subModalOpen, setSubModalOpen] = useState(false);

  const isSubscribed = Boolean(profile?.is_subscribed);
  const isSupplier = profile?.role === "supplier";
  const isGated = isSupplier && !isSubscribed;

  const { data = [], isLoading } = useQuery({
    queryKey: ["knowledge"],
    queryFn: async () => {
      const { data, error } = await djangoApi
        .from("knowledge_articles")
        .select("*")
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });

  return (
    <div className="max-w-4xl space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2">
          <h1 className="font-display text-2xl sm:text-3xl font-bold">Knowledge Hub</h1>
          {isGated && (
            <span className="rounded-full bg-saffron/20 border border-saffron/40 px-2.5 py-0.5 text-xs font-bold text-saffron uppercase tracking-wider">
              Preview Mode
            </span>
          )}
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Rules, import duties, customs procedures and paperwork for your cross-border trade lanes.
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
                Free Preview: 1 Complete Guide Unlocked
              </p>
              <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                You can read the first compliance guide for free. Upgrade to AABA Pro to unlock all
                trade regulations, certificates of origin & customs paperwork.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            onClick={() => setSubModalOpen(true)}
            className="bg-saffron text-navy-dark hover:bg-saffron/90 font-bold text-xs shrink-0 cursor-pointer shadow-xs self-start sm:self-center"
          >
            <Crown className="size-3.5 mr-1.5 fill-current" />
            Unlock All Guides
          </Button>
        </div>
      )}

      {isLoading && <p className="text-sm text-muted-foreground">Loading knowledge hub…</p>}

      {/* Articles List */}
      <div className="space-y-4">
        {data.map((a, index) => {
          const isSampleUnlocked = index === 0;
          const isLocked = isGated && !isSampleUnlocked;

          return (
            <article
              key={a.id}
              className={cn(
                "surface p-5 sm:p-6 transition-all",
                isLocked ? "border-dashed border-border/80 bg-card/60" : "hover:border-primary/40",
              )}
            >
              {/* Category & Tag Row */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-teal">
                  {a.category}
                  {a.region ? ` · ${a.region}` : ""}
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

              {/* Title & Summary */}
              <h2 className="mt-2 font-display text-lg font-bold text-foreground leading-snug">
                {a.title}
              </h2>
              <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{a.summary}</p>

              {/* Content Body: Unlocked vs Locked */}
              {!isLocked ? (
                <>
                  {a.body && (
                    <div className="mt-4">
                      {open === a.id && (
                        <div className="rounded-lg bg-muted/50 p-4 border border-border/60 text-sm leading-relaxed whitespace-pre-line mb-3 text-foreground animate-in fade-in-50 duration-200">
                          {a.body}
                        </div>
                      )}
                      <button
                        type="button"
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-primary/80 transition-colors cursor-pointer"
                        onClick={() => setOpen(open === a.id ? null : a.id)}
                      >
                        {open === a.id ? (
                          <>
                            Show less <ChevronUp className="size-4" />
                          </>
                        ) : (
                          <>
                            Read guide <ChevronDown className="size-4" />
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </>
              ) : (
                /* Locked Teaser Box */
                <div className="mt-4 rounded-xl bg-muted/40 border border-border/80 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex size-7 items-center justify-center rounded-lg bg-card border border-saffron/30 text-saffron shrink-0">
                      <Lock className="size-3.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground">
                        Full guide & step-by-step procedures locked
                      </p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        Includes DGFT circulars, filing checklists & mandatory certificates.
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setSubModalOpen(true)}
                    className="border-saffron/40 text-saffron hover:bg-saffron/10 font-bold text-xs h-8 shrink-0 cursor-pointer self-start sm:self-center"
                  >
                    <Crown className="size-3 mr-1.5 fill-current" />
                    Unlock Guide
                  </Button>
                </div>
              )}
            </article>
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
                Unlock AABA Pro Intelligence
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold leading-tight">
                Master Cross-Border Compliance for GCC & Africa
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Subscribe to AABA Pro to access complete regulatory handbooks, SASO Saber
                certification rules, India-UAE CEPA 0% duty filing steps, and export incentive
                checklists.
              </p>
              <div className="flex items-center gap-2 text-xs text-muted-foreground pt-1">
                <Users className="size-3.5 text-saffron" />
                <span>
                  <b>1,247 Indian exporters</b> rely on AABA Pro trade compliance guides.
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

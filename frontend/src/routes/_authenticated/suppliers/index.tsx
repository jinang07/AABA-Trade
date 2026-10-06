import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { djangoApi } from "@/lib/api";
import { TierBadge, RecommendedBadge, SubscriptionBadge } from "@/components/aaba/Brand";
import { Input } from "@/components/ui/input";
import { Sparkles, Crown } from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/suppliers/")({
  head: () => ({
    meta: [
      { title: "Verified exporters — AABA" },
      { name: "description", content: "Browse the directory of verified Indian exporters." },
      { property: "og:title", content: "Verified exporters — AABA" },
      { property: "og:description", content: "Browse the directory of verified Indian exporters." },
    ],
  }),
  component: Suppliers,
});

function Suppliers() {
  const [q, setQ] = useState("");
  const { data } = useQuery({
    queryKey: ["suppliers"],
    queryFn: async () => {
      const { data } = await djangoApi.from("profiles").select("*").eq("role", "supplier");
      return data ?? [];
    },
  });

  const list = (data ?? []).filter((s) =>
    `${s.company_name} ${s.city} ${(s.industry_categories ?? []).join(" ")}`
      .toLowerCase()
      .includes(q.toLowerCase()),
  );

  // Subscribed suppliers are recommended to buyers first
  const sortedList = [...list].sort((a, b) => {
    if (Boolean(b.is_subscribed) !== Boolean(a.is_subscribed)) {
      return b.is_subscribed ? 1 : -1;
    }
    const tierScore: Record<string, number> = { gold: 3, verified: 2, basic: 1 };
    return (tierScore[b.verification_tier] || 0) - (tierScore[a.verification_tier] || 0);
  });

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Verified exporters</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Gold Shield, Verified Exporters, and Subscribed suppliers prioritized for cross-border
            trade.
          </p>
        </div>
      </div>

      {/* Recommendation notice */}
      <div className="surface mt-4 flex items-center gap-3 p-4 border-l-4 border-l-saffron bg-gradient-to-r from-saffron/10 via-card to-card text-xs text-muted-foreground">
        <Crown className="size-5 shrink-0 text-saffron fill-saffron" />
        <p>
          <span className="font-semibold text-foreground">Priority Buyer Matching: </span>
          Subscribed exporters are recommended first to African and Arab buyers and receive priority
          placement in RFQ match notifications.
        </p>
      </div>

      <Input
        className="mt-6 max-w-sm"
        placeholder="Search by company, city or category"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />

      <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {sortedList.map((s) => (
          <Link
            key={s.id}
            to="/suppliers/$supplierId"
            params={{ supplierId: s.id }}
            className={cn(
              "surface block p-5 transition-all hover:shadow-lift relative",
              s.is_subscribed &&
                "border-2 border-saffron/50 ring-1 ring-saffron/20 bg-gradient-to-b from-saffron/[0.04] to-card",
            )}
          >
            {s.is_subscribed && (
              <div className="mb-2.5 flex items-center justify-between">
                <RecommendedBadge />
                <span className="text-[10px] text-saffron font-bold uppercase tracking-wider flex items-center gap-1">
                  <Sparkles className="size-3" /> Priority Pick
                </span>
              </div>
            )}
            <div className="flex items-start justify-between gap-2">
              <p className="font-display font-semibold">{s.company_name}</p>
              <div className="flex flex-col items-end gap-1">
                <TierBadge tier={s.verification_tier} />
              </div>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {s.city}, {s.country}
            </p>
            <p className="mt-3 line-clamp-2 text-sm">{s.about}</p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/40">
              <p className="text-xs text-muted-foreground">
                {(s.industry_categories ?? []).join(" · ")}
              </p>
              <SubscriptionBadge isSubscribed={s.is_subscribed} />
            </div>
          </Link>
        ))}
        {sortedList.length === 0 && (
          <p className="text-sm text-muted-foreground">No exporters found.</p>
        )}
      </div>
    </div>
  );
}

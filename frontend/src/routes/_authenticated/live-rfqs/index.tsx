import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { djangoApi } from "@/lib/api";
import { useProfile } from "@/lib/auth";
import { money, shortDate, daysLeft, maskCompany } from "@/lib/aaba";
import { StatusPill } from "@/components/aaba/Brand";
import { SubscriptionBanner } from "@/components/aaba/SubscriptionModal";
import { Lock, Send } from "lucide-react";

export const Route = createFileRoute("/_authenticated/live-rfqs/")({
  head: () => ({
    meta: [
      { title: "Live RFQs — AABA" },
      {
        name: "description",
        content: "Open buying requirements from African and Arab importers, ready to quote.",
      },
      { property: "og:title", content: "Live RFQs — AABA" },
      {
        property: "og:description",
        content: "Open buying requirements from African and Arab importers, ready to quote.",
      },
    ],
  }),
  component: LiveRfqs,
});

function LiveRfqs() {
  const { data: profile } = useProfile();
  const { data } = useQuery({
    enabled: !!profile,
    queryKey: ["live-rfqs", profile?.id],
    queryFn: async () => {
      const { data: rfqs } = await djangoApi
        .from("rfq_requests")
        .select("*, buyer:profiles!rfq_requests_buyer_id_fkey(company_name, country, city)")
        .eq("status", "open")
        .order("created_at", { ascending: false });
      const { data: mine } = await djangoApi
        .from("rfq_quotes")
        .select("rfq_id")
        .eq("supplier_id", profile!.id);
      return { rfqs: rfqs ?? [], quoted: new Set((mine ?? []).map((q) => q.rfq_id)) };
    },
  });

  return (
    <div>
      <h1 className="font-display text-3xl font-bold">Live RFQs</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Verified demand from Africa and the Arab world. Buyer identity is masked until your quote is
        shortlisted.
      </p>

      <SubscriptionBanner className="mt-6" />

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        {(data?.rfqs ?? []).map((r) => (
          <Link
            key={r.id}
            to="/live-rfqs/$rfqId"
            params={{ rfqId: r.id }}
            className="surface block p-5 transition-shadow hover:shadow-lift"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-display text-lg font-semibold">{r.product_title}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {maskCompany(r.buyer?.company_name ?? "Buyer")} · {r.buyer?.country}
                </p>
              </div>
              {data?.quoted.has(r.id) ? (
                <StatusPill status="quoted" />
              ) : (
                <StatusPill status={r.status} />
              )}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <span>
                <span className="text-muted-foreground">Quantity: </span>
                <span className="font-semibold">
                  {r.quantity} {r.unit}
                </span>
              </span>
              <span>
                <span className="text-muted-foreground">Terms: </span>
                <span className="font-semibold">
                  {r.incoterm} {r.destination_port}
                </span>
              </span>
              <span>
                <span className="text-muted-foreground">Target: </span>
                <span className="font-semibold">{money(r.target_price, r.currency)}</span>
              </span>
              <span>
                <span className="text-muted-foreground">Closes: </span>
                <span className="font-semibold">
                  {shortDate(r.decision_deadline)} ({daysLeft(r.decision_deadline)}d)
                </span>
              </span>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-border/50 pt-3 text-xs">
              <span className="text-muted-foreground">Requirement verified</span>
              {profile?.is_subscribed ? (
                <span className="inline-flex items-center gap-1 font-semibold text-primary">
                  <Send className="size-3" /> Ready to Quote →
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                  <Lock className="size-3" /> Subscribe to quote
                </span>
              )}
            </div>
          </Link>
        ))}
        {data?.rfqs.length === 0 && (
          <p className="text-sm text-muted-foreground">No open RFQs right now.</p>
        )}
      </div>
    </div>
  );
}

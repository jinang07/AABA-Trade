import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { djangoApi } from "@/lib/api";
import { useProfile } from "@/lib/auth";
import { money, shortDate, daysLeft } from "@/lib/aaba";
import { StatusPill } from "@/components/aaba/Brand";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/my-needs/")({
  head: () => ({
    meta: [
      { title: "My requirements — AABA" },
      { name: "description", content: "All RFQs you posted and the quotes they attracted." },
      { property: "og:title", content: "My requirements — AABA" },
      { property: "og:description", content: "All RFQs you posted and the quotes they attracted." },
    ],
  }),
  component: MyNeeds,
});

function MyNeeds() {
  const { data: profile } = useProfile();
  const { data } = useQuery({
    enabled: !!profile,
    queryKey: ["my-needs", profile?.id],
    queryFn: async () => {
      const { data: rfqs } = await djangoApi
        .from("rfq_requests")
        .select("*")
        .eq("buyer_id", profile!.id)
        .order("created_at", { ascending: false });
      const { data: quotes } = await djangoApi.from("rfq_quotes").select("id, rfq_id, unit_price");
      return { rfqs: rfqs ?? [], quotes: quotes ?? [] };
    },
  });

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">My requirements</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track every RFQ and compare incoming quotes side by side.
          </p>
        </div>
        <Button asChild>
          <Link to="/post-rfq">Post RFQ</Link>
        </Button>
      </div>

      <div className="mt-8 space-y-4">
        {(data?.rfqs ?? []).map((r) => {
          const count = (data?.quotes ?? []).filter((q) => q.rfq_id === r.id).length;
          return (
            <Link
              key={r.id}
              to="/my-needs/$rfqId"
              params={{ rfqId: r.id }}
              className="surface block p-5 transition-shadow hover:shadow-lift"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-display text-lg font-semibold">{r.product_title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {r.quantity} {r.unit} · HS {r.hs_code || "—"} · {r.incoterm}{" "}
                    {r.destination_port} · {r.destination_country}
                  </p>
                </div>
                <StatusPill status={r.status} />
              </div>
              <div className="mt-4 flex flex-wrap gap-6 text-sm">
                <span>
                  <span className="text-muted-foreground">Quotes: </span>
                  <span className="font-semibold">{count}</span>
                </span>
                <span>
                  <span className="text-muted-foreground">Target: </span>
                  <span className="font-semibold">{money(r.target_price, r.currency)}</span>
                </span>
                <span>
                  <span className="text-muted-foreground">Decision by: </span>
                  <span className="font-semibold">
                    {shortDate(r.decision_deadline)} ({daysLeft(r.decision_deadline)}d)
                  </span>
                </span>
              </div>
            </Link>
          );
        })}
        {data?.rfqs.length === 0 && (
          <p className="text-sm text-muted-foreground">You haven't posted a requirement yet.</p>
        )}
      </div>
    </div>
  );
}

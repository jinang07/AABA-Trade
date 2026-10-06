import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { djangoApi } from "@/lib/api";
import { useProfile } from "@/lib/auth";
import { money, shortDate, stageLabel, daysLeft } from "@/lib/aaba";
import { StatusPill } from "@/components/aaba/Brand";
import { Button } from "@/components/ui/button";
import { SubscriptionBanner } from "@/components/aaba/SubscriptionModal";

export const Route = createFileRoute("/_authenticated/workspace")({
  head: () => ({
    meta: [
      { title: "Workspace overview — AABA" },
      { name: "description", content: "Your live RFQs, quotes and shipments at a glance." },
      { property: "og:title", content: "Workspace overview — AABA" },
      { property: "og:description", content: "Live RFQs, quotes and shipments at a glance." },
    ],
  }),
  component: Overview,
});

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="surface p-5">
      <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{label}</p>
      <p className="mt-2 font-display text-2xl font-bold">{value}</p>
    </div>
  );
}

function Overview() {
  const { data: profile } = useProfile();
  const isSupplier = profile?.role === "supplier";

  const { data } = useQuery({
    enabled: !!profile,
    queryKey: ["overview", profile?.id],
    queryFn: async () => {
      const [rfqs, quotes, orders] = await Promise.all([
        isSupplier
          ? djangoApi
              .from("rfq_requests")
              .select("*")
              .eq("status", "open")
              .order("created_at", { ascending: false })
              .limit(5)
          : djangoApi
              .from("rfq_requests")
              .select("*")
              .eq("buyer_id", profile!.id)
              .order("created_at", { ascending: false })
              .limit(5),
        isSupplier
          ? djangoApi.from("rfq_quotes").select("*").eq("supplier_id", profile!.id)
          : djangoApi.from("rfq_quotes").select("*"),
        djangoApi
          .from("trade_orders")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(5),
      ]);
      return {
        rfqs: rfqs.data ?? [],
        quotes: quotes.data ?? [],
        orders: orders.data ?? [],
      };
    },
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            {isSupplier ? "Exporter workspace" : "Importer workspace"}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-muted-foreground leading-relaxed">
            {isSupplier
              ? "Track live demand from Africa and the Arab world, quote fast, ship on time."
              : "Post requirements, compare verified Indian exporters and follow every shipment."}
          </p>
        </div>
        <Button asChild>
          <Link to={isSupplier ? "/live-rfqs" : "/post-rfq"}>
            {isSupplier ? "Browse live RFQs" : "Post a new RFQ"}
          </Link>
        </Button>
      </div>

      <SubscriptionBanner />

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat
          label={isSupplier ? "Open RFQs in market" : "My open RFQs"}
          value={data?.rfqs.length ?? 0}
        />
        <Stat
          label={isSupplier ? "Quotes submitted" : "Quotes received"}
          value={data?.quotes.length ?? 0}
        />
        <Stat label="Active orders" value={data?.orders.length ?? 0} />
      </div>

      <section>
        <h2 className="font-display text-xl font-semibold">
          {isSupplier ? "Latest demand" : "My latest requirements"}
        </h2>
        <div className="mt-4 space-y-3">
          {(data?.rfqs ?? []).map((r) => (
            <Link
              key={r.id}
              to={isSupplier ? "/live-rfqs/$rfqId" : "/my-needs/$rfqId"}
              params={{ rfqId: r.id }}
              className="surface flex flex-wrap items-center justify-between gap-3 p-4 transition-shadow hover:shadow-lift"
            >
              <div>
                <p className="font-display font-semibold">{r.product_title}</p>
                <p className="text-sm text-muted-foreground">
                  {r.quantity} {r.unit} · {r.incoterm} {r.destination_port ?? ""} ·{" "}
                  {r.destination_country ?? ""}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm text-muted-foreground">
                  {daysLeft(r.decision_deadline)}d to decide
                </span>
                <StatusPill status={r.status} />
              </div>
            </Link>
          ))}
          {data?.rfqs.length === 0 && (
            <p className="text-sm text-muted-foreground">Nothing here yet.</p>
          )}
        </div>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold">Shipments in progress</h2>
        <div className="mt-4 space-y-3">
          {(data?.orders ?? []).map((o) => (
            <Link
              key={o.id}
              to="/orders/$orderId"
              params={{ orderId: o.id }}
              className="surface flex flex-wrap items-center justify-between gap-3 p-4 transition-shadow hover:shadow-lift"
            >
              <div>
                <p className="font-display font-semibold">{o.product_title}</p>
                <p className="text-sm text-muted-foreground">
                  {o.order_number} · {o.port_of_loading} → {o.destination_port}
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold">{money(o.total_value, o.currency)}</p>
                <p className="text-xs text-muted-foreground">
                  {stageLabel(o.status)} · {shortDate(o.created_at)}
                </p>
              </div>
            </Link>
          ))}
          {data?.orders.length === 0 && (
            <p className="text-sm text-muted-foreground">No orders yet.</p>
          )}
        </div>
      </section>
    </div>
  );
}

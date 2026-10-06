import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { djangoApi } from "@/lib/api";
import { useProfile } from "@/lib/auth";
import { money, shortDate, orderNumber, MILESTONE_TITLES } from "@/lib/aaba";
import { StatusPill, TierBadge } from "@/components/aaba/Brand";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/my-needs/$rfqId")({
  head: () => ({
    meta: [
      { title: "Compare quotes — AABA" },
      { name: "description", content: "Compare exporter quotes and award the contract." },
      { property: "og:title", content: "Compare quotes — AABA" },
      { property: "og:description", content: "Compare exporter quotes and award the contract." },
    ],
  }),
  component: CompareQuotes,
  errorComponent: () => (
    <p className="text-sm text-destructive">This requirement could not be loaded.</p>
  ),
});

function CompareQuotes() {
  const { rfqId } = Route.useParams();
  const { data: profile } = useProfile();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { data } = useQuery({
    queryKey: ["rfq-detail", rfqId],
    queryFn: async () => {
      const { data: rfq } = await djangoApi
        .from("rfq_requests")
        .select("*")
        .eq("id", rfqId)
        .maybeSingle();
      const { data: quotes } = await djangoApi
        .from("rfq_quotes")
        .select("*, supplier:profiles!rfq_quotes_supplier_id_fkey(*)")
        .eq("rfq_id", rfqId)
        .order("unit_price", { ascending: true });
      return { rfq, quotes: quotes ?? [] };
    },
  });

  async function accept(quote: NonNullable<typeof data>["quotes"][number]) {
    if (!profile || !data?.rfq) return;
    try {
      const { data: order, error } = await djangoApi
        .from("trade_orders")
        .insert({
          order_number: orderNumber(),
          rfq_id: data.rfq.id,
          quote_id: quote.id,
          buyer_id: profile.id,
          supplier_id: quote.supplier_id,
          product_title: data.rfq.product_title,
          port_of_loading: quote.port_of_loading,
          destination_port: data.rfq.destination_port,
          total_value: quote.total_value ?? quote.unit_price * Number(data.rfq.quantity),
          currency: quote.currency,
        })
        .select()
        .single();
      if (error) throw error;

      await djangoApi.from("order_milestones").insert(
        MILESTONE_TITLES.map((title, i) => ({
          order_id: order.id,
          title,
          sequence: i + 1,
          completed: i === 0,
          completed_at: i === 0 ? new Date().toISOString() : null,
        })),
      );
      await djangoApi.from("payment_tracking").insert({
        order_id: order.id,
        amount: order.total_value,
        currency: order.currency,
        status: "pending",
      });
      await djangoApi.from("rfq_quotes").update({ status: "accepted" }).eq("id", quote.id);
      await djangoApi.from("rfq_requests").update({ status: "fulfillment" }).eq("id", data.rfq.id);

      queryClient.invalidateQueries();
      toast.success(`Contract awarded — order ${order.order_number}`);
      navigate({ to: "/orders/$orderId", params: { orderId: order.id } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not award the contract");
    }
  }

  const rfq = data?.rfq;
  if (!rfq) return <p className="text-sm text-muted-foreground">Loading requirement…</p>;

  return (
    <div>
      <Link to="/my-needs" className="text-sm text-muted-foreground hover:underline">
        ← My requirements
      </Link>
      <div className="surface mt-4 p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold">{rfq.product_title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {rfq.quantity} {rfq.unit} · HS {rfq.hs_code || "—"} · {rfq.incoterm}{" "}
              {rfq.destination_port} · {rfq.destination_country}
            </p>
          </div>
          <StatusPill status={rfq.status} />
        </div>
        {rfq.product_description && <p className="mt-4 text-sm">{rfq.product_description}</p>}
        {rfq.quality_specs && (
          <p className="mt-2 text-sm text-muted-foreground">Specs: {rfq.quality_specs}</p>
        )}
        <p className="mt-4 text-sm text-muted-foreground">
          Target {money(rfq.target_price, rfq.currency)} · decision by{" "}
          {shortDate(rfq.decision_deadline)}
        </p>
      </div>

      <h2 className="mt-10 font-display text-xl font-semibold">
        Quotes received ({data?.quotes.length ?? 0})
      </h2>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {(data?.quotes ?? []).map((q) => (
          <article key={q.id} className="surface p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-display font-semibold">{q.supplier?.company_name}</p>
                <p className="text-xs text-muted-foreground">
                  {q.supplier?.city}, {q.supplier?.country}
                </p>
              </div>
              <TierBadge tier={q.supplier?.verification_tier ?? "basic"} />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-muted-foreground">Unit price</p>
                <p className="font-display text-lg font-bold">
                  {money(q.unit_price, q.currency)} {q.price_incoterm}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Total value</p>
                <p className="font-semibold">{money(q.total_value, q.currency)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Port of loading</p>
                <p className="font-semibold">{q.port_of_loading ?? "—"}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Production</p>
                <p className="font-semibold">{q.production_days ?? "—"} days</p>
              </div>
              <div>
                <p className="text-muted-foreground">Sample</p>
                <p className="font-semibold capitalize">{q.sample_offer}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Status</p>
                <StatusPill status={q.status} />
              </div>
            </div>
            {q.notes && <p className="mt-4 text-sm text-muted-foreground">{q.notes}</p>}
            <div className="mt-5 flex gap-2">
              <Button onClick={() => accept(q)} disabled={q.status === "accepted"}>
                {q.status === "accepted" ? "Awarded" : "Accept & create order"}
              </Button>
              <Button asChild variant="secondary">
                <Link to="/suppliers/$supplierId" params={{ supplierId: q.supplier_id }}>
                  View exporter
                </Link>
              </Button>
            </div>
          </article>
        ))}
        {data?.quotes.length === 0 && (
          <p className="text-sm text-muted-foreground">No quotes yet — exporters are reviewing.</p>
        )}
      </div>
    </div>
  );
}

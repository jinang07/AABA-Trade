import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { djangoApi } from "@/lib/api";
import { money, shortDate, stageLabel, stageIndex, ORDER_STAGES } from "@/lib/aaba";

export const Route = createFileRoute("/_authenticated/orders/")({
  head: () => ({
    meta: [
      { title: "My orders — AABA" },
      {
        name: "description",
        content: "Every trade order, from contract signature to customs clearance.",
      },
      { property: "og:title", content: "My orders — AABA" },
      {
        property: "og:description",
        content: "Every trade order, from contract signature to customs clearance.",
      },
    ],
  }),
  component: Orders,
});

function Orders() {
  const { data } = useQuery({
    queryKey: ["orders"],
    queryFn: async () => {
      const { data } = await djangoApi
        .from("trade_orders")
        .select("*")
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  return (
    <div>
      <h1 className="font-display text-3xl font-bold">My orders</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Five-stage milestone tracking with a shared document vault and payment status.
      </p>

      <div className="mt-8 space-y-4">
        {(data ?? []).map((o) => (
          <Link
            key={o.id}
            to="/orders/$orderId"
            params={{ orderId: o.id }}
            className="surface block p-5 transition-shadow hover:shadow-lift"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-display text-lg font-semibold">{o.product_title}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {o.order_number} · {o.port_of_loading} → {o.destination_port} ·{" "}
                  {shortDate(o.created_at)}
                </p>
              </div>
              <p className="font-display text-lg font-bold">{money(o.total_value, o.currency)}</p>
            </div>
            <div className="mt-5 flex gap-1">
              {ORDER_STAGES.map((s, i) => (
                <span
                  key={s.key}
                  className={
                    "h-1.5 flex-1 rounded-full " +
                    (i <= stageIndex(o.status) ? "bg-saffron" : "bg-border")
                  }
                />
              ))}
            </div>
            <p className="mt-2 text-xs font-semibold text-saffron uppercase">
              {stageLabel(o.status)}
            </p>
          </Link>
        ))}
        {data?.length === 0 && <p className="text-sm text-muted-foreground">No orders yet.</p>}
      </div>
    </div>
  );
}

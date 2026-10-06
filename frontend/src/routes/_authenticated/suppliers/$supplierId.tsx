import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { djangoApi } from "@/lib/api";
import { TierBadge, RecommendedBadge, SubscriptionBadge } from "@/components/aaba/Brand";
import { money } from "@/lib/aaba";

export const Route = createFileRoute("/_authenticated/suppliers/$supplierId")({
  head: () => ({
    meta: [
      { title: "Exporter profile — AABA" },
      {
        name: "description",
        content: "Certifications, ports and product catalog of a verified exporter.",
      },
      { property: "og:title", content: "Exporter profile — AABA" },
      {
        property: "og:description",
        content: "Certifications, ports and product catalog of a verified exporter.",
      },
    ],
  }),
  component: SupplierProfile,
  errorComponent: () => (
    <p className="text-sm text-destructive">This exporter could not be loaded.</p>
  ),
});

function SupplierProfile() {
  const { supplierId } = Route.useParams();
  const { data } = useQuery({
    queryKey: ["supplier", supplierId],
    queryFn: async () => {
      const { data: supplier } = await djangoApi
        .from("profiles")
        .select("*")
        .eq("id", supplierId)
        .maybeSingle();
      const { data: catalog } = await djangoApi
        .from("supplier_catalog")
        .select("*")
        .eq("supplier_id", supplierId);
      return { supplier, catalog: catalog ?? [] };
    },
  });

  const s = data?.supplier;
  if (!s) return <p className="text-sm text-muted-foreground">Loading exporter…</p>;

  return (
    <div className="max-w-4xl">
      <Link to="/suppliers" className="text-sm text-muted-foreground hover:underline">
        ← Exporters
      </Link>

      <div className="surface mt-4 p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-2xl font-bold">{s.company_name}</h1>
              {s.is_subscribed && <RecommendedBadge />}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {s.city}, {s.country}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <TierBadge tier={s.verification_tier} />
            <SubscriptionBadge isSubscribed={s.is_subscribed} />
          </div>
        </div>
        {s.about && <p className="mt-4 text-sm">{s.about}</p>}
        <div className="mt-6 grid gap-4 sm:grid-cols-3 text-sm">
          <div>
            <p className="text-muted-foreground">Categories</p>
            <p className="font-semibold">{s.industry_categories.join(", ") || "—"}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Certifications</p>
            <p className="font-semibold">{s.certifications.join(", ") || "—"}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Export ports</p>
            <p className="font-semibold">{s.export_ports.join(", ") || "—"}</p>
          </div>
        </div>
      </div>

      <h2 className="mt-10 font-display text-xl font-semibold">Product catalog</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {data?.catalog.map((c) => (
          <article key={c.id} className="surface p-5">
            <p className="font-display font-semibold">{c.product_name}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              HS {c.hs_code || "—"} · {c.category}
            </p>
            <p className="mt-3 text-sm">{c.description}</p>
            <p className="mt-3 text-sm">
              <span className="text-muted-foreground">Indicative: </span>
              <b>{money(c.indicative_price, c.currency)}</b> / {c.unit} · MOQ {c.moq ?? "—"}
            </p>
          </article>
        ))}
        {data?.catalog.length === 0 && (
          <p className="text-sm text-muted-foreground">No catalog items published yet.</p>
        )}
      </div>
    </div>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { djangoApi } from "@/lib/api";
import { shortDate } from "@/lib/aaba";
import { Button } from "@/components/ui/button";
import {
  ShieldCheck,
  Package,
  Inbox,
  TrendingUp,
  ArrowRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Platform Overview — AABA Admin" },
      { name: "description", content: "Showcase running RFQs, verified product catalog, and active bids." },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const [activeTab, setActiveTab] = useState<"rfqs" | "catalog" | "bids">("rfqs");

  // 1. Fetch running RFQs
  const { data: rfqs = [], isLoading: loadingRfqs, refetch: refetchRfqs } = useQuery({
    queryKey: ["admin-showcase-rfqs"],
    queryFn: async () => {
      const { data } = await djangoApi.from("rfq_requests").select("*");
      return data ?? [];
    },
  });

  // 2. Fetch product catalog
  const { data: catalog = [], isLoading: loadingCatalog, refetch: refetchCatalog } = useQuery({
    queryKey: ["admin-showcase-catalog"],
    queryFn: async () => {
      const { data } = await djangoApi.from("supplier_catalog").select("*");
      return data ?? [];
    },
  });

  // 3. Fetch active bids / quotes
  const { data: bids = [], isLoading: loadingBids, refetch: refetchBids } = useQuery({
    queryKey: ["admin-showcase-bids"],
    queryFn: async () => {
      const { data } = await djangoApi.from("rfq_quotes").select("*");
      return data ?? [];
    },
  });

  // Fetch suppliers list to map supplier names
  const { data: suppliers = [] } = useQuery({
    queryKey: ["admin-showcase-suppliers"],
    queryFn: async () => {
      const { data } = await djangoApi.from("profiles").select("*").eq("role", "supplier");
      return data ?? [];
    },
  });

  const supplierMap = new Map(suppliers.map((s: any) => [s.id, s]));
  const rfqMap = new Map(rfqs.map((r: any) => [r.id, r]));

  // Count active / open RFQs
  const activeRfqs = rfqs.filter((r: any) => r.status !== "fulfilled" && r.status !== "cancelled");
  const runningRfqsCount = activeRfqs.length > 0 ? activeRfqs.length : rfqs.length;

  const refreshAll = () => {
    refetchRfqs();
    refetchCatalog();
    refetchBids();
  };

  return (
    <div className="w-full max-w-6xl space-y-6 min-w-0">
      {/* Top Showcase Hero Header */}
      <div className="surface p-6 sm:p-7 rounded-2xl border border-border/80 bg-gradient-to-br from-card via-card to-primary/5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <ShieldCheck className="size-5" />
              </span>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                AABA Platform Overview
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-full">
                <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Network Active
              </span>
            </div>
            <p className="text-sm text-muted-foreground max-w-2xl">
              Cross-border B2B trade gateway connecting verified Indian manufacturers and exporters with African and Arab buyers.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={refreshAll}
              className="h-9 text-xs cursor-pointer"
            >
              Refresh Data
            </Button>
            <Button asChild size="sm" className="h-9 text-xs bg-primary hover:bg-primary/90 text-primary-foreground">
              <Link to="/live-rfqs">
                View Live Market →
              </Link>
            </Button>
          </div>
        </div>
      </div>

      {/* The 3 Core Pillars: Running RFQs, Product Catalog, Active Bids */}
      <div className="grid gap-4 sm:grid-cols-3">
        {/* Pillar 1: Running RFQs */}
        <div
          onClick={() => setActiveTab("rfqs")}
          className={cn(
            "surface p-5 rounded-2xl border transition-all cursor-pointer space-y-3 relative overflow-hidden group hover:shadow-md",
            activeTab === "rfqs"
              ? "border-primary ring-2 ring-primary/20 bg-primary/5"
              : "border-border/80 hover:border-border"
          )}
        >
          <div className="flex items-center justify-between">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand-blue/10 text-brand-blue dark:text-blue-400">
              <Inbox className="size-5" />
            </span>
            <span className="text-xs font-bold text-brand-blue dark:text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-full">
              Live Demand
            </span>
          </div>
          <div>
            <div className="font-display text-3xl font-bold text-foreground">
              {runningRfqsCount}
            </div>
            <div className="text-sm font-semibold text-foreground mt-0.5">
              Running RFQs
            </div>
            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
              Verified purchase requirements posted by African and Arab buyers waiting for bids.
            </p>
          </div>
          <div className="pt-2 flex items-center justify-between text-xs font-semibold text-primary">
            <span>Show Running RFQs</span>
            <ArrowRight className="size-3.5 group-hover:translate-x-1 transition-transform" />
          </div>
        </div>

        {/* Pillar 2: Product Catalog */}
        <div
          onClick={() => setActiveTab("catalog")}
          className={cn(
            "surface p-5 rounded-2xl border transition-all cursor-pointer space-y-3 relative overflow-hidden group hover:shadow-md",
            activeTab === "catalog"
              ? "border-primary ring-2 ring-primary/20 bg-primary/5"
              : "border-border/80 hover:border-border"
          )}
        >
          <div className="flex items-center justify-between">
            <span className="flex size-10 items-center justify-center rounded-xl bg-saffron/10 text-saffron">
              <Package className="size-5" />
            </span>
            <span className="text-xs font-bold text-saffron bg-saffron/10 px-2 py-0.5 rounded-full">
              Export Ready
            </span>
          </div>
          <div>
            <div className="font-display text-3xl font-bold text-foreground">
              {catalog.length}
            </div>
            <div className="text-sm font-semibold text-foreground mt-0.5">
              Product Catalog
            </div>
            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
              Verified export-ready products across Agriculture, Spices, Textiles & Engineering.
            </p>
          </div>
          <div className="pt-2 flex items-center justify-between text-xs font-semibold text-primary">
            <span>Show Product Catalog</span>
            <ArrowRight className="size-3.5 group-hover:translate-x-1 transition-transform" />
          </div>
        </div>

        {/* Pillar 3: Active Bids */}
        <div
          onClick={() => setActiveTab("bids")}
          className={cn(
            "surface p-5 rounded-2xl border transition-all cursor-pointer space-y-3 relative overflow-hidden group hover:shadow-md",
            activeTab === "bids"
              ? "border-primary ring-2 ring-primary/20 bg-primary/5"
              : "border-border/80 hover:border-border"
          )}
        >
          <div className="flex items-center justify-between">
            <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <TrendingUp className="size-5" />
            </span>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">
              Competitive Quotes
            </span>
          </div>
          <div>
            <div className="font-display text-3xl font-bold text-foreground">
              {bids.length}
            </div>
            <div className="text-sm font-semibold text-foreground mt-0.5">
              Active Bids Placed
            </div>
            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
              Live competitive bids submitted by Indian exporters with FOB/CIF prices & timelines.
            </p>
          </div>
          <div className="pt-2 flex items-center justify-between text-xs font-semibold text-primary">
            <span>Show Active Bids</span>
            <ArrowRight className="size-3.5 group-hover:translate-x-1 transition-transform" />
          </div>
        </div>
      </div>

      {/* Main Tabbed Showcase Section */}
      <div className="surface rounded-2xl border border-border/80 overflow-hidden">
        {/* Navigation Tabs Header */}
        <div className="flex items-center border-b border-border bg-muted/40 px-4 pt-3 overflow-x-auto gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("rfqs")}
            className={cn(
              "flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 -mb-px transition-colors cursor-pointer shrink-0",
              activeTab === "rfqs"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            <Inbox className="size-4" />
            <span>Running RFQs ({runningRfqsCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("catalog")}
            className={cn(
              "flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 -mb-px transition-colors cursor-pointer shrink-0",
              activeTab === "catalog"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            <Package className="size-4" />
            <span>Product Catalog ({catalog.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("bids")}
            className={cn(
              "flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 -mb-px transition-colors cursor-pointer shrink-0",
              activeTab === "bids"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            <TrendingUp className="size-4" />
            <span>Active Bids ({bids.length})</span>
          </button>
        </div>

        {/* Tab 1: Running RFQs */}
        {activeTab === "rfqs" && (
          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-foreground">
                  Live Running Buyer Requirements
                </h2>
                <p className="text-xs text-muted-foreground">
                  Showing active bulk inquiries posted by buyers across Africa and the Arab world.
                </p>
              </div>
              <Button asChild size="sm" variant="outline" className="h-8 text-xs">
                <Link to="/live-rfqs">Open Full RFQ Board →</Link>
              </Button>
            </div>

            {loadingRfqs ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                Loading running RFQs…
              </div>
            ) : rfqs.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                No active RFQs currently found.
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {rfqs.map((rfq: any) => {
                  const quoteCount = bids.filter((b: any) => b.rfq === rfq.id || b.rfq_id === rfq.id).length;
                  return (
                    <div
                      key={rfq.id}
                      className="rounded-xl border border-border/80 p-4 bg-card hover:border-primary/50 transition-all space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-primary bg-primary/10 px-2 py-0.5 rounded-md">
                            {rfq.industry_category || "General Trade"}
                          </span>
                          <h3 className="font-semibold text-sm text-foreground mt-1 line-clamp-1">
                            {rfq.product_title}
                          </h3>
                        </div>
                        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full shrink-0">
                          {quoteCount} {quoteCount === 1 ? "bid" : "bids"}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                        <div>
                          <span className="block text-[11px] text-muted-foreground/70">Quantity</span>
                          <span className="font-semibold text-foreground">
                            {rfq.quantity?.toLocaleString?.() || rfq.quantity} {rfq.unit}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[11px] text-muted-foreground/70">Target Budget</span>
                          <span className="font-semibold text-foreground">
                            {rfq.target_price ? `${rfq.currency || "USD"} ${rfq.target_price}` : "Open to quotes"}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[11px] text-muted-foreground/70">Destination</span>
                          <span className="font-semibold text-foreground truncate block">
                            {rfq.destination_port || "African / Arab Port"}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[11px] text-muted-foreground/70">Terms</span>
                          <span className="font-semibold text-foreground">
                            {rfq.incoterm || "FOB / CIF"}
                          </span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-border/60 flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">
                          Posted: {shortDate(rfq.created_at)}
                        </span>
                        <Link
                          to="/live-rfqs"
                          className="font-semibold text-primary hover:underline flex items-center gap-1"
                        >
                          View RFQ →
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Product Catalog */}
        {activeTab === "catalog" && (
          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-foreground">
                  Verified Exporter Product Catalog
                </h2>
                <p className="text-xs text-muted-foreground">
                  Ready-to-ship export products with verified quality specifications and MOQ pricing.
                </p>
              </div>
              <Button asChild size="sm" variant="outline" className="h-8 text-xs">
                <Link to="/suppliers">Browse Full Catalog →</Link>
              </Button>
            </div>

            {loadingCatalog ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                Loading product catalog…
              </div>
            ) : catalog.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                No products in catalog.
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {catalog.map((item: any) => {
                  const supplier = supplierMap.get(item.supplier);
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-border/80 p-4 bg-card hover:border-primary/50 transition-all space-y-3 flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-saffron bg-saffron/10 px-2 py-0.5 rounded-md">
                            {item.category || "Export Product"}
                          </span>
                          {item.hs_code && (
                            <span className="text-[10px] font-mono text-muted-foreground">
                              HS {item.hs_code}
                            </span>
                          )}
                        </div>
                        <h3 className="font-semibold text-sm text-foreground line-clamp-1">
                          {item.product_name}
                        </h3>
                        {item.description && (
                          <p className="text-xs text-muted-foreground line-clamp-2">
                            {item.description}
                          </p>
                        )}
                      </div>

                      <div className="pt-3 border-t border-border/60 space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Indicative Price:</span>
                          <span className="font-bold text-foreground">
                            {item.indicative_price
                              ? `${item.currency || "USD"} ${item.indicative_price} / ${item.unit || "Unit"}`
                              : "Upon Request"}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Min. Order (MOQ):</span>
                          <span className="font-semibold text-foreground">
                            {item.moq ? `${item.moq.toLocaleString?.() || item.moq} ${item.unit || "Units"}` : "Negotiable"}
                          </span>
                        </div>
                        {supplier && (
                          <div className="flex items-center justify-between pt-1 text-[11px] text-muted-foreground">
                            <span className="truncate">By {supplier.company_name || supplier.contact_name}</span>
                            <span className="text-emerald-600 font-semibold shrink-0">✓ Verified</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Active Bids */}
        {activeTab === "bids" && (
          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-foreground">
                  Active Supplier Bids & Quotations
                </h2>
                <p className="text-xs text-muted-foreground">
                  Live competitive pricing, FOB/CIF terms, and production lead times submitted by suppliers.
                </p>
              </div>
              <span className="text-xs font-semibold text-primary bg-primary/10 px-3 py-1 rounded-full">
                {bids.length} Total Bids Active
              </span>
            </div>

            {loadingBids ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                Loading active bids…
              </div>
            ) : bids.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                No bids recorded yet.
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {bids.map((bid: any) => {
                  const rfq = rfqMap.get(bid.rfq || bid.rfq_id);
                  const supplier = supplierMap.get(bid.supplier || bid.supplier_id);
                  return (
                    <div
                      key={bid.id}
                      className="rounded-xl border border-border/80 p-4 bg-card hover:border-primary/50 transition-all space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md">
                            Active Quote
                          </span>
                          <h3 className="font-semibold text-sm text-foreground mt-1 line-clamp-1">
                            {rfq?.product_title || `Requirement #${bid.rfq || bid.rfq_id}`}
                          </h3>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                            {bid.currency || "USD"} {bid.unit_price}
                          </span>
                          <span className="block text-[10px] text-muted-foreground uppercase">
                            {bid.price_incoterm || "FOB"}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground bg-muted/30 p-2.5 rounded-lg">
                        <div>
                          <span className="block text-[10px] text-muted-foreground/70">Port of Loading</span>
                          <span className="font-medium text-foreground truncate block">
                            {bid.port_of_loading || "Indian Port"}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px] text-muted-foreground/70">Production Lead Time</span>
                          <span className="font-medium text-foreground">
                            {bid.production_days ? `${bid.production_days} days` : "Immediate"}
                          </span>
                        </div>
                        {supplier && (
                          <div className="col-span-2 pt-1 border-t border-border/40 flex items-center justify-between text-[11px]">
                            <span className="text-muted-foreground">Supplier:</span>
                            <span className="font-semibold text-foreground">
                              {supplier.company_name || supplier.contact_name}
                            </span>
                          </div>
                        )}
                      </div>

                      {bid.notes && (
                        <p className="text-xs text-muted-foreground italic line-clamp-1">
                          "{bid.notes}"
                        </p>
                      )}

                      <div className="pt-2 border-t border-border/60 flex items-center justify-between text-xs text-muted-foreground">
                        <span>Submitted: {shortDate(bid.created_at)}</span>
                        <span className="text-emerald-600 font-semibold">● Open for Buyer Award</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

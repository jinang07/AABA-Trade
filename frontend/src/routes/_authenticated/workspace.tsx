import { AppSplashScreen } from "@/components/aaba/AppSplashScreen";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { djangoApi } from "@/lib/api";
import { useProfile } from "@/lib/auth";
import { money, shortDate, daysLeft, getProfileCompleteness, getTrustTier } from "@/lib/aaba";
import { StatusPill, TierBadge } from "@/components/aaba/Brand";
import { Button } from "@/components/ui/button";
import { SubscriptionBanner, SubscriptionModal } from "@/components/aaba/SubscriptionModal";
import { CompleteProfileModal } from "@/components/aaba/CompleteProfileModal";
import { Globe2, Building2, ArrowRight, ShieldAlert, ShieldCheck, Package, Sparkles, Check, Bell, Inbox, FileText, CheckCircle2, Bot } from "lucide-react";
import { cn } from "@/lib/utils";


export const Route = createFileRoute("/_authenticated/workspace")({
  head: () => ({
    meta: [
      { title: "Workspace overview — AABA" },
      { name: "description", content: "Your live RFQs, quotes and trade opportunities at a glance." },
      { property: "og:title", content: "Workspace overview — AABA" },
      { property: "og:description", content: "Live RFQs, quotes and trade opportunities at a glance." },
    ],
  }),
  component: Overview,
});

function Stat({ label, value, to }: { label: string; value: string | number; to?: string }) {
  const content = (
    <div className={cn("surface p-5 transition-all", to && "hover:shadow-lift group cursor-pointer")}>
      <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase flex items-center justify-between">
        <span>{label}</span>
        {to && <ArrowRight className="size-3 text-muted-foreground group-hover:text-primary transition-colors" />}
      </p>
      <p className="mt-2 font-display text-2xl font-bold">{value}</p>
    </div>
  );
  if (to) {
    return <Link to={to} className="block min-w-0">{content}</Link>;
  }
  return content;
}

import { AddProductModal } from "@/components/aaba/AddProductModal";
import { CurrentPlanModal } from "@/components/aaba/CurrentPlanModal";

function Overview() {
  const { data: profile } = useProfile();
  const isSupplier = profile?.role === "supplier";
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [planModalOpen, setPlanModalOpen] = useState(false);

  const completeness = getProfileCompleteness(profile);

  const { data: supplierCatalog = [] } = useQuery({
    enabled: !!profile && isSupplier,
    queryKey: ["supplier_own_catalog", profile?.id],
    queryFn: async () => {
      const { data, error } = await djangoApi
        .from("supplier_catalog")
        .select("id")
        .eq("supplier_id", profile!.id);
      if (error) return [];
      return data ?? [];
    },
  });

  const supplierProductCount = supplierCatalog.length;

  const { data, isLoading: isOverviewLoading } = useQuery({
    enabled: !!profile,
    queryKey: ["overview", profile?.id, profile?.role],
    refetchInterval: 15000,
    queryFn: async () => {
      const isSupplierRole = profile?.role === "supplier";

      // 1. RFQs query
      const rfqsQuery = isSupplierRole
        ? djangoApi.from("rfq_requests").select("*").eq("status", "active").order("created_at", { ascending: false })
        : djangoApi.from("rfq_requests").select("*").eq("buyer_id", profile!.id).order("created_at", { ascending: false });

      // 2. Quotes query
      const quotesQuery = isSupplierRole
        ? djangoApi.from("rfq_quotes").select("*").eq("supplier_id", profile!.id)
        : djangoApi.from("rfq_quotes").select("*").eq("buyer_id", profile!.id);

      // 3. Trade Opportunities
      const oppsQuery = djangoApi.from("arab_opportunities").select("*").order("deadline");

      // 4. Supplier profiles
      const suppliersQuery = djangoApi.from("profiles").select("*").eq("role", "supplier");

      // 5. Products catalog
      const productsQuery = djangoApi.from("supplier_catalog").select("*").order("created_at", { ascending: false });

      // 6. Unread count
      const unreadPromise = djangoApi.notifications.getUnreadCount();

      const [rfqsRes, quotesRes, oppsRes, suppliersRes, productsRes, unreadCount] = await Promise.all([
        rfqsQuery,
        quotesQuery,
        oppsQuery,
        suppliersQuery,
        productsQuery,
        unreadPromise,
      ]);

      const allRfqs = rfqsRes.data ?? [];
      const allQuotes = quotesRes.data ?? [];
      const allOpps = oppsRes.data ?? [];
      const allSuppliers = suppliersRes.data ?? [];
      const allProducts = productsRes.data ?? [];

      return {
        rfqs: allRfqs.slice(0, 5),
        totalRfqCount: allRfqs.length,
        quotes: allQuotes.slice(0, 5),
        totalQuotesCount: allQuotes.length,
        opportunities: allOpps.slice(0, 4),
        totalOppsCount: allOpps.length,
        suppliers: allSuppliers.slice(0, 4),
        products: allProducts.slice(0, 4),
        totalProductsCount: allProducts.length,
        unreadNotificationsCount: unreadCount,
      };
    },
  });

  if (isOverviewLoading && !data) {
    return (
      <div className="space-y-6 min-w-0 animate-pulse">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-8 w-56 bg-muted/60 rounded-xl" />
            <div className="h-4 w-72 bg-muted/40 rounded-lg" />
          </div>
          <div className="h-10 w-32 bg-muted/60 rounded-xl" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-muted/30 border border-border/40" />
          ))}
        </div>
        <div className="h-64 rounded-2xl bg-muted/20 border border-border/40" />
      </div>
    );
  }

  const rfqCount = data?.totalRfqCount ?? 0;
  const userTier = getTrustTier(profile, isSupplier ? undefined : rfqCount);

  return (
    <div className="space-y-8 min-w-0">
      <div className="flex flex-wrap items-end justify-between gap-4 min-w-0">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight break-words">
              {isSupplier ? "Exporter workspace" : "Importer workspace"}
            </h1>
            <TierBadge
              tier={userTier}
              onClick={
                isSupplier && !profile?.is_subscribed
                  ? () => setSubModalOpen(true)
                  : () => setPlanModalOpen(true)
              }
            />
          </div>
          <p className="mt-1 text-xs sm:text-sm text-muted-foreground leading-relaxed break-words">
            {isSupplier
              ? "Review open buyer RFQs, quote competitive pricing, and explore trade opportunities."
              : "Browse export-ready products, post buying requirements, and source from verified manufacturers."}
          </p>
        </div>
        <Button asChild className="shrink-0">
          <Link to={isSupplier ? "/live-rfqs" : "/post-rfq"}>
            {isSupplier ? "Browse live RFQs" : "Post a new RFQ"}
          </Link>
        </Button>
      </div>

      <SubscriptionBanner />

      {/* Buyer Incomplete Profile Banner */}
      {!isSupplier && profile && !completeness.isComplete && (
        <div className="rounded-xl border border-amber-500/40 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="flex size-8 items-center justify-center rounded-lg bg-amber-500 text-slate-950 shrink-0 mt-0.5">
              <ShieldAlert className="size-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                Complete Your Profile ({completeness.percentage}% Complete)
              </p>
              <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                Complete company details, company registration number, contact person, and location to become a Verified Buyer and post RFQs.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            onClick={() => setProfileModalOpen(true)}
            className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs shrink-0 cursor-pointer shadow-xs self-start sm:self-center gap-1.5"
          >
            <ShieldCheck className="size-3.5" />
            Complete Profile
          </Button>
        </div>
      )}

      {/* Buyer Verified vs Gold Shield Status Progress */}
      {!isSupplier && profile && completeness.isComplete && (
        userTier === "gold" ? (
          <div className="rounded-xl border border-amber-500/40 bg-gradient-to-r from-amber-500/15 via-amber-500/5 to-transparent p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-start gap-3">
              <div className="flex size-8 items-center justify-center rounded-lg bg-amber-500 text-slate-950 shrink-0 mt-0.5">
                <ShieldCheck className="size-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <span>Gold Shield Importer Active</span>
                  <TierBadge tier="gold" onClick={() => setPlanModalOpen(true)} />
                </p>
                <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                  You have completed your profile and published 3+ trade requirements ({rfqCount} total). Verified exporters give your RFQs top quotation priority.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPlanModalOpen(true)}
              className="text-xs font-bold border-amber-500/40 text-amber-700 dark:text-amber-400 hover:bg-amber-500/10 cursor-pointer shrink-0"
            >
              Badge Details
            </Button>
          </div>
        ) : (
          <div className="rounded-xl border border-border bg-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-start gap-3">
              <div className="flex size-8 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 shrink-0 mt-0.5">
                <ShieldCheck className="size-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <span>Verified Importer ({rfqCount}/3 Requirements)</span>
                  <TierBadge tier="verified" showLabel onClick={() => setPlanModalOpen(true)} />
                </p>
                <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                  Post {Math.max(0, 3 - rfqCount)} more requirement{3 - rfqCount === 1 ? "" : "s"} to automatically unlock the <strong>Gold Shield</strong> badge — get <strong>3x faster quotes</strong>, <strong>top manufacturer priority</strong>, and <strong>preferential wholesale FOB rates</strong>!
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPlanModalOpen(true)}
                className="text-xs font-semibold cursor-pointer gap-1.5"
              >
                <Sparkles className="size-3.5 text-amber-500" />
                Why Gold Shield?
              </Button>
              <Button asChild size="sm" className="text-xs font-bold bg-primary text-primary-foreground hover:bg-primary/90">
                <Link to="/post-rfq">Post Requirement ({rfqCount}/3) →</Link>
              </Button>
            </div>
          </div>
        )
      )}

      {/* Supplier Incomplete Profile Banner */}
      {isSupplier && profile && !completeness.isComplete && (
        <div className="rounded-xl border border-amber-500/40 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="flex size-8 items-center justify-center rounded-lg bg-amber-500 text-slate-950 shrink-0 mt-0.5">
              <ShieldAlert className="size-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                Complete Exporter Verification ({completeness.percentage}% Complete)
              </p>
              <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                Add contact numbers, business credentials, and export capabilities to unlock buyer quotations.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            onClick={() => setProfileModalOpen(true)}
            className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs shrink-0 cursor-pointer shadow-xs self-start sm:self-center gap-1.5"
          >
            <ShieldCheck className="size-3.5" />
            Complete Profile
          </Button>
        </div>
      )}

      {/* Supplier Compulsory 3 Products Banner (Only shown if supplier has < 3 products) */}
      {isSupplier && profile && supplierProductCount < 3 && (
        <div className="rounded-xl border border-saffron/40 bg-gradient-to-r from-saffron/15 via-saffron/5 to-transparent p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="flex size-8 items-center justify-center rounded-lg bg-saffron text-navy-dark shrink-0 mt-0.5 font-bold text-xs">
              {supplierProductCount}/3
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                Add Catalog Products ({supplierProductCount} of 3 Listed)
              </p>
              <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                List at least 3 products with photos & MOQ to activate your catalog for overseas buyers.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            onClick={() => setProductModalOpen(true)}
            className="bg-saffron hover:bg-saffron/90 text-navy-dark font-bold text-xs shrink-0 cursor-pointer shadow-xs self-start sm:self-center gap-1.5"
          >
            <Package className="size-3.5" />
            Add Product ({3 - supplierProductCount} Remaining)
          </Button>
        </div>
      )}

      {/* Trade Desk Quick-Access Banner */}
      <div className="surface p-4 sm:p-5 rounded-2xl border-2 border-primary/30 bg-gradient-to-r from-primary/[0.07] via-card to-card flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-start gap-3.5 min-w-0 flex-1">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary/15 text-primary shrink-0 mt-0.5">
            <Bot className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm sm:text-base font-bold text-foreground">
                AABA Trade Desk & Lead Negotiation
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded-full shrink-0">
                <ShieldCheck className="size-3" />
                Shield Active
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
              {isSupplier
                ? "Manage buyer counter-offers, adjust delivery timelines, and negotiate orders safely without leaking contact details."
                : "Negotiate pricing and production timelines directly with Indian exporters with automated contact shielding."}
            </p>
          </div>
        </div>
        <Button asChild size="sm" className="w-full sm:w-auto bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold gap-1.5 shrink-0 self-stretch sm:self-center">
          <Link to="/trade-desk" className="justify-center">
            <span>Open Trade Desk</span>
            <ArrowRight className="size-3.5" />
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 min-w-0">
        <Stat
          label={isSupplier ? "Open RFQs in market" : "My open RFQs"}
          value={data?.totalRfqCount ?? 0}
          to={isSupplier ? "/live-rfqs" : "/post-rfq"}
        />
        <Stat
          label={isSupplier ? "Quotes submitted" : "Quotes received"}
          value={data?.totalQuotesCount ?? 0}
          to={isSupplier ? "/live-rfqs?filter=quoted" : "/post-rfq"}
        />
        <Stat
          label={isSupplier ? "Trade Opportunities" : "Available Products"}
          value={isSupplier ? (data?.totalOppsCount ?? 0) : (data?.totalProductsCount ?? 0)}
          to={isSupplier ? "/opportunities" : "/suppliers"}
        />
        <div className="surface p-5 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase flex items-center justify-between">
              <span>Notifications</span>
              <Bell className="size-3.5 text-primary" />
            </p>
            <p className="mt-2 font-display text-2xl font-bold">
              {data?.unreadNotificationsCount ?? 0} unread
            </p>
          </div>
          <Link
            to="/notifications"
            className="text-xs font-semibold text-primary hover:underline mt-2 inline-flex items-center gap-1"
          >
            <span>View alert center</span>
            <ArrowRight className="size-3" />
          </Link>
        </div>
      </div>

      {/* Supplier: My Submitted Quotations Section */}
      {isSupplier && (
        <section className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <h2 className="font-display text-xl font-semibold flex items-center gap-2">
              <Inbox className="size-5 text-primary shrink-0" />
              <span>My Submitted Quotations ({data?.totalQuotesCount ?? 0})</span>
            </h2>
            <Link
              to="/live-rfqs"
              search={{ filter: "quoted" }}
              className="text-xs font-semibold text-primary hover:underline shrink-0"
            >
              View all quoted RFQs →
            </Link>
          </div>

          <div className="mt-4 space-y-3 min-w-0">
            {(data?.quotes ?? []).map((q) => {
              const isWinner = q.status === "accepted";
              return (
                <Link
                  key={q.id}
                  to="/live-rfqs/$rfqId"
                  params={{ rfqId: q.rfq_id }}
                  className={cn(
                    "surface flex flex-wrap items-center justify-between gap-3 p-4 transition-all hover:shadow-lift min-w-0 overflow-hidden border",
                    isWinner
                      ? "border-emerald-500/50 bg-emerald-500/[0.04]"
                      : "hover:border-primary/40"
                  )}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display font-semibold text-foreground break-words">
                        {q.rfq_product_title || "Requirement Quotation"}
                      </p>
                      {isWinner ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 px-2.5 py-0.5 text-[11px] font-bold">
                          <CheckCircle2 className="size-3.5" /> Deal Closed · Awarded
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-saffron/15 text-saffron px-2.5 py-0.5 text-[11px] font-bold">
                          Pending Review
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground break-words">
                      Buyer: <strong className="text-foreground">{q.buyer_company_name || "International Importer"}</strong>
                      {q.buyer_country ? ` · ${q.buyer_country}` : ""}
                      {q.rfq_quantity ? ` · Target Order: ${q.rfq_quantity} ${q.rfq_unit || ""}` : ""}
                    </p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs pt-1">
                      <span className="font-bold text-foreground">
                        Your Quoted Price: {money(q.unit_price, q.currency)} {q.price_incoterm || "FOB"}
                      </span>
                      {q.total_value && (
                        <span className="text-muted-foreground">
                          Total Value: {money(q.total_value, q.currency)}
                        </span>
                      )}
                      {q.production_days && (
                        <span className="text-muted-foreground">
                          Lead Time: {q.production_days} days
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 flex items-center gap-2">
                    <Button size="sm" variant={isWinner ? "default" : "outline"} className={cn("text-xs h-8", isWinner && "bg-emerald-600 hover:bg-emerald-700 text-white")}>
                      {isWinner ? "View Deal & Contact Info →" : "View RFQ & Handshake →"}
                    </Button>
                  </div>
                </Link>
              );
            })}

            {(!data?.quotes || data.quotes.length === 0) && (
              <div className="surface p-6 rounded-xl border border-dashed border-border text-center space-y-2">
                <Inbox className="size-8 text-muted-foreground mx-auto" />
                <p className="text-sm font-semibold text-foreground">No Quotations Submitted Yet</p>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                  Browse open requirements below and quote competitive pricing to start closing overseas orders.
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Buyer: Received Quotations Section */}
      {!isSupplier && (
        <section className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <h2 className="font-display text-xl font-semibold flex items-center gap-2">
              <Inbox className="size-5 text-primary shrink-0" />
              <span>Quotes Received on Requirements ({data?.totalQuotesCount ?? 0})</span>
            </h2>
            <Link
              to="/post-rfq"
              className="text-xs font-semibold text-primary hover:underline shrink-0"
            >
              Compare all quotes →
            </Link>
          </div>

          <div className="mt-4 space-y-3 min-w-0">
            {(data?.quotes ?? []).map((q) => {
              const isWinner = q.status === "accepted";
              const supplier = q.supplier;
              return (
                <Link
                  key={q.id}
                  to="/my-needs/$rfqId"
                  params={{ rfqId: q.rfq_id }}
                  className={cn(
                    "surface flex flex-wrap items-center justify-between gap-3 p-4 transition-all hover:shadow-lift min-w-0 overflow-hidden border",
                    isWinner
                      ? "border-emerald-500/50 bg-emerald-500/[0.04]"
                      : "hover:border-primary/40"
                  )}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display font-semibold text-foreground break-words">
                        {q.rfq_product_title || "Requirement"}
                      </p>
                      <StatusPill status={q.status} />
                    </div>
                    <p className="text-xs text-muted-foreground break-words">
                      Exporter: <strong className="text-foreground">{supplier?.company_name || (q as any).supplier_company_name || "Verified Exporter"}</strong>
                      {(supplier?.city || supplier?.country) ? ` (${supplier.city || ""}, ${supplier.country || ""})` : ""}
                    </p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs pt-1">
                      <span className="font-bold text-foreground">
                        Quoted Price: {money(q.unit_price, q.currency)} {q.price_incoterm || "FOB"}
                      </span>
                      {q.total_value && (
                        <span className="text-muted-foreground">
                          Total: {money(q.total_value, q.currency)}
                        </span>
                      )}
                      {q.production_days && (
                        <span className="text-muted-foreground">
                          Lead Time: {q.production_days} days
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 flex items-center gap-2">
                    <Button size="sm" className="text-xs h-8">
                      Review & Compare Quotes →
                    </Button>
                  </div>
                </Link>
              );
            })}

            {(!data?.quotes || data.quotes.length === 0) && (
              <div className="surface p-6 rounded-xl border border-dashed border-border text-center space-y-2">
                <Inbox className="size-8 text-muted-foreground mx-auto" />
                <p className="text-sm font-semibold text-foreground">No Exporter Quotations Received Yet</p>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                  Indian exporters are reviewing your requirements. Quotations will appear here as soon as they are submitted.
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      <section className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <h2 className="font-display text-xl font-semibold">
            {isSupplier ? "Latest demand" : "My latest requirements"}
          </h2>
          <Link
            to={isSupplier ? "/live-rfqs" : "/my-needs"}
            className="text-xs font-semibold text-primary hover:underline shrink-0"
          >
            View all →
          </Link>
        </div>
        <div className="mt-4 space-y-3 min-w-0">
          {(data?.rfqs ?? []).map((r) => (
            <Link
              key={r.id}
              to={isSupplier ? "/live-rfqs/$rfqId" : "/my-needs/$rfqId"}
              params={{ rfqId: r.id }}
              className="surface flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 transition-shadow hover:shadow-lift min-w-0 overflow-hidden"
            >
              <div className="min-w-0 w-full flex-1">
                <p className="font-display font-semibold text-foreground break-words [overflow-wrap:anywhere]">{r.product_title}</p>
                <p className="text-sm text-muted-foreground break-words">
                  {r.quantity} {r.unit} · {r.incoterm} {r.destination_port ? `${r.destination_port} · ` : ""}
                  Delivery: {r.delivery_timeline || "Within 30 days"}
                </p>
                {(r.status === "fulfilled" || r.status === "fulfillment") && r.closed_deal_info && (
                  <p className="text-xs text-emerald-700 dark:text-emerald-300 font-semibold mt-1">
                    Closed at: {money(r.closed_deal_info.unit_price, r.closed_deal_info.currency)} {r.closed_deal_info.price_incoterm}
                  </p>
                )}
              </div>
              <div className="shrink-0 self-start sm:self-auto">
                <StatusPill status={r.status} />
              </div>
            </Link>
          ))}
          {data?.rfqs.length === 0 && (
            <p className="text-sm text-muted-foreground">Nothing here yet.</p>
          )}
        </div>
      </section>

      {isSupplier ? (
        <section className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <h2 className="font-display text-xl font-semibold flex items-center gap-2">
              <Globe2 className="size-5 text-saffron shrink-0" />
              <span>Trade Opportunities</span>
            </h2>
            <Link to="/opportunities" className="text-xs font-semibold text-primary hover:underline shrink-0">
              Browse all opportunities →
            </Link>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 min-w-0">
            {(data?.opportunities ?? []).map((o) => (
              <Link
                key={o.id}
                to="/opportunities"
                className="surface p-4 transition-shadow hover:shadow-lift flex flex-col justify-between min-w-0 overflow-hidden"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center justify-between text-xs text-saffron uppercase font-semibold gap-1 min-w-0">
                    <span>{o.sector}</span>
                    <span>{o.country}</span>
                  </div>
                  <p className="mt-1 font-display font-semibold text-foreground break-words">{o.title}</p>
                  <p className="mt-2 text-xs text-muted-foreground line-clamp-2 break-words">{o.description}</p>
                </div>
                <div className="mt-3 pt-2 border-t border-border flex flex-wrap items-center justify-between text-xs gap-1 min-w-0">
                  <span className="font-bold text-foreground break-words">{money(o.value_usd, "USD")}</span>
                  <span className="text-muted-foreground">Deadline: {shortDate(o.deadline)}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : (
        <section className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <h2 className="font-display text-xl font-semibold flex items-center gap-2">
              <Package className="size-5 text-primary shrink-0" />
              <span>Featured Products & Exporters</span>
            </h2>
            <Link to="/suppliers" className="text-xs font-semibold text-primary hover:underline shrink-0">
              Explore product catalog →
            </Link>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 min-w-0">
            {(data?.products ?? []).map((p) => {
              const supplier = p.supplier;
              return (
                <Link
                  key={p.id}
                  to="/suppliers/$supplierId"
                  params={{ supplierId: supplier?.id || p.supplier_id }}
                  className="surface p-4 transition-shadow hover:shadow-lift flex flex-col justify-between min-w-0 overflow-hidden group hover:border-primary/50"
                >
                  <div className="min-w-0">
                    {p.images && p.images.length > 0 && (
                      <div className="mb-3 aspect-[16/9] rounded-lg overflow-hidden border border-border bg-muted/30">
                        <img
                          src={p.images[0]}
                          alt={p.product_name}
                          className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2 mb-1.5 min-w-0">
                      <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[11px] font-semibold">
                        {p.category}
                      </span>
                      {supplier?.is_subscribed && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-saffron uppercase">
                          <Sparkles className="size-3 fill-current" /> Priority Exporter
                        </span>
                      )}
                    </div>
                    <p className="font-display font-semibold text-base break-words text-foreground group-hover:text-primary transition-colors">
                      {p.product_name}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground break-words">
                      By <b>{supplier?.company_name || "Verified Manufacturer"}</b> · {supplier?.city}, {supplier?.country}
                    </p>
                    {p.description && (
                      <p className="mt-2 text-xs text-muted-foreground line-clamp-2 break-words">
                        {p.description}
                      </p>
                    )}
                  </div>
                  <div className="mt-3 pt-2 border-t border-border flex flex-wrap items-center justify-between text-xs gap-1 min-w-0">
                    <span className="font-bold text-foreground break-words">
                      {money(p.indicative_price, p.currency)} <span className="font-normal text-muted-foreground">/ {p.unit}</span>
                    </span>
                    <span className="font-semibold text-primary flex items-center gap-1 shrink-0">
                      MOQ: {p.moq ?? "Negotiable"} <ArrowRight className="size-3" />
                    </span>
                  </div>
                </Link>
              );
            })}
            {(!data?.products || data.products.length === 0) && (
              <p className="text-sm text-muted-foreground">No catalog products available yet.</p>
            )}
          </div>
        </section>
      )}

      {/* Complete Profile Modal for Buyer or Supplier */}
      {profile && (
        <CompleteProfileModal
          open={profileModalOpen}
          onOpenChange={setProfileModalOpen}
          profile={profile}
          compulsory={true}
          onSuccess={() => {
            if (isSupplier && supplierProductCount < 3) {
              setProductModalOpen(true);
            }
          }}
        />
      )}

      {/* Add Product Modal for Supplier */}
      {profile && isSupplier && (
        <AddProductModal
          open={productModalOpen}
          onOpenChange={setProductModalOpen}
          supplierId={profile.id}
        />
      )}

      {profile && isSupplier && (
        <SubscriptionModal
          open={subModalOpen}
          onOpenChange={setSubModalOpen}
        />
      )}

      {profile && (
        <CurrentPlanModal
          open={planModalOpen}
          onOpenChange={setPlanModalOpen}
          profile={profile}
          trustTier={userTier}
          buyerRfqCount={rfqCount}
          onUpgradeClick={() => setSubModalOpen(true)}
        />
      )}
    </div>
  );
}

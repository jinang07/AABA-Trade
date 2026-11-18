import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { djangoApi } from "@/lib/api";
import { useProfile } from "@/lib/auth";
import { money, shortDate, daysLeft, maskCompany, timeAgo, isSupplierReadyToQuote } from "@/lib/aaba";
import { StatusPill, TierBadge } from "@/components/aaba/Brand";
import { SubscriptionBanner } from "@/components/aaba/SubscriptionModal";
import { CompleteProfileModal } from "@/components/aaba/CompleteProfileModal";
import { Lock, Send, Zap, Search, X, Sparkles, Filter, SlidersHorizontal, ArrowRight, CheckCircle2, Clock, Handshake, FileText, Inbox, Users, AlertTriangle, Bot } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select as UiSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/live-rfqs/")({
  validateSearch: (search: Record<string, unknown>): { filter?: string } => ({
    filter: (search.filter as string) || undefined,
  }),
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
  const navigate = useNavigate();
  const searchParams = Route.useSearch();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFilter, setSelectedFilter] = useState<string>(searchParams.filter || "all");
  const [dealStatusFilter, setDealStatusFilter] = useState<"all" | "open" | "fulfilled">("all");
  const [showFilterTray, setShowFilterTray] = useState(false);
  const [completeProfileOpen, setCompleteProfileOpen] = useState(false);

  const handleFilterChange = (newFilter: string) => {
    setSelectedFilter(newFilter);
    navigate({
      to: "/live-rfqs",
      search: { filter: newFilter !== "all" ? newFilter : undefined },
      replace: true,
    });
  };

  const isFilterActive = selectedFilter !== "all";

  const { ready: isReadyToQuote, missingFields } = useMemo(
    () => isSupplierReadyToQuote(profile),
    [profile]
  );

  const userIndustries = useMemo(() => {
    return (profile?.industry_categories ?? []).map((c) => c.trim()).filter(Boolean);
  }, [profile?.industry_categories]);

  const { data, isLoading } = useQuery({
    enabled: !!profile,
    queryKey: ["live-rfqs", profile?.id],
    queryFn: async () => {
      const { data: rfqs } = await djangoApi
        .from("rfq_requests")
        .select("*, buyer:profiles!rfq_requests_buyer_id_fkey(company_name, country, city)")
        .eq("status", "active")
        .order("created_at", { ascending: false });
      const { data: mine } = await djangoApi
        .from("rfq_quotes")
        .select("*")
        .eq("supplier_id", profile!.id);

      const { data: unlocks } = await djangoApi
        .from("rfq_unlocks")
        .select("rfq_id")
        .eq("supplier_id", profile!.id);

      const quotesByRfq = new Map<string, any>();
      (mine ?? []).forEach((q: any) => {
        quotesByRfq.set(q.rfq_id, q);
      });

      return {
        rfqs: rfqs ?? [],
        quoted: new Set((mine ?? []).map((q: any) => q.rfq_id)),
        unlocked: new Set((unlocks ?? []).map((u: any) => u.rfq_id)),
        quotesByRfq,
        myQuotesCount: (mine ?? []).length,
      };
    },
  });

  const allRfqs = data?.rfqs ?? [];

  // Determine available industries across all live RFQs
  const availableIndustries = useMemo(() => {
    const set = new Set<string>();
    allRfqs.forEach((r) => {
      if (r.industry_category && r.industry_category.trim()) {
        set.add(r.industry_category.trim());
      }
    });
    return Array.from(set).sort();
  }, [allRfqs]);

  // Check how many match user's profile
  const matchedCount = useMemo(() => {
    if (userIndustries.length === 0) return 0;
    const lowerUserInds = userIndustries.map((i) => i.toLowerCase());
    return allRfqs.filter((r) => {
      const cat = (r.industry_category ?? "").toLowerCase();
      return lowerUserInds.some((u) => cat.includes(u) || u.includes(cat));
    }).length;
  }, [allRfqs, userIndustries]);

  const openCount = useMemo(
    () => allRfqs.filter((r) => r.status === "open").length,
    [allRfqs],
  );
  const fulfilledCount = useMemo(
    () =>
      allRfqs.filter((r) => r.status === "fulfilled" || r.status === "fulfillment").length,
    [allRfqs],
  );

  // Filter logic
  const filteredRfqs = useMemo(() => {
    let list = allRfqs;

    // Filter out any fulfilled RFQs older than 2 days (48 hours)
    const twoDaysMs = 2 * 24 * 60 * 60 * 1000;
    list = list.filter((r) => {
      if ((r.status === "fulfilled" || r.status === "fulfillment") && r.fulfilled_at) {
        if (Date.now() - new Date(r.fulfilled_at).getTime() > twoDaysMs) return false;
      }
      return true;
    });

    // Filter by deal status
    if (dealStatusFilter === "open") {
      list = list.filter((r) => r.status === "open");
    } else if (dealStatusFilter === "fulfilled") {
      list = list.filter((r) => r.status === "fulfilled" || r.status === "fulfillment");
    }

    // Filter by industry category or user quotes
    if (selectedFilter === "quoted") {
      list = list.filter((r) => data?.quoted?.has(r.id));
    } else if (selectedFilter === "matched") {
      if (userIndustries.length > 0) {
        const lowerUserInds = userIndustries.map((i) => i.toLowerCase());
        list = list.filter((r) => {
          const cat = (r.industry_category ?? "").toLowerCase();
          return lowerUserInds.some((u) => cat.includes(u) || u.includes(cat));
        });
      }
    } else if (selectedFilter !== "all") {
      const targetCat = selectedFilter.toLowerCase();
      list = list.filter((r) => (r.industry_category ?? "").toLowerCase() === targetCat);
    }

    // Filter by search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((r) => {
        const title = (r.product_title ?? "").toLowerCase();
        const desc = (r.product_description ?? "").toLowerCase();
        const cat = (r.industry_category ?? "").toLowerCase();
        const timeline = (r.delivery_timeline ?? "").toLowerCase();
        const port = (r.destination_port ?? "").toLowerCase();
        const buyer = (r.buyer?.company_name ?? "").toLowerCase();
        const hs = (r.hs_code ?? "").toLowerCase();
        const incoterm = (r.incoterm ?? "").toLowerCase();

        return (
          title.includes(q) ||
          desc.includes(q) ||
          cat.includes(q) ||
          timeline.includes(q) ||
          port.includes(q) ||
          buyer.includes(q) ||
          hs.includes(q) ||
          incoterm.includes(q)
        );
      });
    }

    // Ensure strict chronological ordering according to date and time added (newest first)
    return [...list].sort((a, b) => {
      const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
      const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
      return timeB - timeA;
    });
  }, [allRfqs, selectedFilter, userIndustries, searchQuery, dealStatusFilter, data?.quoted]);

  // Helper to check if an RFQ matches user's profile
  const isRfqMatched = (r: (typeof allRfqs)[0]) => {
    if (userIndustries.length === 0) return false;
    const cat = (r.industry_category ?? "").toLowerCase();
    return userIndustries.some((u) => {
      const lu = u.toLowerCase();
      return cat.includes(lu) || lu.includes(cat);
    });
  };

  return (
    <div className="space-y-6 min-w-0">
      {/* Page Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 min-w-0">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold break-words">Live RFQs</h1>
          <p className="mt-1 text-sm text-muted-foreground break-words">
            Verified buying requirements from African and Arab importers, ready to quote.
          </p>
        </div>

        <Button asChild variant="outline" size="sm" className="gap-1.5 border-primary/40 text-primary hover:bg-primary/10 h-8 shrink-0">
          <Link to="/trade-desk">
            <Bot className="size-4" />
            <span>Trade Desk & Chat</span>
          </Link>
        </Button>
      </div>

      <SubscriptionBanner />

      {/* Supplier Incomplete Profile Warning Banner */}
      {profile?.role === "supplier" && !isReadyToQuote && (
        <div className="rounded-2xl border-2 border-amber-500/50 bg-gradient-to-br from-amber-500/10 via-card to-card p-4 sm:p-5 shadow-sm space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 shrink-0">
                <AlertTriangle className="size-5" />
              </span>
              <div>
                <p className="font-display font-bold text-sm text-foreground">
                  Complete Your Profile (GST & PAN Required) to Submit Quotes
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Suppliers cannot submit quotations on live requirements until their profile is complete with valid 15-digit GST and 10-digit PAN numbers.
                </p>
              </div>
            </div>
            <Button
              size="sm"
              onClick={() => setCompleteProfileOpen(true)}
              className="bg-amber-600 hover:bg-amber-700 text-white font-bold shrink-0 shadow-xs cursor-pointer"
            >
              Complete Profile Now
            </Button>
          </div>
          {missingFields.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-amber-500/20 text-xs">
              <span className="text-muted-foreground font-medium">Missing:</span>
              {missingFields.map((f) => (
                <span
                  key={f}
                  className="rounded-md bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-200"
                >
                  {f}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Search Bar with Filter Button at the right */}
      <div className="space-y-3 min-w-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-9 h-10 w-full bg-card border-border shadow-2xs text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer p-0.5"
                title="Clear search"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          {/* Industry Dropdown Menu in UI */}
          <div className="hidden sm:block w-52 shrink-0">
            <UiSelect value={selectedFilter} onValueChange={handleFilterChange}>
              <SelectTrigger className="h-10 text-xs bg-card border-border shadow-2xs w-full">
                <SelectValue placeholder="All Industries" />
              </SelectTrigger>
              <SelectContent className="z-[100]">
                <SelectItem value="all">All Industries ({allRfqs.length})</SelectItem>
                {userIndustries.length > 0 && (
                  <SelectItem value="matched">Matching My Profile ({matchedCount})</SelectItem>
                )}
                <SelectItem value="quoted">Quoted by Me ({data?.myQuotesCount || 0})</SelectItem>
                {availableIndustries.map((ind) => (
                  <SelectItem key={ind} value={ind}>
                    {ind}
                  </SelectItem>
                ))}
              </SelectContent>
            </UiSelect>
          </div>

          {/* Filter Button right at the side of search */}
          <Button
            type="button"
            variant={showFilterTray || isFilterActive ? "default" : "outline"}
            onClick={() => setShowFilterTray((prev) => !prev)}
            className={cn(
              "h-10 px-3.5 text-xs font-semibold gap-1.5 shrink-0 cursor-pointer shadow-2xs transition-all",
              isFilterActive && "bg-primary text-primary-foreground font-bold"
            )}
            title="Toggle Industry Filters"
          >
            <SlidersHorizontal className="size-3.5" />
            <span>Filter</span>
            {isFilterActive && (
              <span className="flex size-4 items-center justify-center rounded-full bg-primary-foreground text-primary text-[10px] font-bold">
                1
              </span>
            )}
          </Button>
        </div>

        {/* Collapsible Industry Filter Tray */}
        {(showFilterTray || isFilterActive) && (
          <div className="surface rounded-xl border border-border p-3.5 sm:p-4 space-y-3 animate-in fade-in-50 duration-200 min-w-0 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-foreground flex items-center gap-1.5">
                <Filter className="size-3.5 text-primary" /> Filter by Industry:
              </span>

              {(isFilterActive || searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    handleFilterChange("all");
                    setSearchQuery("");
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                >
                  <X className="size-3" /> Reset Filters
                </button>
              )}
            </div>

            {/* Mobile Industry Dropdown Menu in UI */}
            <div className="sm:hidden w-full pt-0.5">
              <UiSelect value={selectedFilter} onValueChange={handleFilterChange}>
                <SelectTrigger className="h-9 text-xs bg-card border-border shadow-2xs w-full">
                  <SelectValue placeholder="Select Industry..." />
                </SelectTrigger>
                <SelectContent className="z-[100]">
                  <SelectItem value="all">All Industries ({allRfqs.length})</SelectItem>
                  {userIndustries.length > 0 && (
                    <SelectItem value="matched">Matching My Profile ({matchedCount})</SelectItem>
                  )}
                  <SelectItem value="quoted">Quoted by Me ({data?.myQuotesCount || 0})</SelectItem>
                  {availableIndustries.map((ind) => (
                    <SelectItem key={ind} value={ind}>
                      {ind}
                    </SelectItem>
                  ))}
                </SelectContent>
              </UiSelect>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pt-0.5 min-w-0">
              {/* 1. All Requirements Button (First & Default) */}
              <button
                type="button"
                onClick={() => handleFilterChange("all")}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer border shrink-0",
                  selectedFilter === "all"
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-background hover:bg-muted text-foreground border-border/70"
                )}
              >
                <span>All Requirements</span>
                <span
                  className={cn(
                    "ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-bold",
                    selectedFilter === "all"
                      ? "bg-primary-foreground/20 text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  {allRfqs.length}
                </span>
              </button>

              {/* 2. Matched Filter Button (Manual option for supplier) */}
              {userIndustries.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleFilterChange("matched")}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer border shrink-0",
                    selectedFilter === "matched"
                      ? "bg-primary text-primary-foreground border-primary shadow-xs"
                      : "bg-background hover:bg-muted text-foreground border-border/70"
                  )}
                >
                  <Sparkles className={cn("size-3.5", selectedFilter === "matched" ? "text-amber-300 fill-amber-300" : "text-primary")} />
                  <span>Matched to My Industries</span>
                  <span
                    className={cn(
                      "ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-bold",
                      selectedFilter === "matched"
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-primary/10 text-primary"
                    )}
                  >
                    {matchedCount}
                  </span>
                </button>
              )}

              {/* 3. My Submitted Quotes Filter Button */}
              <button
                type="button"
                onClick={() => handleFilterChange("quoted")}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer border shrink-0",
                  selectedFilter === "quoted"
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-background hover:bg-muted text-foreground border-border/70"
                )}
              >
                <FileText className="size-3.5" />
                <span>My Submitted Quotes</span>
                <span
                  className={cn(
                    "ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-bold",
                    selectedFilter === "quoted"
                      ? "bg-primary-foreground/20 text-primary-foreground"
                      : "bg-primary/10 text-primary"
                  )}
                >
                  {data?.myQuotesCount ?? 0}
                </span>
              </button>

              {/* Specific Industry Pills */}
              {availableIndustries.map((ind) => {
                const count = allRfqs.filter(
                  (r) => (r.industry_category ?? "").toLowerCase() === ind.toLowerCase()
                ).length;
                const isSelected = selectedFilter.toLowerCase() === ind.toLowerCase();
                const isUserInd = userIndustries.some((u) => u.toLowerCase() === ind.toLowerCase());

                return (
                  <button
                    key={ind}
                    type="button"
                    onClick={() => handleFilterChange(ind)}
                    className={cn(
                      "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-all cursor-pointer border shrink-0",
                      isSelected
                        ? "bg-primary text-primary-foreground border-primary font-semibold shadow-xs"
                        : "bg-background hover:bg-muted text-muted-foreground hover:text-foreground border-border/70"
                    )}
                  >
                    {isUserInd && <span className="size-1.5 rounded-full bg-emerald-500 shrink-0" />}
                    <span>{ind}</span>
                    <span
                      className={cn(
                        "px-1.5 py-0.2 rounded-full text-[10px]",
                        isSelected
                          ? "bg-primary-foreground/20 text-primary-foreground font-bold"
                          : "bg-muted text-muted-foreground"
                      )}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
        {userIndustries.length > 0 && (
          <div className="surface rounded-xl border border-border p-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground shadow-2xs">
            <span className="font-medium text-foreground">Your Industry Profile:</span>
            {userIndustries.map((ind) => (
              <span
                key={ind}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary/10 border border-primary/20 text-primary font-medium"
              >
                {ind}
              </span>
            ))}
            <Link
              to="/settings"
              className="text-primary hover:underline ml-auto font-medium"
            >
              Edit Industries →
            </Link>
          </div>
        )}

      {/* Deal Status Filter Tabs: All, Open RFQs, Fulfilled & Closed Deals (Last 48h) */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border/60 pb-3">
        <button
          type="button"
          onClick={() => setDealStatusFilter("all")}
          className={cn(
            "px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border flex items-center gap-1.5",
            dealStatusFilter === "all"
              ? "bg-primary text-primary-foreground border-primary shadow-xs"
              : "bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground border-border/70"
          )}
        >
          <span>All Requirements</span>
          <span className={cn("px-1.5 py-0.2 rounded-full text-[10px]", dealStatusFilter === "all" ? "bg-primary-foreground/20 text-primary-foreground font-bold" : "bg-muted text-muted-foreground")}>
            {allRfqs.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setDealStatusFilter("open")}
          className={cn(
            "px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border flex items-center gap-1.5",
            dealStatusFilter === "open"
              ? "bg-primary text-primary-foreground border-primary shadow-xs"
              : "bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground border-border/70"
          )}
        >
          <Send className="size-3" />
          <span>Open for Quotes</span>
          <span className={cn("px-1.5 py-0.2 rounded-full text-[10px]", dealStatusFilter === "open" ? "bg-primary-foreground/20 text-primary-foreground font-bold" : "bg-muted text-muted-foreground")}>
            {openCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setDealStatusFilter("fulfilled")}
          className={cn(
            "px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border flex items-center gap-1.5",
            dealStatusFilter === "fulfilled"
              ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
              : "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
          )}
        >
          <Handshake className="size-3.5" />
          <span>Fulfilled Deals (Last 48h)</span>
          <span className={cn("px-1.5 py-0.2 rounded-full text-[10px]", dealStatusFilter === "fulfilled" ? "bg-white/20 text-white font-bold" : "bg-emerald-500/20 text-emerald-800 dark:text-emerald-200")}>
            {fulfilledCount}
          </span>
        </button>
      </div>

      {isLoading && (
        <div className="grid gap-4 lg:grid-cols-2 min-w-0">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="surface p-5 sm:p-6 rounded-2xl animate-pulse space-y-4">
              <div className="flex justify-between items-center">
                <div className="h-5 bg-muted rounded-md w-1/3" />
                <div className="h-5 bg-muted rounded-full w-20" />
              </div>
              <div className="space-y-2">
                <div className="h-6 bg-muted rounded-md w-3/4" />
                <div className="h-4 bg-muted rounded-md w-full" />
              </div>
              <div className="pt-2 flex justify-between items-center border-t border-border/50">
                <div className="h-4 bg-muted rounded-md w-1/4" />
                <div className="h-4 bg-muted rounded-md w-1/5" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* RFQ Cards Grid */}
      <div className={cn("grid gap-4 lg:grid-cols-2 min-w-0", isLoading && "hidden")}>
        {filteredRfqs.map((r) => {
          const matched = isRfqMatched(r);
          const isFulfilled = r.status === "fulfilled" || r.status === "fulfillment";

          return (
            <Link
              key={r.id}
              to="/live-rfqs/$rfqId"
              params={{ rfqId: r.id }}
              className={cn(
                "surface block p-5 sm:p-6 transition-all hover:shadow-lift min-w-0 overflow-hidden group",
                isFulfilled
                  ? "border-2 border-emerald-500/40 bg-gradient-to-br from-emerald-500/[0.03] via-card to-card hover:border-emerald-500/60"
                  : "hover:border-primary/50"
              )}
            >
              {/* Top Row: Title, Industry Badge & Status */}
              <div className="flex items-start justify-between gap-3 min-w-0">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5 min-w-0">
                    <span className="text-xs font-semibold text-primary">
                      {r.quantity} {r.unit}
                    </span>
                    {r.industry_category && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-secondary text-secondary-foreground text-xs font-semibold shrink-0">
                        {r.industry_category}
                      </span>
                    )}
                    {/* Suppliers quoted count pill */}
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-muted text-foreground text-[11px] font-medium shrink-0 border border-border/50">
                      <Users className="size-3 text-primary shrink-0" />
                      {(r.suppliers_quoted_count ?? r.quotes_count ?? 0) === 0
                        ? "0 suppliers quoted"
                        : (r.suppliers_quoted_count ?? r.quotes_count) === 1
                        ? "1 supplier quoted"
                        : `${r.suppliers_quoted_count ?? r.quotes_count} suppliers quoted`}
                    </span>
                    {isFulfilled ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold shrink-0">
                        <CheckCircle2 className="size-3" /> Deal Closed
                      </span>
                    ) : matched ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold shrink-0">
                        <Sparkles className="size-3 fill-emerald-500/20" /> Matched for You
                      </span>
                    ) : null}
                  </div>
                  <p className="font-display text-lg font-bold text-foreground group-hover:text-primary transition-colors break-words">
                    {r.product_title}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-muted-foreground break-words">
                    <span className="font-medium text-foreground">{maskCompany(r.buyer?.company_name ?? "Buyer")}</span>
                    {r.buyer?.verification_tier && (
                      <TierBadge tier={r.buyer.verification_tier} />
                    )}
                    <span>· Port: {r.destination_port || "FOB Port"}</span>
                  </div>
                </div>
                <div className="shrink-0 flex flex-col items-end gap-1 text-right">
                  {data?.quoted.has(r.id) && !isFulfilled ? (
                    <StatusPill status="quoted" />
                  ) : (
                    <StatusPill status={r.status} />
                  )}
                  {/* Right corner very small font: relative time and date added */}
                  <span className="text-[10px] text-muted-foreground whitespace-nowrap font-medium flex items-center gap-1">
                    <Clock className="size-3 text-muted-foreground shrink-0" />
                    <span>Added {timeAgo(r.created_at)}</span>
                  </span>
                </div>
              </div>

              {/* FULFILLED DEAL HIGHLIGHT BOX - Visible to every supplier before 2-day removal */}
              {isFulfilled && (
                <div className="mt-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5 text-xs">
                      <Handshake className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      Deal Closed at:{" "}
                      <span className="font-extrabold text-sm text-foreground">
                        {money(r.closed_deal_info?.unit_price, r.closed_deal_info?.currency)}{" "}
                        {r.closed_deal_info?.price_incoterm}
                      </span>
                    </span>
                    {r.removal_countdown && (
                      <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-500/15 border border-amber-500/25 px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0">
                        <Clock className="size-3" /> Auto-removes in {r.removal_countdown.formatted}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-muted-foreground flex flex-wrap gap-x-3 gap-y-1">
                    {r.closed_deal_info?.total_value && (
                      <span>
                        Total Value: <b className="text-foreground">{money(r.closed_deal_info.total_value, r.closed_deal_info.currency)}</b>
                      </span>
                    )}
                    {r.closed_deal_info?.port_of_loading && (
                      <span>
                        Loading Port: <b className="text-foreground">{r.closed_deal_info.port_of_loading}</b>
                      </span>
                    )}
                    {r.closed_deal_info?.supplier_company_name && (
                      <span>
                        Awarded Exporter: <b className="text-foreground">{r.closed_deal_info.supplier_company_name}</b>
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* RFQ Specs Grid */}
              <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:text-sm min-w-0">
                <span className="break-words">
                  <span className="text-muted-foreground">Quantity: </span>
                  <span className="font-semibold text-foreground">
                    {r.quantity} {r.unit}
                  </span>
                </span>
                <span className="break-words">
                  <span className="text-muted-foreground">Terms: </span>
                  <span className="font-semibold text-foreground">
                    {r.incoterm} {r.destination_port}
                  </span>
                </span>
                <span className="break-words">
                  <span className="text-muted-foreground">Delivery: </span>
                  <span className="font-semibold text-foreground">
                    {r.delivery_timeline || "Within 30 days"}
                  </span>
                </span>
                <span className="break-words">
                  <span className="text-muted-foreground">Target Budget: </span>
                  <span className="font-semibold text-foreground">{money(r.target_price, r.currency)}</span>
                </span>
                <span className="break-words">
                  <span className="text-muted-foreground">Competition: </span>
                  <span className="font-semibold text-foreground">
                    {(r.suppliers_quoted_count ?? r.quotes_count ?? 0) === 0
                      ? "0 quotes (Be first)"
                      : (r.suppliers_quoted_count ?? r.quotes_count) === 1
                      ? "1 supplier quoted"
                      : `${r.suppliers_quoted_count ?? r.quotes_count} suppliers quoted`}
                  </span>
                </span>
                <span className="break-words">
                  <span className="text-muted-foreground">
                    {isFulfilled ? "Status:" : "Closes:"}{" "}
                  </span>
                  <span className="font-semibold text-foreground">
                    {isFulfilled
                      ? "Deal Finalized"
                      : `${shortDate(r.decision_deadline)} (${daysLeft(r.decision_deadline)}d)`}
                  </span>
                </span>
              </div>

              {/* SUPPLIER SUBMITTED QUOTE HIGHLIGHT ON CARD */}
              {data?.quotesByRfq?.has(r.id) && (() => {
                const myQuote = data.quotesByRfq.get(r.id);
                const isAccepted = myQuote.status === "accepted";
                return (
                  <div className={cn(
                    "mt-3.5 rounded-xl border p-3 text-xs flex flex-wrap items-center justify-between gap-2 min-w-0",
                    isAccepted
                      ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200"
                      : "border-primary/30 bg-primary/5 text-foreground"
                  )}>
                    <div className="flex items-center gap-2 min-w-0">
                      <CheckCircle2 className={cn("size-4 shrink-0", isAccepted ? "text-emerald-600" : "text-primary")} />
                      <span className="break-words">
                        <b>Your Quote:</b> {money(myQuote.unit_price, myQuote.currency)} {myQuote.price_incoterm || "FOB"}
                        {myQuote.total_value ? ` (Total: ${money(myQuote.total_value, myQuote.currency)})` : ""}
                        {myQuote.production_days ? ` · ${myQuote.production_days}d timeline` : ""}
                      </span>
                    </div>
                    <span className={cn(
                      "text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0",
                      isAccepted
                        ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
                        : "bg-saffron/20 text-saffron border border-saffron/30"
                    )}>
                      {isAccepted ? "Deal Awarded ✓" : "Quoted · Pending Review"}
                    </span>
                  </div>
                );
              })()}

              {/* Footer Row */}
              <div className="mt-4 flex flex-wrap items-center justify-between border-t border-border/50 pt-3 text-xs gap-2 min-w-0">
                <span className="text-muted-foreground">
                  {isFulfilled ? "Deal finalized · 2-day market grace period" : "Requirement verified & active"}
                </span>
                {isFulfilled ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300 shrink-0 group-hover:translate-x-0.5 transition-transform">
                    <CheckCircle2 className="size-3.5 text-emerald-500" /> View Closed Deal Details →
                  </span>
                ) : data?.quoted.has(r.id) ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-primary shrink-0 group-hover:translate-x-0.5 transition-transform">
                    <FileText className="size-3.5" /> View Your Submitted Quote →
                  </span>
                ) : ((profile?.is_subscribed && profile?.subscription_plan && !["free", "single"].includes(profile.subscription_plan)) || profile?.role === "admin") || data?.unlocked?.has(r.id) ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-primary shrink-0 group-hover:translate-x-0.5 transition-transform">
                    <Send className="size-3" /> Ready to Quote →
                  </span>
                ) : ((profile as any)?.single_lead_credits && (profile as any).single_lead_credits > 0) ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                    <Zap className="size-3" /> Unlock with Pass →
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400 shrink-0">
                    <Lock className="size-3" /> Unlock lead or subscribe to quote
                  </span>
                )}
              </div>
            </Link>
          );
        })}
      </div>

      {/* Empty State */}
      {!isLoading && filteredRfqs.length === 0 && (
        <div className="surface p-8 sm:p-12 text-center space-y-4 rounded-xl border border-dashed min-w-0">
          <div className="mx-auto size-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
            <Filter className="size-6" />
          </div>
          <div className="space-y-1">
            <h3 className="font-display text-lg font-bold">No RFQ requirements found</h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              {searchQuery
                ? `No buying requirements match "${searchQuery}". Try searching for another keyword or reset filters.`
                : selectedFilter === "matched"
                ? `No live RFQs currently match your profile industries (${userIndustries.join(", ") || "None set"}). You can explore all open RFQs across the network.`
                : `No live RFQs currently found for the "${selectedFilter}" industry.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {selectedFilter !== "all" && (
              <Button
                variant="default"
                size="sm"
                onClick={() => {
                  setSelectedFilter("all");
                  setSearchQuery("");
                }}
                className="cursor-pointer"
              >
                View All Open RFQs ({allRfqs.length})
              </Button>
            )}
            {searchQuery && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSearchQuery("")}
                className="cursor-pointer"
              >
                Clear Search
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              asChild
              className="cursor-pointer"
            >
              <Link to="/settings">Update Industry Profile</Link>
            </Button>
          </div>
        </div>
      )}

      {/* Profile Completion Modal for Suppliers */}
      {profile && (
        <CompleteProfileModal
          profile={profile}
          open={completeProfileOpen}
          onOpenChange={setCompleteProfileOpen}
          compulsory
        />
      )}
    </div>
  );
}

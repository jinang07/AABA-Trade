import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { djangoApi } from "@/lib/api";
import { money, shortDate } from "@/lib/aaba";
import { useProfile } from "@/lib/auth";
import { SubscriptionModal } from "@/components/aaba/SubscriptionModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select as UiSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Crown,
  Lock,
  Sparkles,
  Globe2,
  Building2,
  Calendar,
  Check,
  ArrowRight,
  Eye,
  Users,
  ExternalLink,
  FileText,
  ShieldCheck,
  Search,
  X,
  Filter,
  SlidersHorizontal,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/opportunities/")({
  head: () => ({
    meta: [
      { title: "Trade Opportunities — AABA" },
      {
        name: "description",
        content: "Live government procurement and bulk buying trade opportunities across the GCC and Africa.",
      },
      { property: "og:title", content: "Trade Opportunities — AABA" },
      {
        property: "og:description",
        content: "Live government procurement and bulk buying trade opportunities across the GCC and Africa.",
      },
    ],
  }),
  component: OpportunitiesIndex,
});

function resolveMediaUrl(url: string | null | undefined): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (!/^(https?:\/\/|\/)/i.test(trimmed)) {
    return "";
  }
  if (trimmed.includes(":8000/media/")) {
    return "/media/" + trimmed.split(":8000/media/")[1];
  }
  return trimmed;
}

function OpportunitiesIndex() {
  const router = useRouter();
  const { data: profile } = useProfile();
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSector, setSelectedSector] = useState("all");
  const [selectedCountry, setSelectedCountry] = useState("all");
  const [showFilterTray, setShowFilterTray] = useState(false);

  const isSubscribed = Boolean(profile?.is_subscribed);
  const isSupplier = profile?.role === "supplier";
  const isGated = isSupplier && !isSubscribed;

  const { data = [], isLoading } = useQuery({
    queryKey: ["opportunities"],
    queryFn: async () => {
      const { data, error } = await djangoApi
        .from("arab_opportunities")
        .select("*")
        .order("deadline");
      if (error) throw error;
      return data;
    },
  });

  // Extract unique sectors and countries
  const sectors = useMemo(() => {
    const set = new Set<string>();
    data.forEach((o) => {
      if (o.sector) set.add(o.sector.trim());
    });
    return Array.from(set).sort();
  }, [data]);

  const countries = useMemo(() => {
    const set = new Set<string>();
    data.forEach((o) => {
      if (o.country) set.add(o.country.trim());
    });
    return Array.from(set).sort();
  }, [data]);

  // Filtered opportunities
  const filteredData = useMemo(() => {
    return data.filter((o) => {
      // Sector filter
      if (selectedSector !== "all" && o.sector !== selectedSector) {
        return false;
      }
      // Country filter
      if (selectedCountry !== "all" && o.country !== selectedCountry) {
        return false;
      }
      // Search query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const title = (o.title ?? "").toLowerCase();
        const sector = (o.sector ?? "").toLowerCase();
        const country = (o.country ?? "").toLowerCase();
        const buyer = (o.buyer_entity ?? "").toLowerCase();
        const desc = (o.description ?? "").toLowerCase();
        const reqs = (o.requirements ?? "").toLowerCase();

        return (
          title.includes(q) ||
          sector.includes(q) ||
          country.includes(q) ||
          buyer.includes(q) ||
          desc.includes(q) ||
          reqs.includes(q)
        );
      }
      return true;
    });
  }, [data, selectedSector, selectedCountry, searchQuery]);

  return (
    <div className="max-w-5xl space-y-6 min-w-0">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 min-w-0">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl sm:text-3xl font-bold break-words">
              Trade Opportunities
            </h1>
            {isGated && (
              <span className="rounded-full bg-saffron/20 border border-saffron/40 px-2.5 py-0.5 text-xs font-bold text-saffron uppercase tracking-wider shrink-0">
                Preview Mode
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-muted-foreground break-words">
            Live procurement contracts, infrastructure projects and bulk buying programmes across the GCC and Africa.
          </p>
        </div>
      </div>

      {/* Free Preview Notification Banner for non-subscribed suppliers */}
      {isGated && (
        <div className="rounded-xl border border-saffron/30 bg-gradient-to-r from-saffron/10 via-amber-500/10 to-transparent p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="flex size-8 items-center justify-center rounded-lg bg-saffron text-navy-dark shrink-0 mt-0.5">
              <Eye className="size-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                Free Preview: 1 Live Trade Opportunity Unlocked
              </p>
              <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                You can review the first opportunity specifications for free. Upgrade to AABA Pro to
                reveal official buyer organizations, specification documents, and direct application links
                across all trade opportunities.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            onClick={() => setSubModalOpen(true)}
            className="bg-saffron text-navy-dark hover:bg-saffron/90 font-bold text-xs shrink-0 cursor-pointer shadow-xs self-start sm:self-center"
          >
            <Crown className="size-3.5 mr-1.5 fill-current" />
            Unlock All Opportunities
          </Button>
        </div>
      )}

      {/* Search Bar with Filter Button at the right */}
      <div className="space-y-3 min-w-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
            <Input
              type="text"
              placeholder="Search trade opportunities by title, sector, country, buyer, or project..."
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

          {/* Sector Dropdown Menu in UI */}
          <div className="hidden sm:block w-48 shrink-0">
            <UiSelect value={selectedSector} onValueChange={setSelectedSector}>
              <SelectTrigger className="h-10 text-xs bg-card border-border shadow-2xs w-full">
                <SelectValue placeholder="All Sectors" />
              </SelectTrigger>
              <SelectContent className="z-[100]">
                <SelectItem value="all">All Sectors ({data.length})</SelectItem>
                {sectors.map((sec) => (
                  <SelectItem key={sec} value={sec}>
                    {sec}
                  </SelectItem>
                ))}
              </SelectContent>
            </UiSelect>
          </div>

          {/* Filter Button right at the side of search */}
          <Button
            type="button"
            variant={showFilterTray || selectedSector !== "all" || selectedCountry !== "all" ? "default" : "outline"}
            onClick={() => setShowFilterTray((prev) => !prev)}
            className={cn(
              "h-10 px-3.5 text-xs font-semibold gap-1.5 shrink-0 cursor-pointer shadow-2xs transition-all",
              (selectedSector !== "all" || selectedCountry !== "all") && "bg-primary text-primary-foreground font-bold"
            )}
            title="Toggle Sector & Region Filters"
          >
            <SlidersHorizontal className="size-3.5" />
            <span>Filter</span>
            {(selectedSector !== "all" || selectedCountry !== "all") && (
              <span className="flex size-4 items-center justify-center rounded-full bg-primary-foreground text-primary text-[10px] font-bold">
                {(selectedSector !== "all" ? 1 : 0) + (selectedCountry !== "all" ? 1 : 0)}
              </span>
            )}
          </Button>
        </div>

        {/* Collapsible Filters Tray */}
        {(showFilterTray || selectedSector !== "all" || selectedCountry !== "all") && (
          <div className="surface rounded-xl border border-border p-3.5 sm:p-4 space-y-3.5 animate-in fade-in-50 duration-200 min-w-0 shadow-2xs">
            {/* Mobile Sector Dropdown in UI */}
            <div className="sm:hidden w-full">
              <UiSelect value={selectedSector} onValueChange={setSelectedSector}>
                <SelectTrigger className="h-9 text-xs bg-card border-border shadow-2xs w-full">
                  <SelectValue placeholder="Select Sector..." />
                </SelectTrigger>
                <SelectContent className="z-[100]">
                  <SelectItem value="all">All Sectors ({data.length})</SelectItem>
                  {sectors.map((sec) => (
                    <SelectItem key={sec} value={sec}>
                      {sec}
                    </SelectItem>
                  ))}
                </SelectContent>
              </UiSelect>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-foreground flex items-center gap-1.5">
                <Filter className="size-3.5 text-primary" /> Filter by Sector:
              </span>

              {(selectedSector !== "all" || selectedCountry !== "all" || searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSector("all");
                    setSelectedCountry("all");
                    setSearchQuery("");
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                >
                  <X className="size-3" /> Reset Filters
                </button>
              )}
            </div>

            {/* Sector Pills */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pt-0.5 min-w-0">
              <button
                type="button"
                onClick={() => setSelectedSector("all")}
                className={cn(
                  "px-3 py-1 rounded-full font-medium transition-all cursor-pointer border text-xs shrink-0",
                  selectedSector === "all"
                    ? "bg-primary text-primary-foreground border-primary font-semibold shadow-xs"
                    : "bg-background hover:bg-muted text-muted-foreground border-border/70"
                )}
              >
                All Sectors
              </button>
              {sectors.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSelectedSector(s)}
                  className={cn(
                    "px-3 py-1 rounded-full font-medium transition-all cursor-pointer border text-xs shrink-0",
                    selectedSector === s
                      ? "bg-primary text-primary-foreground border-primary font-semibold shadow-xs"
                      : "bg-background hover:bg-muted text-muted-foreground border-border/70"
                  )}
                >
                  {s}
                </button>
              ))}
            </div>

            {/* Country Pills */}
            {countries.length > 1 && (
              <div className="space-y-1.5 pt-2 border-t border-border/50 min-w-0">
                <span className="font-semibold text-foreground text-xs flex items-center gap-1">
                  <Globe2 className="size-3 text-primary" /> Region / Country:
                </span>
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedCountry("all")}
                    className={cn(
                      "px-2.5 py-1 rounded-md font-medium transition-all cursor-pointer text-xs shrink-0 border",
                      selectedCountry === "all"
                        ? "bg-primary text-primary-foreground border-primary font-semibold"
                        : "bg-background hover:bg-muted text-muted-foreground border-border/70"
                    )}
                  >
                    All Countries
                  </button>
                  {countries.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setSelectedCountry(c)}
                      className={cn(
                        "px-2.5 py-1 rounded-md font-medium transition-all cursor-pointer text-xs shrink-0 border",
                        selectedCountry === c
                          ? "bg-primary text-primary-foreground border-primary font-semibold"
                          : "bg-background hover:bg-muted text-muted-foreground border-border/70"
                      )}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {isLoading && (
        <div className="grid gap-4 md:grid-cols-2 min-w-0">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="surface p-5 sm:p-6 rounded-2xl animate-pulse space-y-4">
              <div className="flex justify-between items-center">
                <div className="h-5 bg-muted rounded w-1/4" />
                <div className="h-5 bg-muted rounded-full w-16" />
              </div>
              <div className="h-6 bg-muted rounded w-3/4" />
              <div className="h-4 bg-muted rounded w-full" />
              <div className="pt-2 flex justify-between border-t border-border/50">
                <div className="h-4 bg-muted rounded w-1/3" />
                <div className="h-4 bg-muted rounded w-1/4" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Opportunities Grid */}
      <div className={cn("grid gap-4 md:grid-cols-2 min-w-0", isLoading && "hidden")}>
        {filteredData.map((o, index) => {
          const isSampleUnlocked = index === 0;
          const isLocked = isGated && !isSampleUnlocked;

          return (
            <div
              key={o.id}
              role="button"
              tabIndex={0}
              onClick={() =>
                router.navigate({
                  to: "/opportunities/$opportunityId",
                  params: { opportunityId: o.id },
                })
              }
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  router.navigate({
                    to: "/opportunities/$opportunityId",
                    params: { opportunityId: o.id },
                  });
                }
              }}
              className={cn(
                "surface p-5 sm:p-6 flex flex-col justify-between transition-all relative overflow-hidden group cursor-pointer hover:shadow-lift min-w-0",
                isLocked
                  ? "border-dashed border-border/80 bg-card/60"
                  : "hover:border-primary/50 hover:bg-card/90",
              )}
            >
              <div className="min-w-0">
                {/* Sector & Status Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                  <span className="text-xs font-semibold uppercase tracking-wide text-saffron shrink-0">
                    {o.sector} · {o.country}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {o.pdf_name && resolveMediaUrl(o.pdf_url) && !isGated && (
                      <a
                        href={resolveMediaUrl(o.pdf_url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        title="View attached PDF document"
                        className="inline-flex items-center gap-1 rounded-md bg-primary/10 hover:bg-primary/20 border border-primary/30 px-2 py-0.5 text-[10px] font-semibold text-primary shrink-0 transition-colors cursor-pointer"
                      >
                        <FileText className="size-3" /> View PDF ↗
                      </a>
                    )}
                    {o.pdf_name && isGated && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSubModalOpen(true);
                        }}
                        title="Tender PDF reserved for Pro members"
                        className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400 shrink-0 transition-colors cursor-pointer"
                      >
                        <Lock className="size-2.5 text-saffron" /> PDF (Pro)
                      </button>
                    )}
                    {isGated ? (
                      isSampleUnlocked ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                          <Check className="size-3" /> Free Preview
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-saffron/15 border border-saffron/30 px-2 py-0.5 text-[11px] font-bold text-saffron shrink-0">
                          <Lock className="size-3" /> Pro
                        </span>
                      )
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-teal/15 border border-teal/30 px-2.5 py-0.5 text-[11px] font-bold text-teal shrink-0">
                        {o.status || "Active"}
                      </span>
                    )}
                  </div>
                </div>

                {/* Title */}
                <h2 className="mt-2.5 font-display text-lg font-bold text-foreground leading-snug group-hover:text-primary transition-colors break-words">
                  {o.title}
                </h2>

                {/* Buyer Entity */}
                <div className="mt-2 min-w-0">
                  {!isLocked ? (
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground min-w-0">
                      <Building2 className="size-3.5 text-primary shrink-0" />
                      <span className="font-semibold text-foreground break-words truncate" title={o.buyer_entity ?? undefined}>{o.buyer_entity}</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground min-w-0">
                      <Lock className="size-3 text-saffron shrink-0" />
                      <span className="truncate">
                        Buyer Entity:{" "}
                        <strong className="text-foreground/80 font-medium">
                          [Locked — Pro Members Only]
                        </strong>
                      </span>
                    </div>
                  )}
                </div>

                {/* Description snippet */}
                <p className="mt-3 text-xs sm:text-sm text-muted-foreground leading-relaxed line-clamp-2 break-words">
                  {!isLocked
                    ? (o.description ?? "No description provided.")
                    : `${(o.description ?? "Government and private enterprise procurement opportunity.").slice(0, 50)}… [Scope & documents reserved for Pro members]`}
                </p>
              </div>

              {/* Footer details: Value, Deadline, and Action Link */}
              <div className="mt-5 pt-3 border-t border-border/60 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="text-muted-foreground">Budget: </span>
                    <strong className="font-display text-sm font-bold text-foreground break-words">
                      {money(o.value_usd, "USD")}
                    </strong>
                  </div>
                  <div className="shrink-0">
                    <span className="text-muted-foreground">Deadline: </span>
                    <strong className="font-semibold text-foreground">
                      {shortDate(o.deadline)}
                    </strong>
                  </div>
                </div>

                {!isLocked ? (
                  <div className="mt-3 flex items-center justify-between text-xs font-semibold text-primary pt-1">
                    <span>{isGated ? "View free preview brief" : "View complete brief & documents"}</span>
                    <ArrowRight className="size-3.5 group-hover:translate-x-0.5 transition-transform shrink-0" />
                  </div>
                ) : (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
                    <span className="inline-flex items-center gap-1 font-semibold text-primary">
                      <span>Preview tender brief</span>
                      <ArrowRight className="size-3.5 group-hover:translate-x-0.5 transition-transform shrink-0" />
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSubModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 font-bold text-saffron hover:underline cursor-pointer"
                    >
                      <Crown className="size-3 fill-current" /> Unlock Pro
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Empty State */}
      {!isLoading && filteredData.length === 0 && (
        <div className="surface p-8 sm:p-12 text-center space-y-4 rounded-xl border border-dashed min-w-0">
          <div className="mx-auto size-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
            <Search className="size-6" />
          </div>
          <div className="space-y-1">
            <h3 className="font-display text-lg font-bold">No trade opportunities found</h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              {searchQuery
                ? `No opportunities match "${searchQuery}". Try adjusting your keywords or clearing active filters.`
                : "No opportunities match the selected sector or country filters."}
            </p>
          </div>
          <div className="flex justify-center gap-3 pt-2">
            <Button
              variant="default"
              size="sm"
              onClick={() => {
                setSelectedSector("all");
                setSelectedCountry("all");
                setSearchQuery("");
              }}
              className="cursor-pointer"
            >
              Reset All Filters ({data.length} total)
            </Button>
          </div>
        </div>
      )}

      {/* Upgrade Paywall Card at the bottom for free suppliers */}
      {isGated && (
        <div className="surface overflow-hidden border-2 border-saffron/40 bg-gradient-to-br from-card via-card to-saffron/5 p-6 sm:p-8 mt-8 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2.5 max-w-xl">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-saffron/20 border border-saffron/40 px-3 py-1 text-xs font-bold text-saffron uppercase tracking-wider">
                <Crown className="size-3.5 fill-current" />
                AABA Pro Exporter Pipeline
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold leading-tight">
                Unlock Active GCC & African Trade Opportunities
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Gain direct access to high-value government procurement contracts, infrastructure
                mega-projects, and corporate buying programmes across Saudi Arabia, UAE, Qatar, Egypt, and
                Kenya. Unblur official buyer contacts and bidding dossiers.
              </p>
              <div className="flex items-center gap-2 text-xs text-muted-foreground pt-1">
                <Users className="size-3.5 text-saffron" />
                <span>
                  <b>₹500 Cr+ in active trade opportunities</b> published for verified exporters this quarter.
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2 shrink-0 lg:min-w-[240px]">
              <Button
                size="lg"
                className="w-full bg-saffron text-navy-dark hover:bg-saffron/90 font-bold shadow-md cursor-pointer h-12 text-sm"
                onClick={() => setSubModalOpen(true)}
              >
                <Sparkles className="size-4 mr-2" />
                Upgrade to Pro — ₹9,999/yr
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Subscription modal */}
      <SubscriptionModal open={subModalOpen} onOpenChange={setSubModalOpen} defaultPlan="annual" />
    </div>
  );
}

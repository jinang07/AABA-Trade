import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { djangoApi } from "@/lib/api";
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
  BookOpen,
  Check,
  ArrowRight,
  ShieldCheck,
  Users,
  Eye,
  FileText,
  ExternalLink,
  Search,
  X,
  Filter,
  Globe2,
  SlidersHorizontal,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/knowledge/")({
  head: () => ({
    meta: [
      { title: "Export Docs & Compliance — AABA" },
      { name: "description", content: "Export paperwork, customs duties, and trade compliance for GCC and African markets." },
      { property: "og:title", content: "Export Docs & Compliance — AABA" },
      {
        property: "og:description",
        content: "Trade compliance guides for GCC and African markets.",
      },
    ],
  }),
  component: KnowledgeIndex,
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

function KnowledgeIndex() {
  const { data: profile } = useProfile();
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedRegion, setSelectedRegion] = useState("all");
  const [showFilterTray, setShowFilterTray] = useState(false);

  const isSubscribed = Boolean(profile?.is_subscribed);
  const isSupplier = profile?.role === "supplier";
  const isGated = isSupplier && !isSubscribed;

  const { data = [], isLoading } = useQuery({
    queryKey: ["knowledge"],
    queryFn: async () => {
      const { data, error } = await djangoApi
        .from("knowledge_articles")
        .select("*")
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });

  // Extract unique categories and regions
  const categories = useMemo(() => {
    const set = new Set<string>();
    data.forEach((a) => {
      if (a.category) set.add(a.category.trim());
    });
    return Array.from(set).sort();
  }, [data]);

  const regions = useMemo(() => {
    const set = new Set<string>();
    data.forEach((a) => {
      if (a.region) set.add(a.region.trim());
    });
    return Array.from(set).sort();
  }, [data]);

  // Filtered articles
  const filteredData = useMemo(() => {
    return data.filter((a) => {
      // Category filter
      if (selectedCategory !== "all" && a.category !== selectedCategory) {
        return false;
      }
      // Region filter
      if (selectedRegion !== "all" && a.region !== selectedRegion) {
        return false;
      }
      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const title = (a.title ?? "").toLowerCase();
        const category = (a.category ?? "").toLowerCase();
        const region = (a.region ?? "").toLowerCase();
        const summary = (a.summary ?? "").toLowerCase();
        const body = (a.body ?? "").toLowerCase();
        const takeaways = (a.key_takeaways ?? "").toLowerCase();

        return (
          title.includes(q) ||
          category.includes(q) ||
          region.includes(q) ||
          summary.includes(q) ||
          body.includes(q) ||
          takeaways.includes(q)
        );
      }
      return true;
    });
  }, [data, selectedCategory, selectedRegion, searchQuery]);

  return (
    <div className="max-w-4xl space-y-6 min-w-0">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 min-w-0">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl sm:text-3xl font-bold break-words">Export Docs & Compliance</h1>
            {isGated && (
              <span className="rounded-full bg-saffron/20 border border-saffron/40 px-2.5 py-0.5 text-xs font-bold text-saffron uppercase tracking-wider shrink-0">
                Preview Mode
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-muted-foreground break-words">
            Rules, import duties, customs procedures and paperwork for your cross-border trade lanes.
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
                Free Preview: 1 Complete Guide Unlocked
              </p>
              <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                You can read the first compliance guide for free. Upgrade to AABA Pro to unlock all
                trade regulations, certificates of origin & customs paperwork.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            onClick={() => setSubModalOpen(true)}
            className="bg-saffron text-navy-dark hover:bg-saffron/90 font-bold text-xs shrink-0 cursor-pointer shadow-xs self-start sm:self-center"
          >
            <Crown className="size-3.5 mr-1.5 fill-current" />
            Unlock All Guides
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
              placeholder="Search guides by keyword, Saber, CEPA, PVOC, e-BRC, customs, country..."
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

          {/* Topic Dropdown Menu in UI */}
          <div className="hidden sm:block w-48 shrink-0">
            <UiSelect value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger className="h-10 text-xs bg-card border-border shadow-2xs w-full">
                <SelectValue placeholder="All Topics" />
              </SelectTrigger>
              <SelectContent className="z-[100]">
                <SelectItem value="all">All Topics ({data.length})</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </UiSelect>
          </div>

          {/* Filter Button right at the side of search */}
          <Button
            type="button"
            variant={showFilterTray || selectedCategory !== "all" || selectedRegion !== "all" ? "default" : "outline"}
            onClick={() => setShowFilterTray((prev) => !prev)}
            className={cn(
              "h-10 px-3.5 text-xs font-semibold gap-1.5 shrink-0 cursor-pointer shadow-2xs transition-all",
              (selectedCategory !== "all" || selectedRegion !== "all") && "bg-primary text-primary-foreground font-bold"
            )}
            title="Toggle Topic & Region Filters"
          >
            <SlidersHorizontal className="size-3.5" />
            <span>Filter</span>
            {(selectedCategory !== "all" || selectedRegion !== "all") && (
              <span className="flex size-4 items-center justify-center rounded-full bg-primary-foreground text-primary text-[10px] font-bold">
                {(selectedCategory !== "all" ? 1 : 0) + (selectedRegion !== "all" ? 1 : 0)}
              </span>
            )}
          </Button>
        </div>

        {/* Collapsible Filters Tray */}
        {(showFilterTray || selectedCategory !== "all" || selectedRegion !== "all") && (
          <div className="surface rounded-xl border border-border p-3.5 sm:p-4 space-y-3.5 animate-in fade-in-50 duration-200 min-w-0 shadow-2xs">
            {/* Mobile Topic Dropdown in UI */}
            <div className="sm:hidden w-full">
              <UiSelect value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger className="h-9 text-xs bg-card border-border shadow-2xs w-full">
                  <SelectValue placeholder="Select Topic..." />
                </SelectTrigger>
                <SelectContent className="z-[100]">
                  <SelectItem value="all">All Topics ({data.length})</SelectItem>
                  {categories.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </UiSelect>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-foreground flex items-center gap-1.5">
                <Filter className="size-3.5 text-primary" /> Filter by Topic:
              </span>

              {(selectedCategory !== "all" || selectedRegion !== "all" || searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory("all");
                    setSelectedRegion("all");
                    setSearchQuery("");
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                >
                  <X className="size-3" /> Reset Filters
                </button>
              )}
            </div>

            {/* Topic Pills */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pt-0.5 min-w-0">
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                className={cn(
                  "px-3 py-1 rounded-full font-medium transition-all cursor-pointer border text-xs shrink-0",
                  selectedCategory === "all"
                    ? "bg-primary text-primary-foreground border-primary font-semibold shadow-xs"
                    : "bg-background hover:bg-muted text-muted-foreground border-border/70"
                )}
              >
                All Topics
              </button>
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setSelectedCategory(c)}
                  className={cn(
                    "px-3 py-1 rounded-full font-medium transition-all cursor-pointer border text-xs shrink-0",
                    selectedCategory === c
                      ? "bg-primary text-primary-foreground border-primary font-semibold shadow-xs"
                      : "bg-background hover:bg-muted text-muted-foreground border-border/70"
                  )}
                >
                  {c}
                </button>
              ))}
            </div>

            {/* Region Pills */}
            {regions.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-border/50 min-w-0">
                <span className="font-semibold text-foreground text-xs flex items-center gap-1">
                  <Globe2 className="size-3 text-primary" /> Region:
                </span>
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedRegion("all")}
                    className={cn(
                      "px-2.5 py-1 rounded-md font-medium transition-all cursor-pointer text-xs shrink-0 border",
                      selectedRegion === "all"
                        ? "bg-primary text-primary-foreground border-primary font-semibold"
                        : "bg-background hover:bg-muted text-muted-foreground border-border/70"
                    )}
                  >
                    All Regions
                  </button>
                  {regions.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setSelectedRegion(r)}
                      className={cn(
                        "px-2.5 py-1 rounded-md font-medium transition-all cursor-pointer text-xs shrink-0 border",
                        selectedRegion === r
                          ? "bg-primary text-primary-foreground border-primary font-semibold"
                          : "bg-background hover:bg-muted text-muted-foreground border-border/70"
                      )}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {isLoading && (
        <div className="space-y-4 min-w-0">
          {[1, 2, 3].map((i) => (
            <div key={i} className="surface p-5 sm:p-6 rounded-2xl animate-pulse space-y-3">
              <div className="h-4 bg-muted rounded w-1/4" />
              <div className="h-6 bg-muted rounded w-2/3" />
              <div className="h-4 bg-muted rounded w-full" />
            </div>
          ))}
        </div>
      )}

      {/* Articles List */}
      <div className={cn("space-y-4 min-w-0", isLoading && "hidden")}>
        {filteredData.map((a, index) => {
          const isSampleUnlocked = index === 0;
          const isLocked = isGated && !isSampleUnlocked;

          return (
            <article
              key={a.id}
              className={cn(
                "surface p-5 sm:p-6 transition-all group relative overflow-hidden min-w-0",
                isLocked ? "border-dashed border-border/80 bg-card/60" : "hover:border-primary/50 hover:bg-card/90",
              )}
            >
              {/* Category & Tag Row */}
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="text-xs font-semibold uppercase tracking-wide text-teal shrink-0">
                    {a.category}
                    {a.region ? ` · ${a.region}` : ""}
                  </span>
                  {a.pdf_name && resolveMediaUrl(a.pdf_url) && !isLocked && (
                    <a
                      href={resolveMediaUrl(a.pdf_url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      title="View attached PDF document"
                      className="inline-flex items-center gap-1 rounded-md bg-primary/10 hover:bg-primary/20 border border-primary/30 px-2 py-0.5 text-[10px] font-semibold text-primary shrink-0 transition-colors cursor-pointer"
                    >
                      <FileText className="size-3" /> View PDF ↗
                    </a>
                  )}
                  {a.pdf_name && isLocked && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSubModalOpen(true);
                      }}
                      title="Compliance Handbook reserved for Pro members"
                      className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400 shrink-0 transition-colors cursor-pointer"
                    >
                      <Lock className="size-2.5 text-saffron" /> PDF (Pro)
                    </button>
                  )}
                </div>

                {isGated && (
                  <div className="shrink-0">
                    {isSampleUnlocked ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                        <Check className="size-3" /> Free Preview
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-saffron/15 border border-saffron/30 px-2 py-0.5 text-[11px] font-bold text-saffron">
                        <Lock className="size-3" /> Pro Exclusive
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Title & Summary */}
              <h2 className="mt-2.5 font-display text-lg sm:text-xl font-bold text-foreground leading-snug group-hover:text-primary transition-colors break-words">
                <Link to="/knowledge/$articleId" params={{ articleId: a.id }} className="break-words">
                  {a.title}
                </Link>
              </h2>
              <p className="mt-2 text-xs sm:text-sm text-muted-foreground leading-relaxed break-words">
                {a.summary}
              </p>

              {/* Action / Read Button */}
              <div className="mt-4 pt-3 border-t border-border/60 flex flex-wrap items-center justify-between gap-2 min-w-0">
                {!isLocked ? (
                  <Link
                    to="/knowledge/$articleId"
                    params={{ articleId: a.id }}
                    className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-primary hover:text-primary/80 transition-colors break-words"
                  >
                    <span>Read complete guide & download documents</span>
                    <ArrowRight className="size-3.5 group-hover:translate-x-0.5 transition-transform shrink-0" />
                  </Link>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setSubModalOpen(true)}
                    className="border-saffron/40 text-saffron hover:bg-saffron/10 font-bold text-xs h-8 cursor-pointer"
                  >
                    <Crown className="size-3 mr-1.5 fill-current" />
                    Unlock Full Guide
                  </Button>
                )}
              </div>
            </article>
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
            <h3 className="font-display text-lg font-bold">No compliance guides found</h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              {searchQuery
                ? `No guides match "${searchQuery}". Try adjusting your search query or clearing active filters.`
                : "No guides match the selected topic or region filters."}
            </p>
          </div>
          <div className="flex justify-center gap-3 pt-2">
            <Button
              variant="default"
              size="sm"
              onClick={() => {
                setSelectedCategory("all");
                setSelectedRegion("all");
                setSearchQuery("");
              }}
              className="cursor-pointer"
            >
              Reset All Filters ({data.length} total)
            </Button>
          </div>
        </div>
      )}

      {/* Subscription modal */}
      <SubscriptionModal open={subModalOpen} onOpenChange={setSubModalOpen} defaultPlan="annual" />
    </div>
  );
}

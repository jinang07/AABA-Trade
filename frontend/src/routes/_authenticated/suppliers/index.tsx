import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { djangoApi } from "@/lib/api";
import { useProfile } from "@/lib/auth";
import { TierBadge } from "@/components/aaba/Brand";
import { money, getTrustTier } from "@/lib/aaba";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sparkles,
  ShieldCheck,
  Search,
  X,
  Filter,
  Package,
  Building2,
  ArrowRight,
  ImageIcon,
  MapPin,
  Tag,
  CheckCircle2,
  ExternalLink,
  Send,
  Info,
  SlidersHorizontal,
  Phone,
  MessageCircle,
  Check,
  Mail,
  User,
  FileText,
  ZoomIn,
  Star,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ImageZoomModal } from "@/components/aaba/ImageZoomModal";
import { RateSupplierModal } from "@/components/aaba/RateSupplierModal";
import {
  Select as UiSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";



export const Route = createFileRoute("/_authenticated/suppliers/")({
  head: () => ({
    meta: [
      { title: "Product Catalog — AABA" },
      {
        name: "description",
        content: "Explore export-ready products directly from verified Indian manufacturers and exporters.",
      },
      { property: "og:title", content: "Product Catalog — AABA" },
      {
        property: "og:description",
        content: "Explore export-ready products directly from verified Indian manufacturers and exporters.",
      },
    ],
  }),
  component: ProductCatalogDirectory,
});

function sanitizeImageUrl(url: string | null | undefined): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (/^(https?:\/\/|\/|data:image\/|blob:)/i.test(trimmed)) {
    return trimmed;
  }
  return "";
}

function getSafeTelHref(phone: string | null | undefined): string {
  if (!phone) return "#";
  const sanitized = phone.replace(/[^0-9+]/g, "");
  return sanitized ? `tel:${sanitized}` : "#";
}

interface CatalogProduct {
  id: string;
  supplier_id: string;
  product_name: string;
  category: string | null;
  hs_code: string | null;
  description: string | null;
  indicative_price: number | null;
  currency: string | null;
  unit: string | null;
  moq: number | null;
  images: string[] | null;
  likes_count?: number;
  is_liked?: boolean;
  created_at: string;
  supplier?: {
    id: string;
    company_name: string;
    contact_name?: string | null;
    city?: string | null;
    country?: string | null;
    verification_tier?: string | null;
    is_subscribed?: boolean | null;
    industry_categories?: string[] | null;
    certifications?: string[] | null;
    about?: string | null;
    email?: string | null;
    phone?: string | null;
    whatsapp?: string | null;
    rating_average?: number | null;
    rating_count?: number | null;
  } | null;
}

function ProductCatalogDirectory() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: profile } = useProfile();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [showFilterTray, setShowFilterTray] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<CatalogProduct | null>(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  // Rate exporter modal state
  const [rateModalOpen, setRateModalOpen] = useState(false);
  const [rateSupplierTarget, setRateSupplierTarget] = useState<{
    supplierId: string;
    supplierName: string;
  } | null>(null);

  const handleOpenRateModal = (supplier: any) => {
    if (!supplier?.id) {
      toast.error("Supplier profile not available");
      return;
    }
    setRateSupplierTarget({
      supplierId: supplier.id,
      supplierName: supplier.company_name || "Exporter",
    });
    setRateModalOpen(true);
  };

  // Zoomable image modal state
  const [zoomModalOpen, setZoomModalOpen] = useState(false);
  const [zoomImages, setZoomImages] = useState<string[]>([]);
  const [zoomInitialIndex, setZoomInitialIndex] = useState(0);
  const [zoomTitle, setZoomTitle] = useState("");

  const handleOpenZoom = (images: string[], initialIdx = 0, title = "") => {
    if (!images || images.length === 0) return;
    setZoomImages(images);
    setZoomInitialIndex(initialIdx);
    setZoomTitle(title);
    setZoomModalOpen(true);
  };



  const { data: catalogData = [], isLoading: isLoadingCatalog } = useQuery<CatalogProduct[]>({
    queryKey: ["all-supplier-catalog"],
    queryFn: async () => {
      const { data, error } = await djangoApi
        .from("supplier_catalog")
        .select("*, supplier:profiles!supplier_catalog_supplier_id_fkey(*)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data as CatalogProduct[]) ?? [];
    },
  });





  const userIndustries = useMemo(() => {
    return (profile?.industry_categories ?? []).map((c) => c.trim()).filter(Boolean);
  }, [profile?.industry_categories]);

  // Extract unique categories across all products
  const categories = useMemo(() => {
    const set = new Set<string>();
    catalogData.forEach((p) => {
      if (p.category && p.category.trim()) {
        set.add(p.category.trim());
      }
    });
    return Array.from(set).sort();
  }, [catalogData]);

  // Count products matching user's primary/custom industry
  const matchedCount = useMemo(() => {
    if (userIndustries.length === 0) return 0;
    const lowerUserInds = userIndustries.map((i) => i.toLowerCase());
    return catalogData.filter((p) => {
      const cat = (p.category ?? "").toLowerCase();
      const supCats = (p.supplier?.industry_categories ?? []).map((c) => c.toLowerCase());
      return lowerUserInds.some(
        (u) => cat.includes(u) || u.includes(cat) || supCats.some((sc) => sc.includes(u) || u.includes(sc))
      );
    }).length;
  }, [catalogData, userIndustries]);

  // Filter products by category and search query
  const filteredProducts = useMemo(() => {
    let list = catalogData;

    // Filter by Category
    if (selectedCategory === "matched") {
      if (userIndustries.length > 0) {
        const lowerUserInds = userIndustries.map((i) => i.toLowerCase());
        list = list.filter((p) => {
          const cat = (p.category ?? "").toLowerCase();
          const supCats = (p.supplier?.industry_categories ?? []).map((c) => c.toLowerCase());
          return lowerUserInds.some(
            (u) => cat.includes(u) || u.includes(cat) || supCats.some((sc) => sc.includes(u) || u.includes(sc))
          );
        });
      }
    } else if (selectedCategory !== "all") {
      const targetCat = selectedCategory.toLowerCase();
      list = list.filter((p) => (p.category ?? "").toLowerCase() === targetCat);
    }

    // Filter by Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((p) => {
        const prodName = (p.product_name ?? "").toLowerCase();
        const cat = (p.category ?? "").toLowerCase();
        const compName = (p.supplier?.company_name ?? "").toLowerCase();
        const city = (p.supplier?.city ?? "").toLowerCase();
        const country = (p.supplier?.country ?? "").toLowerCase();
        const hs = (p.hs_code ?? "").toLowerCase();
        const desc = (p.description ?? "").toLowerCase();
        const supCats = (p.supplier?.industry_categories ?? []).map((c) => c.toLowerCase());

        return (
          prodName.includes(q) ||
          cat.includes(q) ||
          compName.includes(q) ||
          city.includes(q) ||
          country.includes(q) ||
          hs.includes(q) ||
          desc.includes(q) ||
          supCats.some((sc) => sc.includes(q))
        );
      });
    }

    // Sort: Subscribed Pro suppliers first
    return [...list].sort((a, b) => {
      const subA = Boolean(a.supplier?.is_subscribed);
      const subB = Boolean(b.supplier?.is_subscribed);
      if (subA !== subB) return subA ? -1 : 1;
      return 0;
    });
  }, [catalogData, selectedCategory, searchQuery, userIndustries]);

  const openProductDetails = (product: CatalogProduct) => {
    setSelectedProduct(product);
    setActiveImageIndex(0);
    if (profile?.role === "buyer" && product.id) {
      djangoApi.products.trackView(product.id).catch(() => {});
    }
  };

  const isFilterActive = selectedCategory !== "all";

  return (
    <div className="w-full max-w-7xl mx-auto space-y-6 min-w-0">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0 border-b border-border/50 pb-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Product Catalog
            </h1>
            <span className="inline-flex items-center rounded-full bg-primary/10 text-primary border border-primary/20 px-2.5 py-0.5 text-xs font-bold whitespace-nowrap shrink-0">
              {filteredProducts.length} {filteredProducts.length === 1 ? "Product" : "Products"}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Browse export-ready products from verified manufacturers.
          </p>
        </div>
      </div>

      {/* Top Search Bar with Filter Button at the side */}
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

          {/* Category Dropdown Menu in UI */}
          <div className="hidden sm:block w-48 shrink-0">
            <UiSelect value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger className="h-10 text-xs bg-card border-border shadow-2xs w-full">
                <SelectValue placeholder="All Categories" />
              </SelectTrigger>
              <SelectContent className="z-[100]">
                <SelectItem value="all">All Categories ({catalogData.length})</SelectItem>
                {userIndustries.length > 0 && (
                  <SelectItem value="matched">Matching My Industry ({matchedCount})</SelectItem>
                )}
                {categories.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </UiSelect>
          </div>

          {/* Small Filter Button right at the side of search */}
          <Button
            type="button"
            variant={showFilterTray || isFilterActive ? "default" : "outline"}
            onClick={() => setShowFilterTray((prev) => !prev)}
            className={cn(
              "h-10 px-3.5 text-xs font-semibold gap-1.5 shrink-0 cursor-pointer shadow-2xs transition-all",
              isFilterActive && "bg-primary text-primary-foreground font-bold"
            )}
            title="Toggle Categories Filter"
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

        {/* Filter Tray (Category Selection & Active Reset) */}
        {(showFilterTray || isFilterActive) && (
          <div className="surface rounded-xl border border-border p-3.5 sm:p-4 space-y-3 animate-in fade-in-50 duration-200 min-w-0 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-foreground flex items-center gap-1.5">
                <Filter className="size-3.5 text-primary" /> Filter by Category:
              </span>

              {(isFilterActive || searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory("all");
                    setSearchQuery("");
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                >
                  <X className="size-3" /> Reset Filters
                </button>
              )}
            </div>

            {/* Mobile Category Dropdown Menu in UI */}
            <div className="sm:hidden w-full pt-0.5">
              <UiSelect value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger className="h-9 text-xs bg-card border-border shadow-2xs w-full">
                  <SelectValue placeholder="Select Category..." />
                </SelectTrigger>
                <SelectContent className="z-[100]">
                  <SelectItem value="all">All Categories ({catalogData.length})</SelectItem>
                  {userIndustries.length > 0 && (
                    <SelectItem value="matched">Matching My Industry ({matchedCount})</SelectItem>
                  )}
                  {categories.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </UiSelect>
            </div>

            {/* Category Pills */}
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
                All Categories ({catalogData.length})
              </button>

              {userIndustries.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedCategory("matched")}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-medium transition-all cursor-pointer border text-xs shrink-0",
                    selectedCategory === "matched"
                      ? "bg-primary text-primary-foreground border-primary font-semibold shadow-xs"
                      : "bg-background hover:bg-muted text-muted-foreground border-border/70"
                  )}
                >
                  <Sparkles className="size-3 text-amber-500" />
                  <span>Matched for You ({matchedCount})</span>
                </button>
              )}
              {categories.map((cat) => {
                const count = catalogData.filter(
                  (p) => (p.category ?? "").toLowerCase() === cat.toLowerCase()
                ).length;
                const isSelected = selectedCategory.toLowerCase() === cat.toLowerCase();

                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={cn(
                      "inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-medium transition-all cursor-pointer border text-xs shrink-0",
                      isSelected
                        ? "bg-primary text-primary-foreground border-primary font-semibold shadow-xs"
                        : "bg-background hover:bg-muted text-muted-foreground border-border/70"
                    )}
                  >
                    <span>{cat}</span>
                    {count > 0 && (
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
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {isLoadingCatalog && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 min-w-0">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="surface p-5 sm:p-6 rounded-2xl animate-pulse space-y-4">
              <div className="aspect-video w-full bg-muted rounded-xl" />
              <div className="space-y-2">
                <div className="h-5 bg-muted rounded w-2/3" />
                <div className="h-4 bg-muted rounded w-1/2" />
              </div>
              <div className="pt-2 flex justify-between border-t border-border/50">
                <div className="h-4 bg-muted rounded w-1/4" />
                <div className="h-4 bg-muted rounded w-1/4" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* PRODUCTS CATALOG GRID - STRICTLY 2 PRODUCTS IN ONE LINE (grid-cols-1 md:grid-cols-2) */}
      {!isLoadingCatalog && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 min-w-0">
          {filteredProducts.map((p) => {
            const supplier = p.supplier;
            const hasImages = p.images && p.images.length > 0;

            return (
              <article
                key={p.id}
                onClick={() => openProductDetails(p)}
                className={cn(
                  "surface p-5 sm:p-6 flex flex-col justify-between transition-all hover:shadow-lift min-w-0 overflow-hidden group hover:border-primary/50 cursor-pointer rounded-2xl border",
                  supplier?.is_subscribed &&
                    "border-2 border-saffron/40 ring-1 ring-saffron/15 bg-gradient-to-b from-saffron/[0.02] to-card"
                )}
              >
                <div className="min-w-0">
                  {/* Product Image Preview */}
                  {hasImages ? (
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenZoom(p.images!, 0, p.product_name);
                      }}
                      className="mb-4 aspect-[16/10] rounded-xl overflow-hidden border border-border bg-muted/20 relative group/img cursor-zoom-in"
                      title="Click to zoom image"
                    >
                      <img
                        src={sanitizeImageUrl(p.images![0])}
                        alt={p.product_name}
                        className="h-full w-full object-cover group-hover/img:scale-105 transition-transform duration-300"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-black/30 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-white text-xs font-semibold backdrop-blur-[2px]">
                        <ZoomIn className="size-4" />
                        <span>Click to Zoom</span>
                      </div>
                      {p.images!.length > 1 && (
                        <span className="absolute bottom-2.5 right-2.5 bg-black/75 text-white text-[10px] font-semibold px-2 py-0.5 rounded-md backdrop-blur-xs border border-white/10 z-10">
                          +{p.images!.length - 1} photos
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="mb-4 aspect-[16/10] rounded-xl border border-dashed border-border bg-muted/20 flex flex-col items-center justify-center text-muted-foreground gap-1.5">
                      <ImageIcon className="size-6 text-muted-foreground/60" />
                      <span className="text-xs font-medium">Export Verified Product</span>
                    </div>
                  )}

                  {/* Header Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0 mb-2">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-[11px] font-semibold whitespace-nowrap shrink-0">
                      {p.category || "General"}
                    </span>
                    {supplier?.is_subscribed && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-saffron/20 border border-saffron/40 px-2 py-0.5 text-[10px] font-bold text-saffron uppercase tracking-wider whitespace-nowrap shrink-0">
                        <Sparkles className="size-3 fill-current" /> Priority Exporter
                      </span>
                    )}
                  </div>

                  {/* Product Title */}
                  <h2 className="font-display text-base sm:text-lg font-bold text-foreground leading-snug group-hover:text-primary transition-colors break-words line-clamp-2">
                    {p.product_name}
                  </h2>

                  {/* Manufacturer & Location Snippet */}
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 text-xs text-muted-foreground min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0 truncate">
                      <Building2 className="size-3.5 text-primary shrink-0" />
                      <span className="font-semibold text-foreground truncate max-w-[170px]" title={supplier?.company_name}>
                        {supplier?.company_name || "Verified Manufacturer"}
                      </span>
                      <TierBadge tier={getTrustTier(supplier)} showLabel />
                    </div>
                    <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400 shrink-0">
                      <Star className="size-3 fill-amber-500 text-amber-500" />
                      <span>{supplier?.rating_average ? Number(supplier.rating_average).toFixed(1) : "5.0"}</span>
                      <span className="text-muted-foreground font-normal">({supplier?.rating_count || 0})</span>
                    </div>
                  </div>

                  {supplier?.city && (
                    <p className="mt-1 text-[11px] text-muted-foreground flex items-center gap-1 truncate">
                      <MapPin className="size-3 shrink-0 text-muted-foreground/70" />
                      <span>{supplier.city}, {supplier.country || "India"}</span>
                    </p>
                  )}

                  {/* Description Snippet */}
                  {p.description && (
                    <p className="mt-2.5 text-xs text-muted-foreground leading-relaxed line-clamp-2 break-words">
                      {p.description}
                    </p>
                  )}
                </div>

                {/* Footer Details: Price, MOQ & Action Button */}
                <div className="mt-4 pt-3.5 border-t border-border/60 min-w-0 space-y-3">
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="min-w-0">
                      <span className="text-[11px] text-muted-foreground block">Indicative Price</span>
                      <p className="font-display text-sm sm:text-base font-bold text-foreground break-words">
                        {money(p.indicative_price, p.currency)} <span className="text-[11px] font-normal text-muted-foreground">/ {p.unit || "unit"}</span>
                      </p>
                    </div>
                    <div className="min-w-0 text-right sm:text-left">
                      <span className="text-[11px] text-muted-foreground block">Min Order (MOQ)</span>
                      <p className="font-bold text-foreground break-words text-xs sm:text-sm">
                        {p.moq ? `${p.moq.toLocaleString()} ${p.unit || "Units"}` : "Negotiable"}
                      </p>
                    </div>
                  </div>

                  {p.hs_code && (
                    <div className="text-[11px] text-muted-foreground flex items-center gap-1 truncate">
                      <Tag className="size-3 text-primary shrink-0" />
                      <span>HS Code: <b>{p.hs_code}</b></span>
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-1">
                    {supplier?.phone ? (
                      <a
                        href={getSafeTelHref(supplier.phone)}
                        onClick={(e) => {
                          e.stopPropagation();
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground border border-primary/20 px-3 py-2.5 text-xs font-bold transition-all shadow-2xs cursor-pointer active:scale-98"
                      >
                        <Phone className="size-3.5" />
                        <span>Contact Supplier</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (supplier?.whatsapp) {
                            window.open(
                              `https://wa.me/${supplier.whatsapp.replace(/[^0-9]/g, "")}`,
                              "_blank",
                            );
                          } else {
                            toast.info(
                              `Supplier contact: ${supplier?.email || "Support team is connecting you."}`,
                            );
                          }
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground border border-primary/20 px-3 py-2.5 text-xs font-bold transition-all shadow-2xs cursor-pointer active:scale-98"
                      >
                        <Phone className="size-3.5" />
                        <span>Contact Supplier</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openProductDetails(p);
                      }}
                      className="inline-flex items-center justify-center gap-1 rounded-lg bg-secondary hover:bg-muted text-foreground px-3 py-2.5 text-xs font-semibold transition-all shadow-2xs cursor-pointer shrink-0"
                    >
                      <span>Details</span>
                      <ArrowRight className="size-3" />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenRateModal(supplier);
                      }}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-400 px-2.5 py-2.5 text-xs font-semibold transition-all shadow-2xs cursor-pointer shrink-0"
                      title="Rate this exporter and award Trust Stars"
                    >
                      <Star className="size-3.5 fill-amber-500 text-amber-500" />
                      <span className="hidden sm:inline">Rate</span>
                    </button>
                  </div>

                </div>
              </article>

            );
          })}
        </div>
      )}

      {/* Empty State */}
      {!isLoadingCatalog && filteredProducts.length === 0 && (
        <div className="surface p-8 sm:p-12 text-center space-y-4 rounded-2xl border border-dashed min-w-0">
          <div className="mx-auto size-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
            <Package className="size-6" />
          </div>
          <div className="space-y-1">
            <h3 className="font-display text-lg font-bold">No products found</h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              {searchQuery
                ? `No products match "${searchQuery}". Try searching another keyword or reset filters.`
                : "No products currently found in the selected category."}
            </p>
          </div>
          <div className="flex justify-center gap-3 pt-2">
            <Button
              variant="default"
              size="sm"
              onClick={() => {
                setSelectedCategory("all");
                setSearchQuery("");
                setShowFilterTray(false);
              }}
              className="cursor-pointer"
            >
              Reset All Filters ({catalogData.length} total products)
            </Button>
          </div>
        </div>
      )}

      {/* COMPLETE PRODUCT & SUPPLIER DETAILS DIALOG */}
      <Dialog open={Boolean(selectedProduct)} onOpenChange={(open) => !open && setSelectedProduct(null)}>
        {selectedProduct && (
          <DialogContent className="max-w-3xl sm:max-w-4xl max-h-[92vh] sm:max-h-[90vh] overflow-y-auto p-0 gap-0 border-border bg-card w-[calc(100vw-1.25rem)] sm:w-full mx-auto">
            {/* Modal Header */}
            <div className="p-4 sm:p-6 border-b border-border/70 bg-muted/20">
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
                  {selectedProduct.category || "General"}
                </span>
                {selectedProduct.hs_code && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-muted text-foreground border border-border">
                    <Tag className="size-3 text-primary" /> HS Code: {selectedProduct.hs_code}
                  </span>
                )}
                {selectedProduct.supplier?.is_subscribed && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-saffron/20 border border-saffron/40 px-2 py-0.5 text-[11px] font-bold text-saffron uppercase tracking-wider">
                    <Sparkles className="size-3 fill-current" /> Priority Exporter
                  </span>
                )}
              </div>
              <DialogTitle className="font-display text-xl sm:text-2xl font-bold text-foreground leading-snug">
                {selectedProduct.product_name}
              </DialogTitle>
            </div>

            <div className="p-4 sm:p-6 space-y-5">
              {/* Product Visuals & Specs Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 min-w-0">
                {/* Left: Product Images Gallery */}
                <div className="space-y-3 min-w-0">
                  {selectedProduct.images && selectedProduct.images.length > 0 ? (
                    <div className="space-y-2">
                      <div
                        onClick={() =>
                          handleOpenZoom(
                            selectedProduct.images!,
                            activeImageIndex,
                            selectedProduct.product_name
                          )
                        }
                        className="aspect-[4/3] rounded-xl overflow-hidden border border-border bg-muted/30 relative cursor-zoom-in group/zoom"
                        title="Click to view zoomable image"
                      >
                        <img
                          src={selectedProduct.images[activeImageIndex] || selectedProduct.images[0]}
                          alt={selectedProduct.product_name}
                          className="h-full w-full object-cover group-hover/zoom:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute bottom-2.5 right-2.5 bg-black/70 hover:bg-black/90 text-white text-xs font-medium px-2.5 py-1 rounded-lg backdrop-blur-xs border border-white/15 flex items-center gap-1.5 transition-all shadow-sm">
                          <ZoomIn className="size-3.5" />
                          <span>Click to Zoom</span>
                        </div>
                      </div>
                      {selectedProduct.images.length > 1 && (
                        <div className="flex items-center gap-2 overflow-x-auto pb-1">
                          {selectedProduct.images.map((img, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => setActiveImageIndex(idx)}
                              className={cn(
                                "size-16 rounded-lg overflow-hidden border-2 shrink-0 transition-all cursor-pointer bg-muted/20",
                                activeImageIndex === idx
                                  ? "border-primary ring-2 ring-primary/20"
                                  : "border-border hover:border-foreground/40 opacity-70 hover:opacity-100"
                              )}
                            >
                              <img src={img} alt={`Thumb ${idx + 1}`} className="h-full w-full object-cover" />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="aspect-[4/3] rounded-xl border border-dashed border-border bg-muted/20 flex flex-col items-center justify-center text-muted-foreground gap-2">
                      <ImageIcon className="size-8 text-muted-foreground/50" />
                      <span className="text-xs font-medium">Export Verified Product Specification</span>
                    </div>
                  )}

                  {/* Commercial Specifications Box */}
                  <div className="p-4 rounded-xl bg-background border border-border/80 space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Commercial Specifications
                    </h4>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <span className="text-xs text-muted-foreground block">Indicative Price</span>
                        <p className="font-display font-bold text-base text-foreground">
                          {money(selectedProduct.indicative_price, selectedProduct.currency)}{" "}
                          <span className="text-xs font-normal text-muted-foreground">/ {selectedProduct.unit || "unit"}</span>
                        </p>
                      </div>
                      <div>
                        <span className="text-xs text-muted-foreground block">Minimum Order (MOQ)</span>
                        <p className="font-bold text-foreground">
                          {selectedProduct.moq
                            ? `${selectedProduct.moq.toLocaleString()} ${selectedProduct.unit || "Units"}`
                            : "Negotiable / On Request"}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right: Product Description & Export Readiness */}
                <div className="space-y-4 min-w-0 flex flex-col justify-between">
                  <div className="space-y-3">
                    <h3 className="font-display text-base font-bold text-foreground flex items-center gap-1.5">
                      <Info className="size-4 text-primary" /> Complete Product Details
                    </h3>
                    <div className="p-4 rounded-xl bg-muted/20 border border-border/60 text-sm leading-relaxed text-foreground/90 whitespace-pre-line break-words">
                      {selectedProduct.description || "No specific detailed description provided for this catalog item."}
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                      <div className="p-2.5 rounded-lg border border-border bg-background">
                        <span className="text-muted-foreground block text-[11px]">Country of Origin</span>
                        <span className="font-semibold text-foreground">India 🇮🇳</span>
                      </div>
                      <div className="p-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/5">
                        <span className="text-muted-foreground block text-[11px]">Export Grade</span>
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                          <ShieldCheck className="size-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          AABA Verified Standard
                        </span>
                      </div>
                    </div>
                  </div>




                  {/* Direct Contact Supplier CTA */}
                  {selectedProduct.supplier?.phone || selectedProduct.supplier?.whatsapp ? (
                    <div className="space-y-2">
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        {selectedProduct.supplier.phone && (
                          <Button
                            asChild
                            variant="secondary"
                            className="flex-1 h-10 font-bold gap-2 text-xs shadow-2xs cursor-pointer"
                          >
                            <a href={`tel:${selectedProduct.supplier.phone.replace(/[^0-9+]/g, "")}`}>
                              <Phone className="size-3.5" />
                              <span>Call {selectedProduct.supplier.phone}</span>
                            </a>
                          </Button>
                        )}
                        {selectedProduct.supplier.whatsapp && (
                          <Button
                            asChild
                            variant="outline"
                            className="flex-1 h-10 font-bold gap-2 text-xs border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 cursor-pointer"
                          >
                            <a
                              href={`https://wa.me/${selectedProduct.supplier.whatsapp.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
                                `Hello ${selectedProduct.supplier.company_name}, I am inquiring about your export product "${selectedProduct.product_name}" on AABA.`
                              )}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <MessageCircle className="size-3.5" />
                              <span>WhatsApp Supplier</span>
                            </a>
                          </Button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div>
                      <Button
                        variant="secondary"
                        className="w-full h-10 font-bold gap-2 text-xs shadow-2xs cursor-pointer"
                        onClick={() => {
                          toast.info("Supplier contact: " + (selectedProduct.supplier?.email || "Support team is connecting you."));
                        }}
                      >
                        <Phone className="size-3.5" />
                        <span>Contact Supplier Directly</span>
                      </Button>
                    </div>
                  )}

                </div>
              </div>

              {/* SUPPLIER & EXPORTER DETAILS SECTION (INSIDE PRODUCT VIEW) */}
              <div className="pt-2 border-t border-border/70">
                <div className="p-4 sm:p-6 rounded-2xl border-2 border-primary/20 bg-gradient-to-br from-primary/[0.03] via-card to-card space-y-4 min-w-0">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 min-w-0">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-1">
                        <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" /> Verified Supplier & Manufacturer
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-lg sm:text-xl font-bold text-foreground break-words">
                          {selectedProduct.supplier?.company_name || "Verified Indian Manufacturer"}
                        </h3>
                        <TierBadge tier={getTrustTier(selectedProduct.supplier)} showLabel />
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs sm:text-sm text-muted-foreground">
                        {selectedProduct.supplier?.city && (
                          <p className="flex items-center gap-1">
                            <MapPin className="size-3.5 text-muted-foreground shrink-0" />
                            <span>{selectedProduct.supplier.city}, {selectedProduct.supplier.country || "India"}</span>
                          </p>
                        )}
                        {selectedProduct.supplier?.contact_name && (
                          <p className="flex items-center gap-1">
                            <User className="size-3.5 text-muted-foreground shrink-0" />
                            <span>Contact: <strong className="text-foreground">{selectedProduct.supplier.contact_name}</strong></span>
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 self-start shrink-0">
                      <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-400 text-xs font-bold shrink-0">
                        <Star className="size-3.5 fill-amber-500 text-amber-500 shrink-0" />
                        <span>{selectedProduct.supplier?.rating_average ? Number(selectedProduct.supplier.rating_average).toFixed(1) : "5.0"} ({selectedProduct.supplier?.rating_count || 0})</span>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        className="bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs h-8 px-3 gap-1.5 shadow-sm cursor-pointer shrink-0 whitespace-nowrap"
                        onClick={() => handleOpenRateModal(selectedProduct.supplier)}
                      >
                        <Star className="size-3.5 fill-current shrink-0" />
                        <span>Rate Exporter</span>
                      </Button>
                    </div>
                  </div>

                  {/* Supplier Bio / About */}
                  {selectedProduct.supplier?.about && (
                    <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed break-words whitespace-pre-line bg-background/60 p-3.5 rounded-xl border border-border/60">
                      {selectedProduct.supplier.about}
                    </p>
                  )}

                  {/* Supplier Industry Categories & Certifications */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    {selectedProduct.supplier?.industry_categories && selectedProduct.supplier.industry_categories.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="font-semibold text-foreground text-xs">Industry Capabilities:</span>
                        <div className="flex flex-wrap gap-1.5">
                          {selectedProduct.supplier.industry_categories.map((c, i) => (
                            <span key={i} className="px-2 py-0.5 rounded-md bg-muted text-foreground font-medium border border-border/60 text-[11px]">
                              {c}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {selectedProduct.supplier?.certifications && selectedProduct.supplier.certifications.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="font-semibold text-foreground text-xs">Certifications & Compliance:</span>
                        <div className="flex flex-wrap gap-1.5">
                          {selectedProduct.supplier.certifications.map((cert, i) => (
                            <span key={i} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-semibold border border-emerald-500/20 text-[11px]">
                              <CheckCircle2 className="size-3" /> {cert}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>

      <ImageZoomModal
        open={zoomModalOpen}
        onOpenChange={setZoomModalOpen}
        images={zoomImages}
        initialIndex={zoomInitialIndex}
        title={zoomTitle}
      />

      {/* Rate Exporter & Trust Stars Modal */}
      {rateSupplierTarget && (
        <RateSupplierModal
          open={rateModalOpen}
          onOpenChange={setRateModalOpen}
          supplierId={rateSupplierTarget.supplierId}
          supplierName={rateSupplierTarget.supplierName}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ["supplier-catalog"] });
            queryClient.invalidateQueries({ queryKey: ["supplier"] });
          }}
        />
      )}
    </div>
  );
}


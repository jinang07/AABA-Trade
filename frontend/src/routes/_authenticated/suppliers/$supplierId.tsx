import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { djangoApi } from "@/lib/api";
import { useProfile } from "@/lib/auth";
import type { SupplierCatalog } from "@/lib/django-types";
import { TierBadge } from "@/components/aaba/Brand";
import { money, getTrustTier } from "@/lib/aaba";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  MapPin,
  Building2,
  Package,
  ArrowLeft,
  Award,
  ShieldCheck,
  Tag,
  Phone,
  MessageCircle,
  ZoomIn,
  Star,
  CheckCircle2,
} from "lucide-react";
import { ImageZoomModal } from "@/components/aaba/ImageZoomModal";
import { RateSupplierModal } from "@/components/aaba/RateSupplierModal";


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
  const { data: profile } = useProfile();

  // Zoom modal state
  const [zoomModalOpen, setZoomModalOpen] = useState(false);
  const [zoomImages, setZoomImages] = useState<string[]>([]);
  const [zoomInitialIndex, setZoomInitialIndex] = useState(0);
  const [zoomTitle, setZoomTitle] = useState("");

  // Rate modal state
  const [rateModalOpen, setRateModalOpen] = useState(false);

  const handleOpenZoom = (images: string[], initialIdx = 0, title = "") => {
    if (!images || images.length === 0) return;
    setZoomImages(images);
    setZoomInitialIndex(initialIdx);
    setZoomTitle(title);
    setZoomModalOpen(true);
  };

  const { data, refetch } = useQuery({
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
      const { data: reviews } = await djangoApi
        .from("supplier_reviews")
        .select("*")
        .eq("supplier_id", supplierId);
      return { supplier, catalog: catalog ?? [], reviews: reviews ?? [] };
    },
  });

  useEffect(() => {
    if (profile?.role === "buyer" && supplierId) {
      djangoApi.products.trackCatalogView(supplierId).catch(() => {});
    }
  }, [profile?.role, supplierId]);

  const s = data?.supplier;
  if (!s) return <p className="text-sm text-muted-foreground">Loading exporter…</p>;

  return (
    <div className="w-full max-w-4xl space-y-6 min-w-0">
      <Link
        to="/suppliers"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="size-4" />
        <span>Back to Product Catalog</span>
      </Link>

      <div className="surface p-6 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 min-w-0">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-bold break-words">{s.company_name}</h1>
              <TierBadge tier={getTrustTier(s)} showLabel />
            </div>
            <p className="mt-1 text-sm text-muted-foreground break-words">
              {s.city}, {s.country}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start shrink-0">
            <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-400 text-xs font-bold shrink-0">
              <Star className="size-3.5 fill-amber-500 text-amber-500 shrink-0" />
              <span>{s.rating_average ? Number(s.rating_average).toFixed(1) : "5.0"} ({s.rating_count || 0})</span>
            </div>
            {profile?.role === "buyer" && profile?.id !== s.id && (
              <Button
                size="sm"
                className="bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs h-8 px-3 gap-1.5 shadow-sm cursor-pointer shrink-0 whitespace-nowrap"
                onClick={() => setRateModalOpen(true)}
              >
                <Star className="size-3.5 fill-current shrink-0" />
                <span>Rate Exporter</span>
              </Button>
            )}
          </div>
        </div>
        {s.about && <p className="mt-4 text-sm leading-relaxed break-words whitespace-pre-line">{s.about}</p>}
        <div className="mt-6 grid gap-4 sm:grid-cols-2 text-sm min-w-0">
          <div className="min-w-0">
            <p className="text-muted-foreground">Categories</p>
            <p className="font-semibold break-words">{(s.industry_categories ?? []).join(", ") || "—"}</p>
          </div>
          <div className="min-w-0">
            <p className="text-muted-foreground">Certifications</p>
            <p className="font-semibold break-words">{(s.certifications ?? []).join(", ") || "—"}</p>
          </div>
        </div>
      </div>

      <div className="space-y-4 min-w-0">
        <h2 className="font-display text-xl font-semibold">Product catalog</h2>
        <div className="grid gap-4 sm:grid-cols-2 min-w-0">
          {data?.catalog.map((c: any) => (
            <article key={c.id} className="surface p-5 flex flex-col justify-between min-w-0 overflow-hidden">
              <div className="min-w-0">
                {c.images && c.images.length > 0 && (
                  <div className="mb-3.5 grid grid-cols-3 gap-2">
                    {c.images.map((img: string, i: number) => (
                      <div
                        key={i}
                        onClick={() => handleOpenZoom(c.images, i, c.product_name)}
                        className={cn(
                          "relative aspect-square overflow-hidden rounded-lg border border-border bg-muted/30 cursor-zoom-in group/img",
                          c.images?.length === 1 && "col-span-3 aspect-[16/9]",
                        )}
                        title="Click to zoom image"
                      >
                        <img
                          src={img}
                          alt={`${c.product_name} photo ${i + 1}`}
                          className="h-full w-full object-cover group-hover/img:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-black/30 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center text-white">
                          <ZoomIn className="size-4" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <p className="font-display font-semibold text-lg break-words">{c.product_name}</p>
                <p className="mt-1 text-xs text-muted-foreground break-words">
                  HS {c.hs_code || "—"} · {c.category}
                </p>
                {c.description && <p className="mt-2.5 text-sm text-foreground/90 break-words leading-relaxed whitespace-pre-line">{c.description}</p>}
              </div>

              <div className="mt-4 pt-3 border-t border-border/60 min-w-0 space-y-3">
                <p className="text-sm break-words">
                  <span className="text-muted-foreground">Indicative: </span>
                  <b className="text-foreground">{money(c.indicative_price, c.currency)}</b> / {c.unit} · MOQ {c.moq ?? "—"}
                </p>

                <div className="pt-1 flex flex-wrap gap-2">
                  {s.phone && (
                    <Button
                      asChild
                      size="sm"
                      className="flex-1 font-bold gap-1.5 text-xs h-9 cursor-pointer shadow-2xs bg-primary text-primary-foreground hover:bg-primary/90"
                    >
                      <a href={`tel:${s.phone.replace(/[^0-9+]/g, "")}`}>
                        <Phone className="size-3.5" />
                        <span>Call {s.phone}</span>
                      </a>
                    </Button>
                  )}
                  {s.whatsapp && (
                    <Button
                      asChild
                      size="sm"
                      variant="outline"
                      className="flex-1 font-bold gap-1.5 text-xs h-9 border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 cursor-pointer"
                    >
                      <a
                        href={`https://wa.me/${s.whatsapp.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
                          `Hello ${s.company_name}, I am interested in your product "${c.product_name}" on AABA.`
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <MessageCircle className="size-3.5" />
                        <span>WhatsApp</span>
                      </a>
                    </Button>
                  )}
                  {!s.phone && !s.whatsapp && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        toast.info("Supplier contact: " + (s.email || "Support team is connecting you."));
                      }}
                      className="w-full font-bold gap-1.5 text-xs h-9 cursor-pointer shadow-2xs bg-primary text-primary-foreground hover:bg-primary/90"
                    >
                      <Phone className="size-3.5" />
                      <span>Contact Supplier</span>
                    </Button>
                  )}
                </div>
              </div>
            </article>
          ))}
          {data?.catalog.length === 0 && (
            <p className="text-sm text-muted-foreground">No catalog items published yet.</p>
          )}
        </div>
      </div>

      {/* Verified Buyer Ratings & Reviews Section */}
      <div className="surface p-6 space-y-4 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-semibold flex items-center gap-2">
              <Star className="size-5 fill-amber-500 text-amber-500" />
              Verified Exporter Reviews & Ratings
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Direct feedback and star ratings submitted by verified trade partners.
            </p>
          </div>
          {profile?.role === "buyer" && profile?.id !== s.id && (
            <Button
              size="sm"
              className="bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs h-8 gap-1.5 shadow-sm cursor-pointer"
              onClick={() => setRateModalOpen(true)}
            >
              <Star className="size-3.5 fill-current" />
              <span>Leave a Review</span>
            </Button>
          )}
        </div>

        {data?.reviews && data.reviews.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 pt-2">
            {data.reviews.map((rev: any) => (
              <div
                key={rev.id}
                className="p-4 rounded-xl border border-border/70 bg-card/60 flex flex-col justify-between space-y-2"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={cn(
                            "size-3.5",
                            star <= (rev.rating || 5)
                              ? "text-amber-500 fill-amber-500"
                              : "text-muted-foreground/30"
                          )}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] text-muted-foreground">
                      {rev.created_at ? new Date(rev.created_at).toLocaleDateString() : ""}
                    </span>
                  </div>
                  {rev.review_title && (
                    <h4 className="font-bold text-xs text-foreground mt-1">
                      {rev.review_title}
                    </h4>
                  )}
                  {rev.review_text && (
                    <p className="text-xs text-muted-foreground leading-relaxed mt-1">
                      "{rev.review_text}"
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground pt-2 border-t border-border/40">
                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20">
                    <ShieldCheck className="size-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    Verified Partner: <strong>{rev.buyer?.company_name || "Verified Importer"}</strong>
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-6 text-center text-xs text-muted-foreground bg-muted/20 rounded-xl border border-dashed">
            No customer reviews yet. Be the first to leave a verified rating for this exporter!
          </div>
        )}
      </div>

      <ImageZoomModal
        open={zoomModalOpen}
        onOpenChange={setZoomModalOpen}
        images={zoomImages}
        initialIndex={zoomInitialIndex}
        title={zoomTitle}
      />

      {/* Rate Exporter Modal */}
      <RateSupplierModal
        open={rateModalOpen}
        onOpenChange={setRateModalOpen}
        supplierId={s.id}
        supplierName={s.company_name}
        onSuccess={() => {
          refetch();
        }}
      />
    </div>
  );
}


import { useState, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { djangoApi } from "@/lib/api";
import { INDUSTRIES, UNITS } from "@/lib/aaba";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  PackagePlus,
  ImagePlus,
  X,
  Sparkles,
  Check,
  AlertCircle,
  Layers,
  CheckCircle2,
  ZoomIn,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ImageZoomModal } from "@/components/aaba/ImageZoomModal";

function sanitizeImageUrl(url: string | null | undefined): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (/^(https?:\/\/|\/|data:image\/|blob:)/i.test(trimmed)) {
    return trimmed;
  }
  return "";
}

interface AddProductModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  supplierId: string;
  onSuccess?: () => void;
}

const MINIMUM_PRODUCTS_REQUIRED = 3;

export function AddProductModal({
  open,
  onOpenChange,
  supplierId,
  onSuccess,
}: AddProductModalProps) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [hs, setHs] = useState("");
  const [category, setCategory] = useState<string>(INDUSTRIES[0]);
  const [customCategory, setCustomCategory] = useState("");
  const [moq, setMoq] = useState("");
  const [unit, setUnit] = useState<string>(UNITS[0]);
  const [price, setPrice] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [zoomModalOpen, setZoomModalOpen] = useState(false);
  const [zoomInitialIndex, setZoomInitialIndex] = useState(0);

  const { data: catalog = [] } = useQuery({
    queryKey: ["catalog", supplierId],
    queryFn: async () => {
      const { data, error } = await djangoApi
        .from("supplier_catalog")
        .select("*")
        .eq("supplier_id", supplierId)
        .order("created_at");
      if (error) throw error;
      return data ?? [];
    },
    enabled: Boolean(supplierId) && open,
  });

  const existingCount = catalog.length;
  const isMinimumMet = existingCount >= MINIMUM_PRODUCTS_REQUIRED;

  // Convert uploaded image files to base64 data URLs
  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const remainingSlots = 3 - photos.length;
    if (remainingSlots <= 0) {
      toast.error("Maximum 3 product photos allowed.");
      return;
    }

    const filesToProcess = Array.from(files).slice(0, remainingSlots);

    filesToProcess.forEach((file) => {
      if (!file.type.startsWith("image/")) {
        toast.error(`"${file.name}" is not an image file.`);
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        toast.error(`"${file.name}" exceeds 5MB limit.`);
        return;
      }

      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result as string;
        if (result) {
          setPhotos((prev) => {
            if (prev.length >= 3) return prev;
            return [...prev, result];
          });
        }
      };
      reader.readAsDataURL(file);
    });

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function removePhoto(index: number) {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  }

  function resetForm() {
    setName("");
    setHs("");
    setCategory(INDUSTRIES[0]);
    setCustomCategory("");
    setMoq("");
    setUnit(UNITS[0]);
    setPrice("");
    setDescription("");
    setPhotos([]);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!name.trim()) {
      toast.error("Please enter a product name.");
      return;
    }

    // Photo validation: minimum 1, max 3
    if (photos.length === 0) {
      toast.error("Please add at least 1 product photo (minimum 1, maximum 3 required).");
      return;
    }

    if (photos.length > 3) {
      toast.error("Maximum 3 photos allowed.");
      return;
    }

    const finalCategory =
      category === "Others" && customCategory.trim() ? customCategory.trim() : category;

    setSaving(true);
    try {
      const payload = {
        supplier_id: supplierId,
        product_name: name.trim(),
        category: finalCategory,
        hs_code: hs.trim() || null,
        moq: moq ? Number(moq) : null,
        unit: unit || "MT",
        indicative_price: price ? Number(price) : null,
        currency: currency || "USD",
        images: photos,
        description: description.trim() || null,
      };

      const { error } = await djangoApi.from("supplier_catalog").insert(payload);
      if (error) throw error;

      const newCount = existingCount + 1;
      await queryClient.invalidateQueries({ queryKey: ["catalog", supplierId] });
      await queryClient.invalidateQueries({ queryKey: ["supplier", supplierId] });
      await queryClient.invalidateQueries({ queryKey: ["profile"] });

      resetForm();

      if (newCount < MINIMUM_PRODUCTS_REQUIRED) {
        const remaining = MINIMUM_PRODUCTS_REQUIRED - newCount;
        toast.success(
          `Product added successfully (${newCount}/3). Please add ${remaining} more product${remaining > 1 ? "s" : ""} to complete catalog requirements.`,
        );
      } else {
        toast.success(
          `Product added successfully. Minimum catalog requirement fulfilled (${newCount} products listed).`,
        );
        onOpenChange(false);
        onSuccess?.();
      }
    } catch (err) {
      console.error("Failed to add product:", err);
      toast.error(err instanceof Error ? err.message : "Failed to add product.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto p-3.5 sm:p-6 sm:max-h-[90vh] w-[calc(100vw-1.25rem)] sm:w-full mx-auto">
        <DialogHeader className="space-y-2 text-left">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-saffron/15 text-saffron border border-saffron/30 px-2.5 py-0.5 text-xs font-semibold">
              <PackagePlus className="h-3.5 w-3.5" />
              Exporter Product Catalog
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary border border-primary/20 px-2.5 py-0.5 text-xs font-semibold">
              <Sparkles className="h-3 w-3" /> Minimum 3 Products Required
            </span>
          </div>
          <DialogTitle className="font-display text-xl sm:text-2xl font-bold">
            {existingCount < MINIMUM_PRODUCTS_REQUIRED
              ? `Add Product (${existingCount + 1} of 3 Minimum Required)`
              : `Add Product (${existingCount} Active Products)`}
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Suppliers must list a <strong>minimum of 3 products</strong> to activate active buyer matching and RFQ quotations.
          </DialogDescription>
        </DialogHeader>

        {/* Catalog Progress Tracker Card */}
        <div className="mt-1 rounded-xl border border-border bg-secondary/40 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-foreground flex items-center gap-1.5">
              <Layers className="h-4 w-4 text-primary" /> Minimum Catalog Requirement
            </span>
            <span
              className={cn(
                "font-bold font-mono text-xs",
                isMinimumMet ? "text-emerald-600 dark:text-emerald-400" : "text-amber-500",
              )}
            >
              {existingCount} / {MINIMUM_PRODUCTS_REQUIRED} Min Products {isMinimumMet && "✓ (Completed)"}
            </span>
          </div>

          {/* Progress bar */}
          <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className={cn(
                "h-full transition-all duration-300 rounded-full",
                isMinimumMet
                  ? "bg-emerald-500"
                  : existingCount >= 2
                    ? "bg-amber-500"
                    : "bg-saffron",
              )}
              style={{
                width: `${Math.min(100, Math.round((existingCount / MINIMUM_PRODUCTS_REQUIRED) * 100))}%`,
              }}
            />
          </div>

          {/* Existing products chips preview */}
          {catalog.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] text-muted-foreground font-medium">Added so far:</span>
              {catalog.map((item) => (
                <span
                  key={item.id}
                  className="inline-flex items-center gap-1 rounded-md bg-background px-2 py-0.5 text-[11px] font-medium text-foreground border border-border shadow-2xs max-w-[220px] min-w-0"
                  title={item.product_name}
                >
                  <CheckCircle2 className="h-3 w-3 text-emerald-500 shrink-0" />
                  <span className="truncate">{item.product_name}</span>
                </span>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          {/* Section 1: Basic Product Information */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="prod_name" className="text-xs font-semibold">
                Product Title / Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="prod_name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod_category" className="text-xs font-semibold">
                Industry Category <span className="text-destructive">*</span>
              </Label>
              <Select value={category} onValueChange={(val) => setCategory(val)}>
                <SelectTrigger id="prod_category" className="h-10 bg-card">
                  <SelectValue placeholder="Select Category" />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  {INDUSTRIES.map((ind) => (
                    <SelectItem key={ind} value={ind}>
                      {ind}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {category === "Others" && (
              <div className="space-y-1.5">
                <Label htmlFor="custom_category" className="text-xs font-semibold">
                  Specify Custom Industry <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="custom_category"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  required={category === "Others"}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="prod_hs" className="text-xs font-semibold">
                HS Code (6-8 digits)
              </Label>
              <Input
                id="prod_hs"
                value={hs}
                onChange={(e) => setHs(e.target.value)}
              />
            </div>
          </div>

          {/* Section 2: Order Terms (MOQ & Pricing) */}
          <div className="grid gap-2.5 sm:gap-3 grid-cols-2 sm:grid-cols-3 pt-1">
            <div className="space-y-1.5 col-span-1">
              <Label htmlFor="prod_moq" className="text-xs font-semibold">
                MOQ (Min Order Qty)
              </Label>
              <Input
                id="prod_moq"
                type="number"
                min={1}
                placeholder="e.g. 100"
                value={moq}
                onChange={(e) => setMoq(e.target.value)}
              />
            </div>

            <div className="space-y-1.5 col-span-1">
              <Label htmlFor="prod_unit" className="text-xs font-semibold">
                Unit of Measure
              </Label>
              <Select value={unit} onValueChange={(val) => setUnit(val)}>
                <SelectTrigger id="prod_unit" className="h-10 bg-card">
                  <SelectValue placeholder="Unit" />
                </SelectTrigger>
                <SelectContent>
                  {UNITS.map((u) => (
                    <SelectItem key={u} value={u}>
                      {u}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 col-span-2 sm:col-span-1">
              <Label htmlFor="prod_price" className="text-xs font-semibold">
                Indicative Price ($ USD / {unit || "unit"})
              </Label>
              <Input
                id="prod_price"
                type="number"
                step="any"
                min={0}
                placeholder={`e.g. 50 per ${unit || "unit"}`}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
              <p className="text-[10px] sm:text-[11px] text-muted-foreground">
                Price per {unit || "unit"} (FOB / Ex-factory).
              </p>
            </div>
          </div>

          {/* Section 3: Product Photos (Min 1, Max 3) */}
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold flex items-center gap-1.5">
                <ImagePlus className="h-3.5 w-3.5 text-primary" /> Product Photos (Min 1, Max 3){" "}
                <span className="text-destructive">*</span>
              </Label>
              <span
                className={cn(
                  "text-xs font-mono font-semibold",
                  photos.length >= 1 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-500",
                )}
              >
                {photos.length} / 3 Photos
              </span>
            </div>

            {/* Photo Previews & Upload Box */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {photos.map((imgUrl, idx) => (
                <div
                  key={idx}
                  onClick={() => {
                    setZoomInitialIndex(idx);
                    setZoomModalOpen(true);
                  }}
                  className="relative aspect-square overflow-hidden rounded-xl border border-border bg-muted/30 group shadow-xs cursor-pointer hover:ring-2 hover:ring-primary/50 transition-all"
                  title="Click to preview photo in high resolution"
                >
                  <img
                    src={sanitizeImageUrl(imgUrl)}
                    alt={`Product photo ${idx + 1}`}
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-200"
                  />
                  <div className="absolute top-1 left-1 rounded bg-black/60 px-1.5 py-0.5 text-[9px] font-bold text-white">
                    #{idx + 1}
                  </div>
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1 text-white p-1">
                    <ZoomIn className="size-4" />
                    <span className="text-[9px] font-bold uppercase tracking-wider text-center">Preview</span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removePhoto(idx);
                    }}
                    className="absolute top-1 right-1 flex size-6 items-center justify-center rounded-full bg-destructive text-white opacity-90 transition-opacity hover:opacity-100 cursor-pointer shadow-md z-10"
                    aria-label="Remove photo"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ))}

              {photos.length < 3 && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex aspect-square flex-col items-center justify-center rounded-xl border-2 border-dashed border-border/80 bg-muted/10 p-2 text-center transition-all hover:border-primary hover:bg-primary/5 cursor-pointer"
                >
                  <ImagePlus className="size-5 sm:size-6 text-muted-foreground mb-1" />
                  <span className="text-[10px] sm:text-[11px] font-semibold text-foreground leading-tight">
                    Upload Photo {photos.length + 1}
                  </span>
                  <span className="text-[8px] sm:text-[9px] text-muted-foreground mt-0.5">JPG, PNG (Max 5MB)</span>
                </button>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileSelect}
              className="hidden"
            />

            {photos.length === 0 && (
              <p className="flex items-center gap-1 text-[11px] text-amber-500 pt-0.5">
                <AlertCircle className="size-3.5 shrink-0" />
                Please upload at least 1 product photograph before publishing.
              </p>
            )}
          </div>

          {/* Section 4: Specifications & Details */}
          <div className="space-y-1.5 pt-1">
            <Label htmlFor="prod_desc" className="text-xs font-semibold">
              Product Description & Export Specifications
            </Label>
            <Textarea
              id="prod_desc"
              rows={3}
              placeholder="Provide technical specifications, packaging standards, certifications (CE/ISO/SASO), grades, or dimensions…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="text-xs leading-relaxed"
            />
          </div>

          {/* Footer Actions */}
          <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-2 pt-3 border-t border-border">
            <span className="text-[11px] text-muted-foreground">
              {existingCount < MINIMUM_PRODUCTS_REQUIRED ? (
                <span>
                  Adding product <b>{existingCount + 1}</b> of minimum <b>3</b>.
                </span>
              ) : (
                <span>Minimum 3 products met. You can add unlimited products.</span>
              )}
            </span>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange(false)}
                className="w-full sm:w-auto text-xs text-muted-foreground hover:text-foreground cursor-pointer"
              >
                {existingCount >= MINIMUM_PRODUCTS_REQUIRED ? "Done / Close" : "Close"}
              </Button>
              <Button
                type="submit"
                disabled={saving || photos.length === 0}
                className="w-full sm:w-auto text-xs font-bold gap-1.5 bg-saffron text-navy-dark hover:bg-saffron/90 cursor-pointer shadow-sm"
              >
                {saving ? (
                  "Publishing Product…"
                ) : (
                  <>
                    <PackagePlus className="h-4 w-4" />
                    {existingCount + 1 < MINIMUM_PRODUCTS_REQUIRED
                      ? `Save & Add Next (${existingCount + 1}/3)`
                      : "Publish Product to Catalog"}
                  </>
                )}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>

      {/* High-Resolution Zoomable Photo Preview Modal */}
      <ImageZoomModal
        open={zoomModalOpen}
        onOpenChange={setZoomModalOpen}
        images={photos}
        initialIndex={zoomInitialIndex}
        title={name ? `${name} - Photo Preview` : "Product Photo Preview"}
      />
    </Dialog>
  );
}

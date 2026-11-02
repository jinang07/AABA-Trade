import { useState, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { djangoApi } from "@/lib/api";
import type { SupplierCatalog } from "@/lib/django-types";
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
  Pencil,
  ImagePlus,
  X,
  AlertCircle,
  Save,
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

interface EditProductModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: SupplierCatalog | null;
  supplierId: string;
  onSuccess?: () => void;
}

export function EditProductModal({
  open,
  onOpenChange,
  product,
  supplierId,
  onSuccess,
}: EditProductModalProps) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [hs, setHs] = useState("");
  const [category, setCategory] = useState<string>(INDUSTRIES[0]);
  const [customCategory, setCustomCategory] = useState("");
  const [moq, setMoq] = useState("");
  const [unit, setUnit] = useState<string>(UNITS[0]);
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [zoomModalOpen, setZoomModalOpen] = useState(false);
  const [zoomInitialIndex, setZoomInitialIndex] = useState(0);

  useEffect(() => {
    if (!product) return;
    setName(product.product_name || "");
    setHs(product.hs_code || "");

    const matchedIndustry = (INDUSTRIES as readonly string[]).find((ind) => ind === product.category);
    if (matchedIndustry) {
      setCategory(matchedIndustry);
      setCustomCategory("");
    } else if (product.category) {
      setCategory("Others");
      setCustomCategory(product.category);
    } else {
      setCategory(INDUSTRIES[0]);
      setCustomCategory("");
    }

    setMoq(product.moq !== null && product.moq !== undefined ? String(product.moq) : "");
    setUnit(product.unit || UNITS[0]);
    setPrice(
      product.indicative_price !== null && product.indicative_price !== undefined
        ? String(product.indicative_price)
        : "",
    );
    setDescription(product.description || "");
    setPhotos(product.images || []);
  }, [product, open]);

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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!product) return;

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
        product_name: name.trim(),
        category: finalCategory,
        hs_code: hs.trim() || null,
        moq: moq ? Number(moq) : null,
        unit: unit || "MT",
        indicative_price: price ? Number(price) : null,
        currency: "USD",
        images: photos,
        description: description.trim() || null,
      };

      const { error } = await djangoApi
        .from("supplier_catalog")
        .update(payload)
        .eq("id", product.id);

      if (error) throw error;

      await queryClient.invalidateQueries({ queryKey: ["catalog", supplierId] });
      await queryClient.invalidateQueries({ queryKey: ["supplier", supplierId] });

      toast.success("Product details updated successfully.");
      onOpenChange(false);
      onSuccess?.();
    } catch (err) {
      console.error("Failed to update product:", err);
      toast.error(err instanceof Error ? err.message : "Failed to update product.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto p-3.5 sm:p-6 sm:max-h-[90vh] w-[calc(100vw-1.25rem)] sm:w-full mx-auto">
        <DialogHeader className="space-y-2 text-left">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary border border-primary/20 px-2.5 py-0.5 text-xs font-semibold">
              <Pencil className="h-3.5 w-3.5" />
              Edit Product Details
            </span>
          </div>
          <DialogTitle className="font-display text-xl sm:text-2xl font-bold">
            Edit Catalog Product
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Update pricing, specifications, MOQ or product photos for this catalog listing.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {/* Section 1: Basic Product Information */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="edit_prod_name" className="text-xs font-semibold">
                Product Title / Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="edit_prod_name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit_prod_category" className="text-xs font-semibold">
                Industry Category <span className="text-destructive">*</span>
              </Label>
              <Select value={category} onValueChange={(val) => setCategory(val)}>
                <SelectTrigger id="edit_prod_category" className="h-10 bg-card">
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
                <Label htmlFor="edit_custom_category" className="text-xs font-semibold">
                  Specify Custom Industry <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="edit_custom_category"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  required={category === "Others"}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="edit_prod_hs" className="text-xs font-semibold">
                HS Code
              </Label>
              <Input
                id="edit_prod_hs"
                value={hs}
                onChange={(e) => setHs(e.target.value)}
              />
            </div>
          </div>

          {/* Section 2: Order Terms (MOQ & Pricing) */}
          <div className="grid gap-2.5 sm:gap-3 grid-cols-2 sm:grid-cols-3 pt-1">
            <div className="space-y-1.5 col-span-1">
              <Label htmlFor="edit_prod_moq" className="text-xs font-semibold">
                MOQ (Min Order Qty)
              </Label>
              <Input
                id="edit_prod_moq"
                type="number"
                min={1}
                placeholder="e.g. 100"
                value={moq}
                onChange={(e) => setMoq(e.target.value)}
              />
            </div>

            <div className="space-y-1.5 col-span-1">
              <Label htmlFor="edit_prod_unit" className="text-xs font-semibold">
                Unit of Measure
              </Label>
              <Select value={unit} onValueChange={(val) => setUnit(val)}>
                <SelectTrigger id="edit_prod_unit" className="h-10 bg-card">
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
              <Label htmlFor="edit_prod_price" className="text-xs font-semibold">
                Indicative Price ($ USD / {unit || "unit"})
              </Label>
              <Input
                id="edit_prod_price"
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
                Please keep at least 1 product photograph.
              </p>
            )}
          </div>

          {/* Section 4: Specifications & Details */}
          <div className="space-y-1.5 pt-1">
            <Label htmlFor="edit_prod_desc" className="text-xs font-semibold">
              Product Description & Export Specifications
            </Label>
            <Textarea
              id="edit_prod_desc"
              rows={3}
              placeholder="Provide technical specifications, packaging standards, certifications (CE/ISO/SASO), grades, or dimensions…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="text-xs leading-relaxed"
            />
          </div>

          {/* Footer Actions */}
          <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-2 pt-3 border-t border-border">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              className="w-full sm:w-auto text-xs text-muted-foreground hover:text-foreground cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saving || photos.length === 0}
              className="w-full sm:w-auto text-xs font-bold gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer shadow-sm"
            >
              {saving ? (
                "Saving Changes…"
              ) : (
                <>
                  <Save className="h-4 w-4" /> Save Changes
                </>
              )}
            </Button>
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

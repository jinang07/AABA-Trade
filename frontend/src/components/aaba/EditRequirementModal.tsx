import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { djangoApi } from "@/lib/api";
import { INCOTERMS, UNITS, INDUSTRIES } from "@/lib/aaba";
import type { RFQRequest } from "@/lib/django-types";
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
import { Pencil, Save } from "lucide-react";
import { cn } from "@/lib/utils";

interface EditRequirementModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rfq: RFQRequest | null;
  onSuccess?: () => void;
}

export function EditRequirementModal({
  open,
  onOpenChange,
  rfq,
  onSuccess,
}: EditRequirementModalProps) {
  const queryClient = useQueryClient();

  const [form, setForm] = useState({
    product_title: "",
    product_description: "",
    hs_code: "",
    industry_category: INDUSTRIES[0] as string,
    quantity: "1",
    unit: UNITS[0] as string,
    incoterm: INCOTERMS[0] as string,
    destination_port: "",
    delivery_timeline: "Within 30 days",
    target_price: "",
    quality_specs: "",
    decision_deadline: "",
  });
  const [customIndustry, setCustomIndustry] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!rfq) return;

    const matchedIndustry = (INDUSTRIES as readonly string[]).find(
      (ind) => ind === rfq.industry_category
    );

    setForm({
      product_title: rfq.product_title || "",
      product_description: rfq.product_description || "",
      hs_code: rfq.hs_code || "",
      industry_category: matchedIndustry
        ? matchedIndustry
        : rfq.industry_category
        ? "Others"
        : (INDUSTRIES[0] as string),
      quantity: String(rfq.quantity || 1),
      unit: rfq.unit || (UNITS[0] as string),
      incoterm: rfq.incoterm || (INCOTERMS[0] as string),
      destination_port: rfq.destination_port || "",
      delivery_timeline: rfq.delivery_timeline || "Within 30 days",
      target_price: rfq.target_price !== null && rfq.target_price !== undefined ? String(rfq.target_price) : "",
      quality_specs: rfq.quality_specs || "",
      decision_deadline: rfq.decision_deadline || "",
    });

    if (!matchedIndustry && rfq.industry_category) {
      setCustomIndustry(rfq.industry_category);
    } else {
      setCustomIndustry("");
    }
  }, [rfq, open]);

  function set(key: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!rfq) return;

    if (!form.product_title.trim()) {
      toast.error("Please enter a product title.");
      return;
    }

    setSaving(true);
    const finalCategory =
      form.industry_category === "Others" && customIndustry.trim()
        ? customIndustry.trim()
        : form.industry_category;

    try {
      const payload = {
        product_title: form.product_title.trim(),
        product_description: form.product_description.trim() || null,
        hs_code: form.hs_code.trim() || null,
        industry_category: finalCategory,
        quantity: Number(form.quantity) || 1,
        unit: form.unit,
        incoterm: form.incoterm,
        destination_port: form.destination_port.trim() || null,
        delivery_timeline: form.delivery_timeline.trim() || "Within 30 days",
        target_price: form.target_price ? Number(form.target_price) : null,
        currency: "USD",
        quality_specs: form.quality_specs.trim() || null,
        decision_deadline: form.decision_deadline.trim() || "",
      };

      const { error } = await djangoApi
        .from("rfq_requests")
        .update(payload)
        .eq("id", rfq.id);

      if (error) throw error;

      await queryClient.invalidateQueries({ queryKey: ["rfq-detail"] });
      await queryClient.invalidateQueries({ queryKey: ["buyer-requirements"] });
      await queryClient.invalidateQueries({ queryKey: ["my-needs"] });
      await queryClient.invalidateQueries({ queryKey: ["overview"] });
      await queryClient.invalidateQueries({ queryKey: ["live-rfqs"] });

      toast.success("Requirement details updated successfully!");
      onOpenChange(false);
      onSuccess?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update requirement.");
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
              Edit Requirement
            </span>
          </div>
          <DialogTitle className="font-display text-xl sm:text-2xl font-bold">
            Edit Requirement Details
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Update quantity, destination port, timeline, target budget or technical specifications.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          {/* Product Title */}
          <div className="space-y-1.5">
            <Label htmlFor="edit_req_title" className="text-xs font-semibold">
              Product Title <span className="text-destructive">*</span>
            </Label>
            <Input
              id="edit_req_title"
              value={form.product_title}
              onChange={(e) => set("product_title", e.target.value)}
              required
              className="h-10"
            />
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <Label htmlFor="edit_req_desc" className="text-xs font-semibold">
              Requirement Description & Application
            </Label>
            <Textarea
              id="edit_req_desc"
              value={form.product_description}
              onChange={(e) => set("product_description", e.target.value)}
              rows={3}
              className="text-xs leading-relaxed"
            />
          </div>

          {/* Category, HS Code, Quantity */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="edit_req_cat" className="text-xs font-semibold">
                Industry Category <span className="text-destructive">*</span>
              </Label>
              <Select value={form.industry_category} onValueChange={(v) => set("industry_category", v)}>
                <SelectTrigger id="edit_req_cat" className="h-10 bg-card">
                  <SelectValue placeholder="Industry" />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  {INDUSTRIES.map((o) => (
                    <SelectItem key={o} value={o}>
                      {o}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {form.industry_category === "Others" && (
              <div className="space-y-1.5 sm:col-span-3">
                <Label htmlFor="edit_req_custom_cat" className="text-xs font-semibold">
                  Specify Custom Industry <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="edit_req_custom_cat"
                  value={customIndustry}
                  onChange={(e) => setCustomIndustry(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="edit_req_hs" className="text-xs font-semibold">
                HS Code (Optional)
              </Label>
              <Input
                id="edit_req_hs"
                value={form.hs_code}
                onChange={(e) => set("hs_code", e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit_req_qty" className="text-xs font-semibold">
                Quantity <span className="text-destructive">*</span>
              </Label>
              <Input
                id="edit_req_qty"
                type="number"
                min="1"
                step="any"
                value={form.quantity}
                onChange={(e) => set("quantity", e.target.value)}
                required
              />
            </div>
          </div>

          {/* Unit, Incoterm, Target Budget */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="edit_req_unit" className="text-xs font-semibold">
                Unit of Measure
              </Label>
              <Select value={form.unit} onValueChange={(v) => set("unit", v)}>
                <SelectTrigger id="edit_req_unit" className="h-10 bg-card">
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

            <div className="space-y-1.5">
              <Label htmlFor="edit_req_inco" className="text-xs font-semibold">
                Incoterm
              </Label>
              <Select value={form.incoterm} onValueChange={(v) => set("incoterm", v)}>
                <SelectTrigger id="edit_req_inco" className="h-10 bg-card">
                  <SelectValue placeholder="Incoterm" />
                </SelectTrigger>
                <SelectContent>
                  {INCOTERMS.map((i) => (
                    <SelectItem key={i} value={i}>
                      {i}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit_req_target" className="text-xs font-semibold">
                Target Budget ($ USD)
              </Label>
              <Input
                id="edit_req_target"
                type="number"
                step="any"
                placeholder="e.g. 25000"
                value={form.target_price}
                onChange={(e) => set("target_price", e.target.value)}
              />
            </div>
          </div>

          {/* Destination Port & Delivery Timeline */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="edit_req_port" className="text-xs font-semibold">
                Destination Port
              </Label>
              <Input
                id="edit_req_port"
                value={form.destination_port}
                onChange={(e) => set("destination_port", e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit_req_timeline" className="text-xs font-semibold">
                Delivery Timeline <span className="text-destructive">*</span>
              </Label>
              <Input
                id="edit_req_timeline"
                value={form.delivery_timeline}
                onChange={(e) => set("delivery_timeline", e.target.value)}
                required
              />
              <div className="flex flex-wrap gap-1 pt-0.5">
                {["Immediate (15 days)", "Within 30 days", "Within 45 days", "Within 60 days"].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => set("delivery_timeline", t)}
                    className={cn(
                      "text-[10px] px-2 py-0.5 rounded-md border transition-all cursor-pointer",
                      form.delivery_timeline === t
                        ? "bg-primary text-primary-foreground border-primary font-medium"
                        : "bg-background text-muted-foreground hover:text-foreground border-border"
                    )}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Quality Specs & Decision Deadline */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="edit_req_specs" className="text-xs font-semibold">
                Quality Specs & Standards
              </Label>
              <Input
                id="edit_req_specs"
                placeholder="e.g. ISO 9001, Grade A, SGS Inspection"
                value={form.quality_specs}
                onChange={(e) => set("quality_specs", e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit_req_deadline" className="text-xs font-semibold">
                Decision Deadline
              </Label>
              <Input
                id="edit_req_deadline"
                placeholder="e.g. 2026-12-15 or Within 2 weeks"
                value={form.decision_deadline}
                onChange={(e) => set("decision_deadline", e.target.value)}
              />
            </div>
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
              disabled={saving}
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
    </Dialog>
  );
}

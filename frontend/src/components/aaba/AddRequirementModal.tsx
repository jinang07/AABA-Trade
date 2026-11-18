import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { djangoApi } from "@/lib/api";
import { INCOTERMS, UNITS, INDUSTRIES } from "@/lib/aaba";
import type { Profile } from "@/lib/django-types";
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
import { PlusCircle, Sparkles, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface AddRequirementModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profile: Profile;
  onSuccess?: () => void;
  onProfileIncomplete?: () => void;
  isProfileComplete: boolean;
}

export function AddRequirementModal({
  open,
  onOpenChange,
  profile,
  onSuccess,
  onProfileIncomplete,
  isProfileComplete,
}: AddRequirementModalProps) {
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
  const [busy, setBusy] = useState(false);

  function set(key: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function resetForm() {
    setForm({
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
    setCustomIndustry("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!isProfileComplete) {
      toast.error("Profile completion required", {
        description:
          "Please complete your business profile with company name, contact person, WhatsApp number, and location before publishing requirements.",
      });
      onProfileIncomplete?.();
      return;
    }

    if (!form.product_title.trim()) {
      toast.error("Please enter a product title.");
      return;
    }
    if (!form.product_description.trim()) {
      toast.error("Please enter requirement description & application.");
      return;
    }
    if (!form.hs_code.trim()) {
      toast.error("Please enter the HS code.");
      return;
    }
    if (!form.quantity || Number(form.quantity) <= 0) {
      toast.error("Please enter a valid quantity.");
      return;
    }
    if (!form.unit.trim()) {
      toast.error("Please select a unit of measure.");
      return;
    }
    if (!form.incoterm.trim()) {
      toast.error("Please select an incoterm.");
      return;
    }
    if (!form.target_price || Number(form.target_price) <= 0) {
      toast.error("Please enter target budget in USD.");
      return;
    }
    if (!form.destination_port.trim()) {
      toast.error("Please enter destination port.");
      return;
    }
    if (!form.delivery_timeline.trim()) {
      toast.error("Please select or enter delivery timeline.");
      return;
    }
    if (!form.quality_specs.trim()) {
      toast.error("Please enter quality specs & standards.");
      return;
    }
    if (!form.decision_deadline.trim()) {
      toast.error("Please enter decision deadline.");
      return;
    }

    setBusy(true);
    const finalCategory =
      form.industry_category === "Others" && customIndustry.trim()
        ? customIndustry.trim()
        : form.industry_category;

    try {
      const { error } = await djangoApi.from("rfq_requests").insert({
        buyer_id: profile.id,
        product_title: form.product_title.trim(),
        product_description: form.product_description.trim(),
        hs_code: form.hs_code.trim(),
        industry_category: finalCategory,
        quantity: Number(form.quantity) || 1,
        unit: form.unit,
        incoterm: form.incoterm,
        destination_port: form.destination_port.trim(),
        delivery_timeline: form.delivery_timeline.trim(),
        target_price: Number(form.target_price),
        currency: "USD",
        quality_specs: form.quality_specs.trim(),
        decision_deadline: form.decision_deadline.trim(),
        status: "open",
      });

      if (error) throw error;

      await queryClient.invalidateQueries({ queryKey: ["buyer-requirements"] });
      await queryClient.invalidateQueries({ queryKey: ["my-needs"] });
      await queryClient.invalidateQueries({ queryKey: ["overview"] });
      await queryClient.invalidateQueries({ queryKey: ["live-rfqs"] });

      toast.success("Requirement published to verified Indian exporters!");
      resetForm();
      onOpenChange(false);
      onSuccess?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not publish requirement.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto p-3.5 sm:p-6 sm:max-h-[90vh] w-[calc(100vw-1.25rem)] sm:w-full mx-auto">
        <DialogHeader className="space-y-2 text-left">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary border border-primary/20 px-2.5 py-0.5 text-xs font-semibold">
              <PlusCircle className="h-3.5 w-3.5" />
              New Buying Requirement
            </span>
          </div>
          <DialogTitle className="font-display text-xl sm:text-2xl font-bold">
            Post a Requirement
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Publish your buying requirement to verified Indian manufacturers and exporters. Your company identity remains masked until you shortlist quotations.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          {/* Product Title */}
          <div className="space-y-1.5">
            <Label htmlFor="req_title" className="text-xs font-semibold">
              Product Title <span className="text-destructive">*</span>
            </Label>
            <Input
              id="req_title"
              value={form.product_title}
              onChange={(e) => set("product_title", e.target.value)}
              required
              className="h-10"
            />
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <Label htmlFor="req_desc" className="text-xs font-semibold">
              Requirement Description & Application <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="req_desc"
              value={form.product_description}
              onChange={(e) => set("product_description", e.target.value)}
              rows={3}
              required
              placeholder="Provide complete material specifications, end-use application, and packaging requirements…"
              className="text-xs leading-relaxed"
            />
          </div>

          {/* Category, HS Code, Quantity */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="req_cat" className="text-xs font-semibold">
                Industry Category <span className="text-destructive">*</span>
              </Label>
              <Select value={form.industry_category} onValueChange={(v) => set("industry_category", v)} required>
                <SelectTrigger id="req_cat" className="h-10 bg-card">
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
                <Label htmlFor="req_custom_cat" className="text-xs font-semibold">
                  Specify Custom Industry <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="req_custom_cat"
                  value={customIndustry}
                  onChange={(e) => setCustomIndustry(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="req_hs" className="text-xs font-semibold">
                HS Code <span className="text-destructive">*</span>
              </Label>
              <Input
                id="req_hs"
                value={form.hs_code}
                onChange={(e) => set("hs_code", e.target.value)}
                required
                placeholder="e.g. 520811"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="req_qty" className="text-xs font-semibold">
                Quantity <span className="text-destructive">*</span>
              </Label>
              <Input
                id="req_qty"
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
              <Label htmlFor="req_unit" className="text-xs font-semibold">
                Unit of Measure <span className="text-destructive">*</span>
              </Label>
              <Select value={form.unit} onValueChange={(v) => set("unit", v)} required>
                <SelectTrigger id="req_unit" className="h-10 bg-card">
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
              <Label htmlFor="req_inco" className="text-xs font-semibold">
                Incoterm <span className="text-destructive">*</span>
              </Label>
              <Select value={form.incoterm} onValueChange={(v) => set("incoterm", v)} required>
                <SelectTrigger id="req_inco" className="h-10 bg-card">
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
              <Label htmlFor="req_target" className="text-xs font-semibold">
                Target Budget ($ USD) <span className="text-destructive">*</span>
              </Label>
              <Input
                id="req_target"
                type="number"
                min="1"
                step="any"
                placeholder="e.g. 25000"
                value={form.target_price}
                onChange={(e) => set("target_price", e.target.value)}
                required
              />
            </div>
          </div>

          {/* Destination Port & Delivery Timeline */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="req_port" className="text-xs font-semibold">
                Destination Port <span className="text-destructive">*</span>
              </Label>
              <Input
                id="req_port"
                placeholder="e.g. Dubai Port / Jebel Ali / Jeddah"
                value={form.destination_port}
                onChange={(e) => set("destination_port", e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="req_timeline" className="text-xs font-semibold">
                Delivery Timeline <span className="text-destructive">*</span>
              </Label>
              <Input
                id="req_timeline"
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
              <Label htmlFor="req_specs" className="text-xs font-semibold">
                Quality Specs & Standards <span className="text-destructive">*</span>
              </Label>
              <Input
                id="req_specs"
                placeholder="e.g. ISO 9001, Grade A, SGS Inspection"
                value={form.quality_specs}
                onChange={(e) => set("quality_specs", e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="req_deadline" className="text-xs font-semibold">
                Decision Deadline <span className="text-destructive">*</span>
              </Label>
              <Input
                id="req_deadline"
                placeholder="e.g. 2026-12-15 or Within 2 weeks"
                value={form.decision_deadline}
                onChange={(e) => set("decision_deadline", e.target.value)}
                required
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
              disabled={busy}
              className="w-full sm:w-auto text-xs font-bold gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer shadow-sm"
            >
              {busy ? "Publishing…" : "Publish Requirement to Exporters"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

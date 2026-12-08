import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { djangoApi } from "@/lib/api";
import { useProfile } from "@/lib/auth";
import { INCOTERMS, UNITS, INDUSTRIES, getProfileCompleteness } from "@/lib/aaba";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, FileText, Send, Sparkles, Inbox, Clock, AlertCircle, ShieldCheck } from "lucide-react";
import { CompleteProfileModal } from "@/components/aaba/CompleteProfileModal";
import { cn } from "@/lib/utils";
import {
  Select as UiSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/post-rfq")({
  head: () => ({
    meta: [
      { title: "Post an RFQ — AABA" },
      {
        name: "description",
        content: "Publish a verified requirement to AABA's network of Indian exporters.",
      },
      { property: "og:title", content: "Post an RFQ — AABA" },
      {
        property: "og:description",
        content: "Publish a verified requirement to AABA's network of Indian exporters.",
      },
    ],
  }),
  component: PostRfq,
});

function Select({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: readonly string[];
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <UiSelect value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue placeholder={`Select ${label}`} />
        </SelectTrigger>
        <SelectContent>
          {options.map((opt) => (
            <SelectItem key={opt} value={opt}>
              {opt}
            </SelectItem>
          ))}
        </SelectContent>
      </UiSelect>
    </div>
  );
}

const TIMELINE_PRESETS = [
  "Immediate (ready to load)",
  "Within 15 days",
  "Within 30 days",
  "Within 45 days",
  "Within 60 days",
];

function PostRfq() {
  const { data: profile } = useProfile();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [completeProfileOpen, setCompleteProfileOpen] = useState(false);
  const [form, setForm] = useState({
    product_title: "",
    product_description: "",
    hs_code: "",
    industry_category: INDUSTRIES[0] as string,
    quantity: "1",
    unit: UNITS[0] as string,
    quality_specs: "",
    incoterm: INCOTERMS[0] as string,
    destination_port: "",
    destination_country: profile?.country ?? "",
    delivery_timeline: "Within 30 days",
    target_price: "",
  });
  const [busy, setBusy] = useState(false);

  const completeness = profile ? getProfileCompleteness(profile) : null;

  function set(key: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;

    if (completeness && !completeness.isComplete) {
      toast.error("Profile completion required", {
        description: `Please complete your profile (${completeness.percentage}% complete) including Company Registration Number before posting requirements.`,
      });
      setCompleteProfileOpen(true);
      return;
    }

    if (!form.product_title.trim()) {
      toast.error("Please enter a product title.");
      return;
    }
    if (!form.product_description.trim()) {
      toast.error("Please enter a description.");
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
    if (!form.target_price || Number(form.target_price) <= 0) {
      toast.error("Please enter a target price.");
      return;
    }
    if (!form.destination_port.trim()) {
      toast.error("Please enter a destination port.");
      return;
    }
    if (!form.destination_country.trim()) {
      toast.error("Please enter a destination country.");
      return;
    }
    if (!form.delivery_timeline.trim()) {
      toast.error("Please select or enter delivery timeline.");
      return;
    }
    if (!form.quality_specs.trim()) {
      toast.error("Please enter quality specifications.");
      return;
    }

    setBusy(true);
    try {
      const { error } = await djangoApi.from("rfq_requests").insert({
        buyer_id: profile.id,
        product_title: form.product_title.trim(),
        product_description: form.product_description.trim(),
        hs_code: form.hs_code.trim(),
        industry_category: form.industry_category,
        quantity: Number(form.quantity),
        unit: form.unit,
        quality_specs: form.quality_specs.trim(),
        incoterm: form.incoterm,
        destination_port: form.destination_port.trim(),
        destination_country: form.destination_country.trim(),
        delivery_timeline: form.delivery_timeline.trim(),
        target_price: Number(form.target_price),
      });
      if (error) throw error;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["my-needs"] }),
        queryClient.invalidateQueries({ queryKey: ["buyer-requirements"] }),
        queryClient.invalidateQueries({ queryKey: ["overview"] }),
        queryClient.invalidateQueries({ queryKey: ["live-rfqs"] }),
      ]);
      toast.success("Requirement published to verified Indian exporters!");
      navigate({ to: "/my-needs" });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not publish the RFQ";
      toast.error(msg);
      if (msg.toLowerCase().includes("complete your profile")) {
        setCompleteProfileOpen(true);
      }
    } finally {
      setBusy(false);
    }
  }

  if (profile?.role === "supplier") {
    return (
      <div className="surface p-8 rounded-2xl border border-border space-y-4 max-w-xl mx-auto text-center my-6">
        <div className="size-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto">
          <Inbox className="size-6" />
        </div>
        <h2 className="font-display text-xl font-bold">Exporter / Supplier Account</h2>
        <p className="text-sm text-muted-foreground">
          Buying requirements are posted by international importers. As an Indian exporter, you can review live buying requirements and submit your price quotations in the Live RFQs portal.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Button asChild className="gap-2">
            <Link to="/live-rfqs">
              <Inbox className="size-4" />
              <span>Browse Live Requirements</span>
            </Link>
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              if (window.history.length > 1) {
                window.history.back();
              } else {
                navigate({ to: "/workspace" });
              }
            }}
          >
            ← Back
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-6">
      {/* Top back navigation button */}
      <div>
        <button
          type="button"
          onClick={() => {
            if (window.history.length > 1) {
              window.history.back();
            } else {
              navigate({ to: "/my-needs" });
            }
          }}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors py-1.5 px-3 rounded-lg bg-muted/60 hover:bg-muted cursor-pointer"
        >
          <ArrowLeft className="size-3.5" />
          <span>Back to My Posted Requirements</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2 border-b border-border/60">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-semibold mb-2">
            <Sparkles className="size-3.5" />
            <span>New Requirement</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Post a Requirement
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Your company stays masked until you shortlist a quote. Decisions close 7 days after posting.
          </p>
        </div>
        <Button asChild variant="outline" size="sm" className="gap-2 shrink-0">
          <Link to="/my-needs">
            <FileText className="size-4" />
            <span>View My Requirements</span>
          </Link>
        </Button>
      </div>

      {profile?.role === "buyer" && (
        <div className="rounded-xl border border-amber-500/35 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent p-3.5 flex items-start gap-3 text-xs shadow-2xs">
          <div className="flex size-7 items-center justify-center rounded-lg bg-amber-500 text-slate-950 shrink-0 mt-0.5 shadow-2xs">
            <ShieldCheck className="size-4" />
          </div>
          <div className="space-y-0.5">
            <span className="font-bold text-foreground">Why Get the Gold Shield Badge?</span>
            <p className="text-muted-foreground text-[11px] leading-relaxed">
              Buyers who publish 3+ requirements activate the official <strong>Gold Shield</strong> badge — granting your RFQs <strong>top quotation priority</strong>, <strong>3x faster manufacturer responses</strong>, and <strong>preferential wholesale FOB pricing</strong>.
            </p>
          </div>
        </div>
      )}

      {completeness && !completeness.isComplete && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300">
            <AlertCircle className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              Profile completion required: Your profile is {completeness.percentage}% complete. Please complete your profile details (including Company Registration Number) before submitting requirements.
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setCompleteProfileOpen(true)}
            className="h-7 text-xs border-amber-500/40 text-amber-600 dark:text-amber-400 hover:bg-amber-500/15"
          >
            Complete Profile
          </Button>
        </div>
      )}

      <form onSubmit={submit} className="surface space-y-5 p-6 rounded-xl border border-border/70">
        <div className="space-y-2">
          <Label htmlFor="title">
            Product title <span className="text-destructive">*</span>
          </Label>
          <Input
            id="title"
            value={form.product_title}
            onChange={(e) => set("product_title", e.target.value)}
            placeholder="Glazed porcelain floor tiles 600x600"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="desc">
            Description & Application <span className="text-destructive">*</span>
          </Label>
          <Textarea
            id="desc"
            value={form.product_description}
            onChange={(e) => set("product_description", e.target.value)}
            rows={3}
            placeholder="Provide specific sizing, packaging preferences, and quality criteria..."
            required
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="hs">
              HS code <span className="text-destructive">*</span>
            </Label>
            <Input
              id="hs"
              value={form.hs_code}
              onChange={(e) => set("hs_code", e.target.value)}
              placeholder="e.g. 6907.21"
              required
            />
          </div>
          <Select
            id="cat"
            label="Industry *"
            value={form.industry_category}
            onChange={(v) => set("industry_category", v)}
            options={INDUSTRIES}
          />
          <div className="space-y-2">
            <Label htmlFor="qty">
              Quantity <span className="text-destructive">*</span>
            </Label>
            <Input
              id="qty"
              type="number"
              min="1"
              step="any"
              value={form.quantity}
              onChange={(e) => set("quantity", e.target.value)}
              required
            />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Select
            id="unit"
            label="Unit *"
            value={form.unit}
            onChange={(v) => set("unit", v)}
            options={UNITS}
          />
          <Select
            id="inco"
            label="Incoterm *"
            value={form.incoterm}
            onChange={(v) => set("incoterm", v)}
            options={INCOTERMS}
          />
          <div className="space-y-2">
            <Label htmlFor="target">
              Target price (USD) <span className="text-destructive">*</span>
            </Label>
            <Input
              id="target"
              type="number"
              min="1"
              step="any"
              value={form.target_price}
              onChange={(e) => set("target_price", e.target.value)}
              placeholder="e.g. 1500"
              required
            />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="port">
              Destination port <span className="text-destructive">*</span>
            </Label>
            <Input
              id="port"
              value={form.destination_port}
              onChange={(e) => set("destination_port", e.target.value)}
              placeholder="Jebel Ali, Dubai / Alexandria"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="country">
              Destination country <span className="text-destructive">*</span>
            </Label>
            <Input
              id="country"
              value={form.destination_country}
              onChange={(e) => set("destination_country", e.target.value)}
              placeholder="United Arab Emirates / Egypt / Saudi Arabia"
              required
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="timeline">
            Delivery Timeline <span className="text-destructive">*</span>
          </Label>
          <Input
            id="timeline"
            value={form.delivery_timeline}
            onChange={(e) => set("delivery_timeline", e.target.value)}
            placeholder="e.g. Within 30 days"
            required
          />
          <div className="flex flex-wrap gap-1.5 pt-1">
            {TIMELINE_PRESETS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => set("delivery_timeline", t)}
                className={cn(
                  "text-[11px] px-2.5 py-1 rounded-md border transition-all cursor-pointer",
                  form.delivery_timeline === t
                    ? "bg-primary text-primary-foreground border-primary font-medium shadow-xs"
                    : "bg-background text-muted-foreground hover:text-foreground border-border"
                )}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="specs">
            Quality specifications <span className="text-destructive">*</span>
          </Label>
          <Textarea
            id="specs"
            value={form.quality_specs}
            onChange={(e) => set("quality_specs", e.target.value)}
            rows={2}
            placeholder="Water absorption <0.5%, SASO Saber certificate required"
            required
          />
        </div>
        <div className="flex items-center gap-3 pt-2">
          <Button type="submit" size="lg" disabled={busy} className="gap-2">
            <Send className="size-4" />
            <span>{busy ? "Publishing…" : "Publish RFQ"}</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="lg"
            onClick={() => {
              if (window.history.length > 1) {
                window.history.back();
              } else {
                navigate({ to: "/my-needs" });
              }
            }}
          >
            Cancel
          </Button>
        </div>
      </form>

      <CompleteProfileModal
        open={completeProfileOpen}
        onOpenChange={setCompleteProfileOpen}
        profile={profile}
      />
    </div>
  );
}

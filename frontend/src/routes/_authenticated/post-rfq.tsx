import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { djangoApi } from "@/lib/api";
import { useProfile } from "@/lib/auth";
import { INCOTERMS, UNITS, INDUSTRIES } from "@/lib/aaba";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
        <SelectTrigger id={id} className="h-10 w-full bg-card">
          <SelectValue placeholder={label} />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o} value={o}>
              {o}
            </SelectItem>
          ))}
        </SelectContent>
      </UiSelect>
    </div>
  );
}

function PostRfq() {
  const { data: profile } = useProfile();
  const navigate = useNavigate();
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
    target_price: "",
  });
  const [busy, setBusy] = useState(false);

  function set(key: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setBusy(true);
    try {
      const { error } = await djangoApi.from("rfq_requests").insert({
        buyer_id: profile.id,
        product_title: form.product_title,
        product_description: form.product_description,
        hs_code: form.hs_code,
        industry_category: form.industry_category,
        quantity: Number(form.quantity),
        unit: form.unit,
        quality_specs: form.quality_specs,
        incoterm: form.incoterm,
        destination_port: form.destination_port,
        destination_country: form.destination_country,
        target_price: form.target_price ? Number(form.target_price) : null,
      });
      if (error) throw error;
      toast.success("RFQ published to verified exporters");
      navigate({ to: "/my-needs" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not publish the RFQ");
    } finally {
      setBusy(false);
    }
  }

  if (profile?.role === "supplier") {
    return (
      <p className="text-sm text-muted-foreground">
        RFQs are posted by importers. Head to Live RFQs to quote on open demand.
      </p>
    );
  }

  return (
    <div className="max-w-3xl">
      <h1 className="font-display text-3xl font-bold">Post a requirement</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Your company stays masked until you shortlist a quote. Decisions close 7 days after posting.
      </p>

      <form onSubmit={submit} className="surface mt-8 space-y-5 p-6">
        <div className="space-y-2">
          <Label htmlFor="title">Product title</Label>
          <Input
            id="title"
            value={form.product_title}
            onChange={(e) => set("product_title", e.target.value)}
            placeholder="Glazed porcelain floor tiles 600x600"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="desc">Description</Label>
          <Textarea
            id="desc"
            value={form.product_description}
            onChange={(e) => set("product_description", e.target.value)}
            rows={3}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="hs">HS code</Label>
            <Input id="hs" value={form.hs_code} onChange={(e) => set("hs_code", e.target.value)} />
          </div>
          <Select
            id="cat"
            label="Industry"
            value={form.industry_category}
            onChange={(v) => set("industry_category", v)}
            options={INDUSTRIES}
          />
          <div className="space-y-2">
            <Label htmlFor="qty">Quantity</Label>
            <Input
              id="qty"
              type="number"
              min="1"
              step="any"
              value={form.quantity}
              onChange={(e) => set("quantity", e.target.value)}
            />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Select
            id="unit"
            label="Unit"
            value={form.unit}
            onChange={(v) => set("unit", v)}
            options={UNITS}
          />
          <Select
            id="inco"
            label="Incoterm"
            value={form.incoterm}
            onChange={(v) => set("incoterm", v)}
            options={INCOTERMS}
          />
          <div className="space-y-2">
            <Label htmlFor="target">Target price (USD)</Label>
            <Input
              id="target"
              type="number"
              step="any"
              value={form.target_price}
              onChange={(e) => set("target_price", e.target.value)}
            />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="port">Destination port</Label>
            <Input
              id="port"
              value={form.destination_port}
              onChange={(e) => set("destination_port", e.target.value)}
              placeholder="Jebel Ali"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="country">Destination country</Label>
            <Input
              id="country"
              value={form.destination_country}
              onChange={(e) => set("destination_country", e.target.value)}
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="specs">Quality specifications</Label>
          <Textarea
            id="specs"
            value={form.quality_specs}
            onChange={(e) => set("quality_specs", e.target.value)}
            rows={2}
            placeholder="Water absorption <0.5%, SASO Saber certificate required"
          />
        </div>
        <Button type="submit" size="lg" disabled={busy}>
          {busy ? "Publishing…" : "Publish RFQ"}
        </Button>
      </form>
    </div>
  );
}

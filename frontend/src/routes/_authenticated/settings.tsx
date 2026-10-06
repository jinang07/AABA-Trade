import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { djangoApi } from "@/lib/api";
import { useProfile } from "@/lib/auth";
import { money, UNITS, INDUSTRIES } from "@/lib/aaba";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Building2, PackagePlus, Headphones, Phone, MessageSquare } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Settings — AABA" },
      { name: "description", content: "Manage your company profile and product catalog." },
      { property: "og:title", content: "Settings — AABA" },
      { property: "og:description", content: "Manage your company profile and product catalog." },
    ],
  }),
  component: Settings,
});

const list = (s: string) =>
  s
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

type SettingsTab = "profile" | "product" | "support";

function Settings() {
  const { data: profile } = useProfile();
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");
  const [f, setF] = useState({
    company_name: "",
    contact_name: "",
    phone: "",
    whatsapp: "",
    city: "",
    country: "",
    about: "",
    industries: "",
    certs: "",
    ports: "",
  });

  useEffect(() => {
    if (!profile) return;
    const isSup = profile.role === "supplier";
    setF({
      company_name: profile.company_name,
      contact_name: profile.contact_name ?? "",
      phone: profile.phone ?? "",
      whatsapp: profile.whatsapp ?? "",
      city: profile.city ?? "",
      country: profile.country ?? "",
      about: profile.about ?? "",
      industries: profile.industry_categories.join(", "),
      certs: profile.certifications.join(", "),
      ports: (isSup ? profile.export_ports : profile.destination_ports).join(", "),
    });
  }, [profile]);

  if (!profile) return null;
  const isSupplier = profile.role === "supplier";

  const tabs = [
    { id: "profile" as const, label: "Profile", icon: Building2 },
    ...(isSupplier ? [{ id: "product" as const, label: "Add Product", icon: PackagePlus }] : []),
    { id: "support" as const, label: "Help and Support", icon: Headphones },
  ];

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await djangoApi
      .from("profiles")
      .update({
        company_name: f.company_name,
        contact_name: f.contact_name || null,
        phone: f.phone || null,
        whatsapp: f.whatsapp || null,
        city: f.city || null,
        country: f.country || null,
        about: f.about || null,
        industry_categories: list(f.industries),
        certifications: list(f.certs),
        ...(isSupplier ? { export_ports: list(f.ports) } : { destination_ports: list(f.ports) }),
      })
      .eq("id", profile!.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    qc.invalidateQueries({ queryKey: ["profile"] });
    toast.success("Profile saved");
  }

  const field = (k: keyof typeof f, label: string) => (
    <div className="space-y-2">
      <Label htmlFor={k}>{label}</Label>
      <Input id={k} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </div>
  );

  return (
    <div className="max-w-4xl space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          {isSupplier
            ? "Manage your company profile, export products catalog, and access support."
            : "Manage your company profile and account preferences."}
        </p>
      </div>

      {/* Action / View Switching Buttons */}
      <div className="flex flex-wrap items-center gap-2.5 border-b border-border pb-4">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <Button
              key={tab.id}
              type="button"
              variant={isActive ? "default" : "outline"}
              onClick={() => setActiveTab(tab.id)}
              className="gap-2 cursor-pointer"
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </Button>
          );
        })}
      </div>

      {/* Profile Section */}
      {activeTab === "profile" && (
        <form onSubmit={save} className="surface space-y-4 p-6">
          <div className="border-b border-border pb-3">
            <h2 className="font-display text-xl font-bold">Company profile</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Update details about your enterprise and contact channels.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {field("company_name", "Company name")}
            {field("contact_name", "Contact person")}
            {field("phone", "Phone")}
            {field("whatsapp", "WhatsApp")}
            {field("city", "City")}
            {field("country", "Country")}
            {field("industries", "Industries (comma separated)")}
            {field("certs", "Certifications (comma separated)")}
            {field("ports", isSupplier ? "Export ports" : "Destination ports")}
          </div>
          <div className="space-y-2">
            <Label htmlFor="about">About</Label>
            <Textarea
              id="about"
              value={f.about}
              onChange={(e) => setF({ ...f, about: e.target.value })}
            />
          </div>
          <Button type="submit">Save profile</Button>
        </form>
      )}

      {/* Add Product Section */}
      {activeTab === "product" && isSupplier && <Catalog supplierId={profile.id} />}

      {/* Help and Support Section */}
      {activeTab === "support" && <HelpAndSupport />}
    </div>
  );
}

function HelpAndSupport() {
  return (
    <section className="surface p-6 sm:p-8 space-y-6">
      <div className="border-b border-border pb-4">
        <h2 className="font-display text-xl font-bold">Help and Support</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Have queries or need immediate support? Get in touch with us.
        </p>
      </div>

      <div className="rounded-xl border border-border bg-card/60 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Phone className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <p className="text-xl font-bold tracking-tight text-foreground">contact 9316804404</p>
            <p className="text-xs text-muted-foreground">Customer Support & Trade Helpdesk</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href="tel:9316804404"
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs"
          >
            <Phone className="h-4 w-4" />
            <span>Call</span>
          </a>
          <a
            href="https://wa.me/919316804404"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-muted/80 transition-colors shadow-xs"
          >
            <MessageSquare className="h-4 w-4 text-emerald-500" />
            <span>WhatsApp</span>
          </a>
        </div>
      </div>
    </section>
  );
}

function Catalog({ supplierId }: { supplierId: string }) {
  const qc = useQueryClient();
  const [p, setP] = useState({
    name: "",
    hs: "",
    category: INDUSTRIES[0] as string,
    moq: "",
    unit: "MT",
    price: "",
  });
  const { data = [] } = useQuery({
    queryKey: ["catalog", supplierId],
    queryFn: async () => {
      const { data, error } = await djangoApi
        .from("supplier_catalog")
        .select("*")
        .eq("supplier_id", supplierId)
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!p.name.trim()) return;
    const { error } = await djangoApi.from("supplier_catalog").insert({
      supplier_id: supplierId,
      product_name: p.name.trim(),
      hs_code: p.hs || null,
      category: p.category,
      moq: p.moq ? Number(p.moq) : null,
      unit: p.unit,
      indicative_price: p.price ? Number(p.price) : null,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    setP({ ...p, name: "", hs: "", moq: "", price: "" });
    qc.invalidateQueries({ queryKey: ["catalog", supplierId] });
    toast.success("Product added");
  }

  async function remove(id: string) {
    await djangoApi.from("supplier_catalog").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["catalog", supplierId] });
  }

  const sel = "h-10 w-full rounded-md border border-input bg-card px-3 text-sm";
  return (
    <section className="surface p-6 space-y-6">
      <div className="border-b border-border pb-4">
        <h2 className="font-display text-xl font-bold">Add Product</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Add new products and manage your active catalog for prospective buyers.
        </p>
      </div>

      <div className="space-y-3">
        <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">
          New Product Details
        </h3>
        <form
          onSubmit={add}
          className="grid gap-3 sm:grid-cols-3 rounded-xl border border-border/70 bg-muted/20 p-4"
        >
          <Input
            placeholder="Product name *"
            value={p.name}
            onChange={(e) => setP({ ...p, name: e.target.value })}
            required
          />
          <Input
            placeholder="HS code"
            value={p.hs}
            onChange={(e) => setP({ ...p, hs: e.target.value })}
          />
          <Select value={p.category} onValueChange={(val) => setP({ ...p, category: val })}>
            <SelectTrigger className="h-10 w-full bg-card">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              {INDUSTRIES.map((i) => (
                <SelectItem key={i} value={i}>
                  {i}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            type="number"
            placeholder="MOQ (Min Order Qty)"
            value={p.moq}
            onChange={(e) => setP({ ...p, moq: e.target.value })}
          />
          <Select value={p.unit} onValueChange={(val) => setP({ ...p, unit: val })}>
            <SelectTrigger className="h-10 w-full bg-card">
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
          <Input
            type="number"
            placeholder="Indicative price (USD)"
            value={p.price}
            onChange={(e) => setP({ ...p, price: e.target.value })}
          />
          <Button type="submit" variant="default" className="sm:col-span-3">
            Add product
          </Button>
        </form>
      </div>

      <div className="space-y-3 pt-2">
        <h3 className="text-sm font-semibold text-foreground">Your Products ({data.length})</h3>
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {data.map((c) => (
            <li key={c.id} className="flex items-center justify-between p-3.5 text-sm">
              <span>
                <b className="text-foreground">{c.product_name}</b>
                <span className="text-muted-foreground">
                  {" "}
                  · {c.category} · HS {c.hs_code ?? "—"} · MOQ {c.moq ?? "—"} {c.unit} ·{" "}
                  {money(c.indicative_price, c.currency)}
                </span>
              </span>
              <Button
                size="sm"
                variant="ghost"
                className="text-destructive hover:text-destructive"
                onClick={() => remove(c.id)}
              >
                Remove
              </Button>
            </li>
          ))}
          {data.length === 0 && (
            <li className="p-6 text-center text-sm text-muted-foreground">
              No products yet. Use the form above to add your first product.
            </li>
          )}
        </ul>
      </div>
    </section>
  );
}

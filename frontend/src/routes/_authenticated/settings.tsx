import { createFileRoute, useNavigate } from "@tanstack/react-router";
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
import { Building2, PackagePlus, Headphones, Phone, MessageSquare, ImagePlus, X, ZoomIn, Pencil, AlertCircle, Layers, Check, FileCheck2, CreditCard, Plus, Bell, BellRing, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { requestPushPermissionAndRegister, getPushPermissionStatus } from "@/lib/push-notifications";
import { Capacitor } from "@capacitor/core";
import { useRef } from "react";
import { ImageZoomModal } from "@/components/aaba/ImageZoomModal";
import { EditProductModal } from "@/components/aaba/EditProductModal";
import type { SupplierCatalog } from "@/lib/django-types";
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

type SettingsTab = "profile" | "product" | "notifications" | "support";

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
    company_registration_number: "",
    gst_number: "",
    pan_number: "",
    certs: "",
    ports: "",
  });
  const [selectedIndustries, setSelectedIndustries] = useState<string[]>([]);
  const [customIndustry, setCustomIndustry] = useState("");
  const [pushStatus, setPushStatus] = useState<"granted" | "denied" | "prompt">("prompt");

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
      company_registration_number: profile.company_registration_number ?? (!isSup ? profile.gst_number : "") ?? "",
      gst_number: profile.gst_number ?? "",
      pan_number: profile.pan_number ?? "",
      certs: (profile.certifications ?? []).join(", "),
      ports: ((isSup ? profile.export_ports : profile.destination_ports) ?? []).join(", "),
    });
    setSelectedIndustries(profile.industry_categories ?? []);

    if (Capacitor.isNativePlatform()) {
      getPushPermissionStatus().then(setPushStatus);
    }
  }, [profile]);

  if (!profile) return null;
  const isSupplier = profile.role === "supplier";

  const toggleIndustry = (ind: string) => {
    setSelectedIndustries((prev) =>
      prev.includes(ind) ? prev.filter((i) => i !== ind) : [...prev, ind]
    );
  };

  const addCustomIndustry = () => {
    const val = customIndustry.trim();
    if (!val) return;
    if (!selectedIndustries.some((i) => i.toLowerCase() === val.toLowerCase())) {
      setSelectedIndustries((prev) => [...prev, val]);
    }
    setCustomIndustry("");
  };

  const handleEnablePush = async () => {
    const granted = await requestPushPermissionAndRegister();
    if (granted) {
      setPushStatus("granted");
      toast.success("Push notifications enabled on this device!");
    } else {
      toast.error("Notification permission was denied. Please allow notifications in device settings.");
    }
  };

  const tabs = [
    { id: "profile" as const, label: "Profile", icon: Building2 },
    ...(isSupplier ? [{ id: "product" as const, label: "Add Product", icon: PackagePlus }] : []),
    { id: "notifications" as const, label: "Push Alerts", icon: Bell },
    { id: "support" as const, label: "Help and Support", icon: Headphones },
  ];

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const finalIndustries = selectedIndustries.filter((i) => i !== "Others");
    if (selectedIndustries.includes("Others") && customIndustry.trim()) {
      if (!finalIndustries.some((i) => i.toLowerCase() === customIndustry.trim().toLowerCase())) {
        finalIndustries.push(customIndustry.trim());
      }
    }
    const payload = {
      company_name: f.company_name.trim(),
      contact_name: f.contact_name?.trim() || "",
      phone: f.phone?.trim() || "",
      whatsapp: f.whatsapp?.trim() || "",
      city: f.city?.trim() || "",
      country: f.country?.trim() || "",
      about: f.about?.trim() || "",
      company_registration_number: f.company_registration_number?.trim() || "",
      // Save CR in gst_number for buyers as backward-compatible fallback for remote production server
      gst_number: isSupplier ? f.gst_number?.trim() || "" : f.company_registration_number?.trim() || "",
      pan_number: isSupplier ? f.pan_number?.trim() || "" : "",
      industry_categories: finalIndustries.length > 0 ? finalIndustries : selectedIndustries,
      certifications: list(f.certs),
      ...(isSupplier ? { export_ports: list(f.ports) } : { destination_ports: list(f.ports) }),
    };

    const { data: updated, error } = await djangoApi
      .from("profiles")
      .update(payload)
      .eq("id", profile!.id);

    if (error) {
      toast.error(error.message);
      return;
    }

    if (typeof window !== "undefined") {
      const merged = { ...profile, ...payload, ...(updated || {}) };
      localStorage.setItem("aaba_django_profile", JSON.stringify(merged));
    }

    qc.setQueryData(["profile"], (old: any) => ({
      ...old,
      ...payload,
      ...(updated || {}),
    }));

    await qc.invalidateQueries({ queryKey: ["profile"] });
    toast.success("Profile saved successfully");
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
            {field("certs", "Certifications (comma separated)")}
            {field("ports", isSupplier ? "Export ports" : "Destination ports")}
          </div>

          {/* Supplier Tax & Compliance (GST & PAN Number) */}
          {isSupplier ? (
            <div className="space-y-3 rounded-xl border border-primary/20 bg-primary/5 p-4">
              <div>
                <h3 className="text-sm font-semibold flex items-center gap-2 text-foreground">
                  <FileCheck2 className="h-4 w-4 text-primary" />
                  Tax & Business Compliance Details
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Indian GST & PAN details for export customs, ICEGATE verification, and invoice billing.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="gst_number" className="flex items-center gap-1.5">
                    <CreditCard className="h-3.5 w-3.5 text-muted-foreground" />
                    GST Number (15 digits)
                  </Label>
                  <Input
                    id="gst_number"
                    placeholder="e.g. 24AAAAA0000A1Z5"
                    value={f.gst_number}
                    onChange={(e) => setF({ ...f, gst_number: e.target.value.toUpperCase() })}
                    className="font-mono uppercase bg-background"
                    maxLength={15}
                  />
                  <p className="text-[11px] text-muted-foreground">Required for cross-border export billing & GST refunds.</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pan_number" className="flex items-center gap-1.5">
                    <CreditCard className="h-3.5 w-3.5 text-muted-foreground" />
                    PAN Card Number (10 digits)
                  </Label>
                  <Input
                    id="pan_number"
                    placeholder="e.g. ABCDE1234F"
                    value={f.pan_number}
                    onChange={(e) => setF({ ...f, pan_number: e.target.value.toUpperCase() })}
                    className="font-mono uppercase bg-background"
                    maxLength={10}
                  />
                  <p className="text-[11px] text-muted-foreground">Required for inward remittances & ICEGATE verification.</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-primary/20 bg-primary/5 p-4">
              <div>
                <h3 className="text-sm font-semibold flex items-center gap-2 text-foreground">
                  <FileCheck2 className="h-4 w-4 text-primary" />
                  Company Registration & Verification (Mandatory)
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Commercial Registration (CR) or Business License Number for verified cross-border RFQ publishing.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="company_registration_number" className="flex items-center gap-1.5 font-medium">
                  <CreditCard className="h-3.5 w-3.5 text-muted-foreground" />
                  Company Registration Number (CR / Trade License) <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="company_registration_number"
                  placeholder="e.g. CR-1010293847, Reg-839210 or Commercial License No."
                  value={f.company_registration_number}
                  onChange={(e) => setF({ ...f, company_registration_number: e.target.value.toUpperCase() })}
                  className="font-mono uppercase bg-background"
                  required
                />
                <p className="text-[11px] text-muted-foreground">
                  Mandatory for verified importers. Required to post RFQs and connect with Indian manufacturers.
                </p>
              </div>
            </div>
          )}

          {/* Industry Categories Selection (matching account creation options) */}
          <div className="space-y-3 rounded-xl border border-border p-4 bg-card/50">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <Label className="text-sm font-semibold flex items-center gap-1.5">
                  <Layers className="h-4 w-4 text-primary" />
                  Industry Categories & Products Handled
                </Label>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Choose from the same industry categories as during account signup.
                </p>
              </div>
              <span className="text-xs font-medium text-muted-foreground bg-secondary px-2.5 py-0.5 rounded-full">
                {selectedIndustries.length} selected
              </span>
            </div>

            {/* Quick dropdown matching signup */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
              <div className="flex-1">
                <Select
                  value=""
                  onValueChange={(val) => {
                    if (!val) return;
                    if (val === "Others") {
                      if (!selectedIndustries.includes("Others")) {
                        setSelectedIndustries((prev) => [...prev, "Others"]);
                      }
                    } else {
                      toggleIndustry(val);
                    }
                  }}
                >
                  <SelectTrigger className="w-full bg-background">
                    <SelectValue placeholder="Add an industry from signup list..." />
                  </SelectTrigger>
                  <SelectContent>
                    {INDUSTRIES.map((ind) => (
                      <SelectItem key={ind} value={ind}>
                        {ind} {selectedIndustries.includes(ind) ? "✓ (Selected)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Clickable Industry Chips */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {INDUSTRIES.map((ind) => {
                const active = selectedIndustries.includes(ind);
                return (
                  <button
                    key={ind}
                    type="button"
                    onClick={() => toggleIndustry(ind)}
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-xs font-medium transition-all cursor-pointer border",
                      active
                        ? "border-primary bg-primary text-primary-foreground font-semibold shadow-2xs"
                        : "border-border bg-background text-foreground hover:bg-secondary"
                    )}
                  >
                    {active && <Check className="mr-1 inline h-3 w-3" />}
                    {ind}
                  </button>
                );
              })}

              {/* Custom industries */}
              {selectedIndustries
                .filter((i) => !(INDUSTRIES as readonly string[]).includes(i))
                .map((customInd) => (
                  <span
                    key={customInd}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold border border-primary bg-primary text-primary-foreground shadow-2xs"
                  >
                    <Check className="h-3 w-3 inline" />
                    <span>{customInd}</span>
                    <button
                      type="button"
                      onClick={() => setSelectedIndustries((prev) => prev.filter((i) => i !== customInd))}
                      className="ml-1 hover:opacity-80 cursor-pointer"
                      title="Remove"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
            </div>

            {/* Custom Industry Input */}
            {(selectedIndustries.includes("Others") || selectedIndustries.some((i) => !(INDUSTRIES as readonly string[]).includes(i))) && (
              <div className="space-y-1.5 pt-2 animate-in fade-in slide-in-from-top-1 duration-200">
                <Label htmlFor="custom_ind" className="text-xs font-semibold">
                  Specify Custom Industry Name
                </Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="custom_ind"
                    placeholder="e.g. Leather Goods, Solar Panels, Handicrafts..."
                    value={customIndustry}
                    onChange={(e) => setCustomIndustry(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addCustomIndustry();
                      }
                    }}
                    className="h-9 text-xs bg-background"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={addCustomIndustry}
                    disabled={!customIndustry.trim()}
                    className="cursor-pointer shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" />
                    Add
                  </Button>
                </div>
              </div>
            )}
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

      {/* Push Notifications Section */}
      {activeTab === "notifications" && (
        <section className="surface p-6 sm:p-8 space-y-6">
          <div className="border-b border-border pb-4">
            <h2 className="font-display text-xl font-bold flex items-center gap-2">
              <BellRing className="h-5 w-5 text-primary" />
              Push Notifications & Device Alerts
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              Receive real-time instant alerts for RFQ requests, quote handshakes, deal milestones, and messages.
            </p>
          </div>

          <div className="rounded-xl border border-border p-5 bg-card/60 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-semibold text-sm">Device Notification Status</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {pushStatus === "granted"
                    ? "✓ Push notifications are active on this device. You will receive heads-up alerts."
                    : pushStatus === "denied"
                    ? "✕ Notifications are currently blocked in your phone settings."
                    : "Push notifications have not been enabled yet on this device."}
                </p>
              </div>
              <Button
                type="button"
                onClick={handleEnablePush}
                variant={pushStatus === "granted" ? "secondary" : "default"}
                className="cursor-pointer gap-2 shrink-0"
              >
                <Bell className="h-4 w-4" />
                {pushStatus === "granted" ? "Re-sync Notification Token" : "Enable Push Notifications"}
              </Button>
            </div>
          </div>
        </section>
      )}

      {/* Help and Support Section */}
      {activeTab === "support" && <HelpAndSupport />}
    </div>
  );
}

function HelpAndSupport() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [deleting, setDeleting] = useState(false);

  async function handleDeleteAccount() {
    setDeleting(true);
    try {
      const { error } = await djangoApi.auth.deleteAccount();
      if (error) {
        toast.error(error.message || "Could not delete account. Please try again.");
        setDeleting(false);
        return;
      }
      qc.clear();
      toast.success("Your account has been permanently deleted.");
      navigate({ to: "/auth", search: { mode: "signin" } });
    } catch {
      toast.error("Failed to delete account. Please try again.");
      setDeleting(false);
    }
  }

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

      {/* Account Deletion (Required for App Store compliance) */}
      <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-foreground">Delete Account</h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Permanently delete your AABA Trade account, company profile, and associated data. This action cannot be undone.
          </p>
        </div>

        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={deleting}
              className="shrink-0 cursor-pointer"
            >
              <Trash2 className="h-4 w-4 mr-1.5" />
              {deleting ? "Deleting..." : "Delete Account"}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete your account permanently?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently remove your AABA Trade account, profile, and catalog data. You will be signed out immediately and this action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteAccount}
                disabled={deleting}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {deleting ? "Deleting..." : "Yes, Delete Account"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </section>
  );
}

function Catalog({ supplierId }: { supplierId: string }) {
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [p, setP] = useState({
    name: "",
    hs: "",
    category: INDUSTRIES[0] as string,
    customCategory: "",
    moq: "",
    unit: UNITS[0] || "MT",
    price: "",
    description: "",
  });
  const [photos, setPhotos] = useState<string[]>([]);
  const [editingProduct, setEditingProduct] = useState<SupplierCatalog | null>(null);
  const [zoomModalOpen, setZoomModalOpen] = useState(false);
  const [zoomInitialIndex, setZoomInitialIndex] = useState(0);
  const [saving, setSaving] = useState(false);

  const { data = [] } = useQuery({
    queryKey: ["catalog", supplierId],
    queryFn: async () => {
      const { data, error } = await djangoApi
        .from("supplier_catalog")
        .select("*")
        .eq("supplier_id", supplierId)
        .order("created_at");
      if (error) throw error;
      return (data as SupplierCatalog[]) ?? [];
    },
  });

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

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!p.name.trim()) {
      toast.error("Please enter a product title / name.");
      return;
    }

    setSaving(true);
    try {
      const chosenCategory =
        p.category === "Others" && p.customCategory.trim() ? p.customCategory.trim() : p.category;

      const { error } = await djangoApi.from("supplier_catalog").insert({
        supplier_id: supplierId,
        product_name: p.name.trim(),
        hs_code: p.hs ? p.hs.trim() : null,
        category: chosenCategory,
        moq: p.moq ? Number(p.moq) : null,
        unit: p.unit,
        indicative_price: p.price ? Number(p.price) : null,
        currency: "USD",
        description: p.description.trim() || null,
        images: photos,
      });

      if (error) {
        toast.error(error.message);
        return;
      }

      setP({
        name: "",
        hs: "",
        category: INDUSTRIES[0] as string,
        customCategory: "",
        moq: "",
        unit: UNITS[0] || "MT",
        price: "",
        description: "",
      });
      setPhotos([]);
      qc.invalidateQueries({ queryKey: ["catalog", supplierId] });
      toast.success("Product published to catalog successfully");
    } catch (err: any) {
      toast.error(err.message || "Failed to add product");
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    await djangoApi.from("supplier_catalog").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["catalog", supplierId] });
    toast.success("Product removed from catalog");
  }

  return (
    <section className="surface p-6 space-y-6">
      <div className="border-b border-border pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold flex items-center gap-2">
            <PackagePlus className="size-5 text-primary" />
            Add Product & Manage Catalog
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Publish products with high-resolution photos and export specifications for prospective global buyers.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20">
            {data.length} Products Active
          </span>
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider flex items-center gap-1.5">
          <Layers className="size-3.5 text-primary" /> New Product Details
        </h3>

        <form
          onSubmit={add}
          className="space-y-4 rounded-xl border border-border/80 bg-muted/20 p-4 sm:p-5"
        >
          {/* Section 1: Basic Product Information */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="cat_prod_name" className="text-xs font-semibold">
                Product Title / Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="cat_prod_name"
                placeholder="e.g. Organic Basmati Rice 1121 Sella"
                value={p.name}
                onChange={(e) => setP({ ...p, name: e.target.value })}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cat_prod_category" className="text-xs font-semibold">
                Industry Category <span className="text-destructive">*</span>
              </Label>
              <Select value={p.category} onValueChange={(val) => setP({ ...p, category: val })}>
                <SelectTrigger id="cat_prod_category" className="h-10 w-full bg-card">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  {INDUSTRIES.map((i) => (
                    <SelectItem key={i} value={i}>
                      {i}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cat_prod_hs" className="text-xs font-semibold">
                HS Code (6-8 digits)
              </Label>
              <Input
                id="cat_prod_hs"
                placeholder="e.g. 100630"
                value={p.hs}
                onChange={(e) => setP({ ...p, hs: e.target.value })}
              />
            </div>

            {p.category === "Others" && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="cat_custom_category" className="text-xs font-semibold">
                  Specify Custom Industry <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="cat_custom_category"
                  placeholder="Enter industry name"
                  value={p.customCategory}
                  onChange={(e) => setP({ ...p, customCategory: e.target.value })}
                  required={p.category === "Others"}
                />
              </div>
            )}
          </div>

          {/* Section 2: Order Terms (MOQ & Pricing) */}
          <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 pt-1">
            <div className="space-y-1.5 col-span-1">
              <Label htmlFor="cat_prod_moq" className="text-xs font-semibold">
                MOQ (Min Order Qty)
              </Label>
              <Input
                id="cat_prod_moq"
                type="number"
                min={1}
                placeholder="e.g. 100"
                value={p.moq}
                onChange={(e) => setP({ ...p, moq: e.target.value })}
              />
            </div>

            <div className="space-y-1.5 col-span-1">
              <Label htmlFor="cat_prod_unit" className="text-xs font-semibold">
                Unit of Measure
              </Label>
              <Select value={p.unit} onValueChange={(val) => setP({ ...p, unit: val as any })}>
                <SelectTrigger id="cat_prod_unit" className="h-10 w-full bg-card">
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
              <Label htmlFor="cat_prod_price" className="text-xs font-semibold">
                Indicative Price ($ USD / {p.unit || "unit"})
              </Label>
              <Input
                id="cat_prod_price"
                type="number"
                step="any"
                min={0}
                placeholder={`e.g. 50 per ${p.unit || "unit"}`}
                value={p.price}
                onChange={(e) => setP({ ...p, price: e.target.value })}
              />
            </div>
          </div>

          {/* Section 3: Adding Photo Section (Min 1, Max 3) */}
          <div className="space-y-2 pt-2 border-t border-border/60">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold flex items-center gap-1.5">
                <ImagePlus className="h-4 w-4 text-primary" /> Product Photos (Min 1, Max 3){" "}
                <span className="text-destructive">*</span>
              </Label>
              <span className="text-xs font-mono font-semibold text-muted-foreground">
                {photos.length} / 3 Photos
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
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
                    src={imgUrl}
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
                  className="flex aspect-square flex-col items-center justify-center rounded-xl border-2 border-dashed border-border/80 bg-card p-2 text-center transition-all hover:border-primary hover:bg-primary/5 cursor-pointer"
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
                Upload at least 1 product photograph to showcase your product in the catalog.
              </p>
            )}
          </div>

          {/* Section 4: Additional Details & Export Specifications */}
          <div className="space-y-1.5 pt-2 border-t border-border/60">
            <Label htmlFor="cat_prod_desc" className="text-xs font-semibold">
              Additional Details & Export Specifications
            </Label>
            <Textarea
              id="cat_prod_desc"
              rows={3}
              placeholder="Provide technical specifications, packaging standards, certifications (CE/ISO/SASO), grades, or dimensions…"
              value={p.description}
              onChange={(e) => setP({ ...p, description: e.target.value })}
              className="text-xs leading-relaxed"
            />
          </div>

          <Button
            type="submit"
            disabled={saving || photos.length === 0}
            className="w-full text-xs font-bold gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer shadow-sm"
          >
            {saving ? "Publishing Product…" : (
              <>
                <PackagePlus className="size-4" />
                Publish Product to Catalog
              </>
            )}
          </Button>
        </form>
      </div>

      <div className="space-y-3 pt-2">
        <h3 className="text-sm font-semibold text-foreground">Your Products ({data.length})</h3>
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {data.map((c) => {
            const hasThumb = Boolean(c.images && c.images.length > 0);
            return (
              <li key={c.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 gap-3 text-sm">
                <div className="flex items-center gap-3 min-w-0">
                  {hasThumb ? (
                    <div
                      className="size-12 rounded-lg overflow-hidden border border-border shrink-0 bg-muted/20 cursor-pointer"
                      onClick={() => {
                        setEditingProduct(c);
                      }}
                    >
                      <img src={c.images![0]} alt={c.product_name} className="size-full object-cover" />
                    </div>
                  ) : (
                    <div className="size-12 rounded-lg border border-border/60 bg-muted/30 flex items-center justify-center shrink-0 text-muted-foreground">
                      <PackagePlus className="size-5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="font-bold text-foreground truncate">{c.product_name}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {c.category} · HS {c.hs_code ?? "—"} · MOQ {c.moq ?? "—"} {c.unit} ·{" "}
                      {money(c.indicative_price, c.currency)}
                    </p>
                    {c.description && (
                      <p className="text-[11px] text-muted-foreground/80 line-clamp-1 mt-0.5">
                        {c.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs gap-1 cursor-pointer"
                    onClick={() => setEditingProduct(c)}
                  >
                    <Pencil className="size-3" />
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-8 text-xs text-destructive hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                    onClick={() => remove(c.id)}
                  >
                    Remove
                  </Button>
                </div>
              </li>
            );
          })}
          {data.length === 0 && (
            <li className="p-6 text-center text-sm text-muted-foreground">
              No products yet. Use the form above to add your first product.
            </li>
          )}
        </ul>
      </div>

      {/* Image Zoom Modal */}
      <ImageZoomModal
        open={zoomModalOpen}
        onOpenChange={setZoomModalOpen}
        images={photos}
        initialIndex={zoomInitialIndex}
        title={p.name || "Product Photo"}
      />

      {/* Edit Product Modal */}
      {editingProduct && (
        <EditProductModal
          open={Boolean(editingProduct)}
          onOpenChange={(open) => {
            if (!open) setEditingProduct(null);
          }}
          product={editingProduct}
          supplierId={supplierId}
          onSuccess={() => {
            setEditingProduct(null);
            qc.invalidateQueries({ queryKey: ["catalog", supplierId] });
          }}
        />
      )}
    </section>
  );
}

import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { djangoApi } from "@/lib/api";
import type { Profile } from "@/lib/django-types";
import {
  INDUSTRIES,
  COMMON_EXPORT_PORTS,
  COMMON_DESTINATION_PORTS,
  getProfileCompleteness,
} from "@/lib/aaba";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Building2,
  ShieldCheck,
  Check,
  AlertCircle,
  Phone,
  MessageSquare,
  Globe,
  MapPin,
  Anchor,
  Layers,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface CompleteProfileModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profile: Profile;
  onSuccess?: () => void;
}

export function CompleteProfileModal({
  open,
  onOpenChange,
  profile,
  onSuccess,
}: CompleteProfileModalProps) {
  const queryClient = useQueryClient();
  const isSupplier = profile.role === "supplier";

  const [companyName, setCompanyName] = useState("");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [about, setAbout] = useState("");
  const [selectedIndustries, setSelectedIndustries] = useState<string[]>([]);
  const [selectedPorts, setSelectedPorts] = useState<string[]>([]);
  const [customPort, setCustomPort] = useState("");
  const [saving, setSaving] = useState(false);

  // Sync state whenever profile changes or modal opens
  useEffect(() => {
    if (!profile) return;
    setCompanyName(profile.company_name || "");
    setContactName(profile.contact_name || "");
    setPhone(profile.phone || "");
    setWhatsapp(profile.whatsapp || "");
    setCountry(profile.country || "");
    setCity(profile.city || "");
    setAbout(profile.about || "");
    setSelectedIndustries(profile.industry_categories || []);
    setSelectedPorts(
      (isSupplier ? profile.export_ports : profile.destination_ports) || [],
    );
  }, [profile, isSupplier, open]);

  // Live calculation of preview completeness
  const previewProfile: Profile = {
    ...profile,
    company_name: companyName,
    contact_name: contactName,
    phone,
    whatsapp,
    country,
    city,
    about,
    industry_categories: selectedIndustries,
    export_ports: isSupplier ? selectedPorts : [],
    destination_ports: !isSupplier ? selectedPorts : [],
  };

  const completeness = getProfileCompleteness(previewProfile);

  const toggleIndustry = (ind: string) => {
    setSelectedIndustries((prev) =>
      prev.includes(ind) ? prev.filter((i) => i !== ind) : [...prev, ind],
    );
  };

  const togglePort = (port: string) => {
    setSelectedPorts((prev) =>
      prev.includes(port) ? prev.filter((p) => p !== port) : [...prev, port],
    );
  };

  const addCustomPort = () => {
    const trimmed = customPort.trim();
    if (!trimmed) return;
    if (!selectedPorts.includes(trimmed)) {
      setSelectedPorts((prev) => [...prev, trimmed]);
    }
    setCustomPort("");
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!companyName.trim()) {
      toast.error("Please enter your company name.");
      return;
    }
    if (!contactName.trim()) {
      toast.error("Please enter the contact person's name.");
      return;
    }
    if (!phone.trim() && !whatsapp.trim()) {
      toast.error("Please enter at least one contact number (Phone or WhatsApp).");
      return;
    }
    if (!country.trim() || !city.trim()) {
      toast.error("Please provide both country and city.");
      return;
    }
    if (selectedIndustries.length === 0) {
      toast.error("Please select at least one industry category.");
      return;
    }
    if (selectedPorts.length === 0) {
      toast.error(
        isSupplier
          ? "Please select or enter at least one export port."
          : "Please select or enter at least one destination port.",
      );
      return;
    }
    if (!about.trim() || about.trim().length < 10) {
      toast.error("Please write a brief company introduction (at least 10 characters).");
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        company_name: companyName.trim(),
        contact_name: contactName.trim(),
        phone: phone.trim() || null,
        whatsapp: whatsapp.trim() || null,
        country: country.trim(),
        city: city.trim(),
        about: about.trim(),
        industry_categories: selectedIndustries,
        ...(isSupplier
          ? { export_ports: selectedPorts }
          : { destination_ports: selectedPorts }),
      };

      const { error } = await djangoApi
        .from("profiles")
        .update(payload)
        .eq("id", profile.id);

      if (error) throw error;

      await queryClient.invalidateQueries({ queryKey: ["profile"] });
      // Remove any session dismissal so it evaluates cleanly
      sessionStorage.removeItem(`aaba_profile_dismissed_${profile.id}`);
      sessionStorage.removeItem("aaba_just_logged_in");

      toast.success("🎉 Profile completed! Your account is now verified for trade.");
      onOpenChange(false);
      onSuccess?.();
    } catch (err) {
      console.error("Failed to update profile:", err);
      toast.error(err instanceof Error ? err.message : "Failed to update profile. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  function handleDismiss() {
    sessionStorage.setItem(`aaba_profile_dismissed_${profile.id}`, "true");
    onOpenChange(false);
  }

  const presetPorts = isSupplier ? COMMON_EXPORT_PORTS : COMMON_DESTINATION_PORTS;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto p-4 sm:p-6 sm:max-h-[90vh]">
        <DialogHeader className="space-y-2 text-left">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold",
                isSupplier
                  ? "bg-saffron/15 text-saffron border border-saffron/30"
                  : "bg-primary/15 text-primary border border-primary/30",
              )}
            >
              <Building2 className="h-3.5 w-3.5" />
              {isSupplier ? "Indian Exporter Account" : "African / Arab Importer Account"}
            </span>
            <span className="text-xs text-muted-foreground font-mono">
              Action Required
            </span>
          </div>

          <DialogTitle className="font-display text-xl sm:text-2xl font-bold tracking-tight">
            Complete Your {isSupplier ? "Exporter" : "Importer"} Profile
          </DialogTitle>

          <DialogDescription className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            {isSupplier
              ? "African & Arab importers require verified contact, port, and product capability details before accepting quotation handshakes."
              : "Indian exporters require verified contact and destination port details to submit accurate landed FOB / CIF quotes."}
          </DialogDescription>
        </DialogHeader>

        {/* Completeness Meter */}
        <div className="rounded-xl border border-border bg-secondary/40 p-3.5 sm:p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="flex items-center gap-1.5 text-foreground">
              <Sparkles className="h-4 w-4 text-saffron" />
              Profile Completeness
            </span>
            <span
              className={cn(
                "font-mono font-bold text-sm",
                completeness.percentage === 100
                  ? "text-emerald-500"
                  : completeness.percentage >= 60
                    ? "text-amber-500"
                    : "text-rose-500",
              )}
            >
              {completeness.percentage}%
            </span>
          </div>

          {/* Progress bar */}
          <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className={cn(
                "h-full transition-all duration-300 rounded-full",
                completeness.percentage === 100
                  ? "bg-emerald-500"
                  : completeness.percentage >= 60
                    ? "bg-amber-500"
                    : "bg-saffron",
              )}
              style={{ width: `${completeness.percentage}%` }}
            />
          </div>

          {/* Missing items pills */}
          {completeness.missingFields.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] text-muted-foreground font-medium">
                Remaining to fill:
              </span>
              {completeness.missingFields.map((f) => (
                <span
                  key={f.key}
                  className="inline-flex items-center gap-1 rounded-md bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground border border-border shadow-2xs"
                >
                  <AlertCircle className="h-3 w-3 text-amber-500" />
                  {f.label}
                </span>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-semibold pt-1">
              <Check className="h-4 w-4" /> All required profile information filled!
            </div>
          )}
        </div>

        {/* Profile Completion Form */}
        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          {/* Section 1: Business & Contact Identity */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5" /> Company & Contact Details
            </h3>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="m_company" className="text-xs font-semibold">
                  Company Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="m_company"
                  placeholder="e.g. Morbi Ceramics Exports Ltd."
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="m_contact" className="text-xs font-semibold">
                  Contact Person Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="m_contact"
                  placeholder="e.g. Rajesh Patel / Tariq Al-Sayed"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="m_phone" className="text-xs font-semibold flex items-center gap-1">
                  <Phone className="h-3 w-3 text-primary" /> Phone Number <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="m_phone"
                  placeholder="e.g. +91 98250 12345 or +971 50 1234567"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="m_whatsapp" className="text-xs font-semibold flex items-center gap-1">
                  <MessageSquare className="h-3 w-3 text-emerald-500" /> WhatsApp (For RFQ alerts)
                </Label>
                <Input
                  id="m_whatsapp"
                  placeholder="e.g. +91 98250 12345"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Section 2: Location */}
          <div className="space-y-3 pt-1">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" /> Headquarters Location
            </h3>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="m_country" className="text-xs font-semibold">
                  Country <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="m_country"
                  placeholder={isSupplier ? "e.g. India" : "e.g. UAE, Saudi Arabia, Kenya"}
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="m_city" className="text-xs font-semibold">
                  City / State <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="m_city"
                  placeholder={isSupplier ? "e.g. Morbi, Gujarat" : "e.g. Dubai / Riyadh"}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  required
                />
              </div>
            </div>
          </div>

          {/* Section 3: Industry Categories */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5" /> Industries & Products Handled <span className="text-destructive">*</span>
              </Label>
              <span className="text-[11px] text-muted-foreground">
                {selectedIndustries.length} selected
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {INDUSTRIES.map((ind) => {
                const active = selectedIndustries.includes(ind);
                return (
                  <button
                    key={ind}
                    type="button"
                    onClick={() => toggleIndustry(ind)}
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-xs font-medium transition-all cursor-pointer border shadow-2xs",
                      active
                        ? "border-primary bg-primary text-primary-foreground font-semibold"
                        : "border-border bg-card text-foreground hover:bg-secondary",
                    )}
                  >
                    {active && <Check className="mr-1 inline h-3 w-3" />}
                    {ind}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 4: Shipping Ports */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold flex items-center gap-1.5">
                <Anchor className="h-3.5 w-3.5" />
                {isSupplier ? "Primary Export Ports" : "Preferred Destination Ports"}{" "}
                <span className="text-destructive">*</span>
              </Label>
              <span className="text-[11px] text-muted-foreground">
                {selectedPorts.length} selected
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {presetPorts.map((port) => {
                const active = selectedPorts.includes(port);
                return (
                  <button
                    key={port}
                    type="button"
                    onClick={() => togglePort(port)}
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-xs font-medium transition-all cursor-pointer border shadow-2xs",
                      active
                        ? isSupplier
                          ? "border-saffron bg-saffron text-navy-dark font-semibold"
                          : "border-primary bg-primary text-primary-foreground font-semibold"
                        : "border-border bg-card text-foreground hover:bg-secondary",
                    )}
                  >
                    {active && <Check className="mr-1 inline h-3 w-3" />}
                    {port}
                  </button>
                );
              })}
            </div>

            {/* Custom port input */}
            <div className="flex gap-2 pt-1">
              <Input
                placeholder="Or type custom port name..."
                value={customPort}
                onChange={(e) => setCustomPort(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCustomPort();
                  }
                }}
                className="h-8 text-xs"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addCustomPort}
                className="h-8 text-xs shrink-0 cursor-pointer"
              >
                Add Port
              </Button>
            </div>
          </div>

          {/* Section 5: Company Overview */}
          <div className="space-y-1.5 pt-1">
            <Label htmlFor="m_about" className="text-xs font-semibold flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5" /> Company Profile & Capabilities <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="m_about"
              rows={3}
              placeholder={
                isSupplier
                  ? "Describe your export experience, factory capacities, standard packaging, certifications (e.g. ISO, CE, Saber), and key export markets..."
                  : "Describe your import business, distribution networks, warehouse capacities, and annual purchasing volume..."
              }
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              required
              className="text-xs leading-relaxed"
            />
            <p className="text-[11px] text-muted-foreground">
              Minimum 10 characters. This appears on verified quotes and buyer RFQ listings.
            </p>
          </div>

          {/* Actions */}
          <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-2 pt-3 border-t border-border">
            <Button
              type="button"
              variant="ghost"
              onClick={handleDismiss}
              className="w-full sm:w-auto text-xs text-muted-foreground hover:text-foreground cursor-pointer"
            >
              Remind Me Later (Next Login)
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className={cn(
                "w-full sm:w-auto text-xs font-bold gap-1.5 cursor-pointer",
                isSupplier ? "bg-saffron hover:bg-saffron/90 text-navy-dark" : "bg-primary hover:bg-primary/90",
              )}
            >
              {saving ? (
                "Saving Profile…"
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" /> Save & Complete Profile
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

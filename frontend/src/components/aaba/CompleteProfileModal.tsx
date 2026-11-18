import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { djangoApi } from "@/lib/api";
import type { Profile } from "@/lib/django-types";
import { INDUSTRIES, getProfileCompleteness } from "@/lib/aaba";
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
  Layers,
  FileCheck2,
  CreditCard,
  Award,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

const COMMON_CERTIFICATIONS = [
  "ISO 9001",
  "CE",
  "SASO Saber",
  "RoHS",
  "BIS",
  "US FDA",
  "BRCGS",
  "Spices Board",
  "GMP",
  "Halal Certified",
];

interface CompleteProfileModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profile?: Profile | null;
  compulsory?: boolean;
  onSuccess?: () => void;
}

export function CompleteProfileModal({
  open,
  onOpenChange,
  profile,
  compulsory = false,
  onSuccess,
}: CompleteProfileModalProps) {
  const queryClient = useQueryClient();
  const isSupplier = profile?.role === "supplier";
  const isSubscribed = Boolean(profile?.is_subscribed);

  const [companyName, setCompanyName] = useState("");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [companyRegistrationNumber, setCompanyRegistrationNumber] = useState("");
  const [gstNumber, setGstNumber] = useState("");
  const [panNumber, setPanNumber] = useState("");
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [about, setAbout] = useState("");
  const [selectedIndustries, setSelectedIndustries] = useState<string[]>([]);
  const [customIndustry, setCustomIndustry] = useState("");
  const [selectedCertifications, setSelectedCertifications] = useState<string[]>([]);
  const [customCert, setCustomCert] = useState("");
  const [saving, setSaving] = useState(false);

  // Sync state whenever profile changes or modal opens
  useEffect(() => {
    if (!profile) return;
    setCompanyName(profile.company_name || "");
    setContactName(profile.contact_name || "");
    setPhone(profile.phone || "");
    setWhatsapp(profile.whatsapp || "");
    setCompanyRegistrationNumber(profile.company_registration_number || (!isSupplier ? profile.gst_number : "") || "");
    setGstNumber(profile.gst_number || "");
    setPanNumber(profile.pan_number || "");
    setCountry(profile.country || "");
    setCity(profile.city || "");
    setAbout(profile.about || "");
    setSelectedIndustries(profile.industry_categories || []);
    setSelectedCertifications(profile.certifications || []);
  }, [profile, isSupplier, open]);

  // Live calculation of preview completeness
  const previewProfile = {
    ...profile,
    id: profile?.id ?? "",
    role: profile?.role ?? "buyer",
    email: profile?.email ?? "",
    company_name: companyName,
    contact_name: contactName,
    phone,
    whatsapp,
    company_registration_number: companyRegistrationNumber,
    gst_number: gstNumber,
    pan_number: panNumber,
    country,
    city,
    about,
    industry_categories: selectedIndustries,
    certifications: selectedCertifications,
  } as Profile;

  const completeness = getProfileCompleteness(previewProfile);

  const toggleIndustry = (ind: string) => {
    setSelectedIndustries((prev) =>
      prev.includes(ind) ? prev.filter((i) => i !== ind) : [...prev, ind],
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

  const toggleCertification = (cert: string) => {
    setSelectedCertifications((prev) =>
      prev.includes(cert) ? prev.filter((c) => c !== cert) : [...prev, cert],
    );
  };

  const addCustomCertification = () => {
    if (!customCert.trim()) return;
    if (!selectedCertifications.includes(customCert.trim())) {
      setSelectedCertifications((prev) => [...prev, customCert.trim()]);
    }
    setCustomCert("");
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;

    if (!companyName.trim()) {
      toast.error("Please enter your company name.");
      return;
    }
    if (!contactName.trim()) {
      toast.error("Please enter the contact person's name.");
      return;
    }
    if (!phone.trim()) {
      toast.error("Please enter your phone number.");
      return;
    }
    if (!whatsapp.trim()) {
      toast.error("Please enter your WhatsApp number (compulsory for direct buyer communication).");
      return;
    }

    // For suppliers, GST and PAN are compulsory for deals. For buyers/importers, Company Registration Number is compulsory.
    if (isSupplier) {
      if (!gstNumber.trim()) {
        toast.error("GST number is compulsory for business verification and deal negotiations.");
        return;
      }
      if (!panNumber.trim()) {
        toast.error("PAN card number is compulsory for verified deals.");
        return;
      }
    } else {
      if (!companyRegistrationNumber.trim()) {
        toast.error("Company Registration Number is compulsory for verified importers.");
        return;
      }
    }

    if (!country.trim() || !city.trim()) {
      toast.error("Please provide both country and city.");
      return;
    }
    const finalIndustries = [...selectedIndustries];
    if (customIndustry.trim() && !finalIndustries.some((i) => i.toLowerCase() === customIndustry.trim().toLowerCase())) {
      finalIndustries.push(customIndustry.trim());
    }

    if (finalIndustries.length === 0) {
      toast.error("Please select at least one industry category.");
      return;
    }
    if (!about.trim() || about.trim().length < 10) {
      toast.error("Please write a brief company introduction (at least 10 characters).");
      return;
    }

    setSaving(true);
    try {
      const crValue = companyRegistrationNumber.trim();
      const payload: Record<string, unknown> = {
        company_name: companyName.trim(),
        contact_name: contactName.trim(),
        phone: phone.trim(),
        whatsapp: whatsapp.trim(),
        company_registration_number: crValue,
        // Send to gst_number as fallback so live production server stores it even without migration 0008
        gst_number: isSupplier ? gstNumber.trim() : crValue,
        pan_number: isSupplier ? panNumber.trim() : "",
        country: country.trim(),
        city: city.trim(),
        about: about.trim(),
        industry_categories: finalIndustries,
        certifications: selectedCertifications,
      };

      if (profile.verification_tier !== "gold") {
        payload.verification_tier = "verified";
      }

      const { data: updatedProfile, error } = await djangoApi
        .from("profiles")
        .update(payload)
        .eq("id", profile.id);

      if (error) throw error;

      if (typeof window !== "undefined") {
        const merged = { ...profile, ...payload, ...(updatedProfile || {}) };
        localStorage.setItem("aaba_django_profile", JSON.stringify(merged));
      }

      queryClient.setQueryData(["profile"], (old: any) => ({
        ...old,
        ...payload,
        ...(updatedProfile || {}),
      }));

      await queryClient.invalidateQueries({ queryKey: ["profile"] });
      sessionStorage.removeItem(`aaba_profile_dismissed_${profile.id}`);
      sessionStorage.removeItem("aaba_just_logged_in");

      toast.success("Profile updated successfully. Your business details have been saved.");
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
    if (!profile) return;
    if (compulsory) {
      toast.warning(
        isSupplier
          ? "Profile completion with WhatsApp, GST, and PAN is compulsory for suppliers."
          : "Profile completion with WhatsApp and Company Registration Number is compulsory for importers."
      );
      return;
    }
    sessionStorage.setItem(`aaba_profile_dismissed_${profile.id}`, "true");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={(val) => {
      if (!val && compulsory) {
        toast.warning("Please complete your compulsory business details to proceed.");
        return;
      }
      onOpenChange(val);
    }}>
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
              {isSupplier ? "Indian Exporter Verification" : "African / Arab Importer Verification"}
            </span>
            {compulsory && (
              <span className="rounded-full bg-destructive/15 text-destructive border border-destructive/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                Compulsory for Deals
              </span>
            )}
          </div>
          <DialogTitle className="font-display text-xl sm:text-2xl font-bold">
            {compulsory
              ? "Complete Your Compulsory Deal Profile"
              : "Complete Your Trade & Verification Profile"}
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            {isSupplier
              ? "Provide your official business identity, contact details, GST & PAN numbers, and certifications to finalize deal handshakes with verified trade partners."
              : "Provide your official business identity, contact details, Company Registration Number, and location to verify your importer account and post requirements."}
          </DialogDescription>
        </DialogHeader>

        {/* Completeness Tracker Card */}
        <div className="mt-2 rounded-xl border border-border bg-secondary/40 p-3.5 sm:p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-foreground flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-primary" /> Profile Completeness Score
            </span>
            <span
              className={cn(
                "font-bold font-mono text-xs",
                completeness.percentage === 100
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-amber-500",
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
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="m_whatsapp" className="text-xs font-semibold flex items-center gap-1">
                  <MessageSquare className="h-3 w-3 text-emerald-500" /> WhatsApp Number (For RFQ alerts & handshakes) <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="m_whatsapp"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  required
                />
              </div>
            </div>
          </div>

          {/* Section 2: Business Compliance & Verification */}
          {isSupplier ? (
            <div className="space-y-3 pt-1 rounded-xl border border-saffron/40 bg-saffron/5 p-3.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                <FileCheck2 className="h-3.5 w-3.5 text-saffron" /> Deal Verification & Compliance (Compulsory)
              </h3>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="m_gst" className="text-xs font-semibold flex items-center gap-1">
                    <CreditCard className="h-3 w-3 text-saffron" /> GST Number (15 digits) <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="m_gst"
                    placeholder="e.g. 24AAAAA0000A1Z5"
                    value={gstNumber}
                    onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
                    required={isSupplier}
                    className="font-mono uppercase bg-background"
                  />
                  <p className="text-[10px] text-muted-foreground">Required for cross-border export billing & GST refunds.</p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="m_pan" className="text-xs font-semibold flex items-center gap-1">
                    <CreditCard className="h-3 w-3 text-saffron" /> PAN Card Number (10 digits) <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="m_pan"
                    placeholder="e.g. ABCDE1234F"
                    value={panNumber}
                    onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
                    required={isSupplier}
                    className="font-mono uppercase bg-background"
                  />
                  <p className="text-[10px] text-muted-foreground">Required for bank remittances & ICEGATE verification.</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3 pt-1 rounded-xl border border-primary/40 bg-primary/5 p-3.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                <FileCheck2 className="h-3.5 w-3.5 text-primary" /> Importer Business Verification (Mandatory)
              </h3>

              <div className="space-y-1.5">
                <Label htmlFor="m_cr" className="text-xs font-semibold flex items-center gap-1">
                  <CreditCard className="h-3 w-3 text-primary" /> Company Registration Number (CR / Commercial License) <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="m_cr"
                  placeholder="e.g. CR-1010293847 or Government Business License Number"
                  value={companyRegistrationNumber}
                  onChange={(e) => setCompanyRegistrationNumber(e.target.value.toUpperCase())}
                  required={!isSupplier}
                  className="font-mono uppercase bg-background"
                />
                <p className="text-[10px] text-muted-foreground">
                  Commercial Registration or Business License Number is mandatory for verified importers before posting buying requirements.
                </p>
              </div>
            </div>
          )}

          {/* Section 3: Location */}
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
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  required
                />
              </div>
            </div>
          </div>

          {/* Section 4: Industry Categories */}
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

              {/* Display any custom industries as active badges with remove button */}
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
                      onClick={() =>
                        setSelectedIndustries((prev) => prev.filter((i) => i !== customInd))
                      }
                      className="ml-1 hover:opacity-80 cursor-pointer"
                      title="Remove custom industry"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
            </div>

            {(selectedIndustries.includes("Others") || selectedIndustries.some((i) => !(INDUSTRIES as readonly string[]).includes(i))) && (
              <div className="space-y-1.5 pt-1.5 animate-in fade-in slide-in-from-top-1 duration-200">
                <Label htmlFor="m_custom_ind" className="text-xs font-semibold">
                  Specify Custom Industry <span className="text-destructive">*</span>
                </Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="m_custom_ind"
                    placeholder="e.g. Leather Goods, Solar Panels, Handicrafts..."
                    value={customIndustry}
                    onChange={(e) => setCustomIndustry(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addCustomIndustry();
                      }
                    }}
                    className="text-xs h-9 bg-background"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={addCustomIndustry}
                    className="h-9 text-xs shrink-0 cursor-pointer"
                  >
                    Add Industry
                  </Button>
                </div>
                <p className="text-[10px] text-muted-foreground">
                  Press Enter or click Add Industry to include your industry category for RFQ and product matching.
                </p>
              </div>
            )}
          </div>

          {/* Section 5: Certifications (Optional) */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold flex items-center gap-1.5">
                <Award className="h-3.5 w-3.5 text-amber-500" /> Trade Certifications (Optional)
              </Label>
              <span className="text-[11px] text-muted-foreground">
                {selectedCertifications.length} selected
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {COMMON_CERTIFICATIONS.map((cert) => {
                const active = selectedCertifications.includes(cert);
                return (
                  <button
                    key={cert}
                    type="button"
                    onClick={() => toggleCertification(cert)}
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-xs font-medium transition-all cursor-pointer border shadow-2xs",
                      active
                        ? "border-emerald-600 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold"
                        : "border-border bg-card text-foreground hover:bg-secondary",
                    )}
                  >
                    {active && <Check className="mr-1 inline h-3 w-3" />}
                    {cert}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <Input
                value={customCert}
                onChange={(e) => setCustomCert(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCustomCertification();
                  }
                }}
                className="text-xs h-8"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addCustomCertification}
                className="h-8 text-xs shrink-0 cursor-pointer"
              >
                Add
              </Button>
            </div>
          </div>

          {/* Section 6: Company Overview */}
          <div className="space-y-1.5 pt-1">
            <Label htmlFor="m_about" className="text-xs font-semibold flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5" /> Company Profile & Capabilities <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="m_about"
              rows={3}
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
            {!compulsory && (
              <Button
                type="button"
                variant="ghost"
                onClick={handleDismiss}
                className="w-full sm:w-auto text-xs text-muted-foreground hover:text-foreground cursor-pointer"
              >
                Remind Me Later
              </Button>
            )}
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

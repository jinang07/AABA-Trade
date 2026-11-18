export const INCOTERMS = ["FOB", "CIF", "CFR", "EXW", "DDP"] as const;
export const UNITS = ["Container", "MT", "KG", "Meters", "Pieces", "Cartons"] as const;
export const INDUSTRIES = [
  "Ceramics",
  "Tiles",
  "Textiles",
  "Spices",
  "Agro",
  "Construction",
  "Steel",
  "Chemicals",
  "Food & Beverage",
  "Electronics",
  "Telecom",
  "Engineering & Machinery",
  "Pharmaceuticals",
  "Minerals & Metals",
  "Plastics & Polymers",
  "Others",
] as const;
export const SAMPLE_OFFERS = ["free", "paid", "digital", "none"] as const;

export const ORDER_STAGES = [
  { key: "contract_signed", label: "Contract Signed" },
  { key: "production_ready", label: "Production Ready" },
  { key: "inspection", label: "Inspection" },
  { key: "on_board", label: "On Board" },
  { key: "port_clearance", label: "Port Clearance" },
  { key: "completed", label: "Completed" },
] as const;

export const MILESTONE_TITLES = [
  "Contract Signed",
  "Production Completed",
  "Quality Clearance (SGS/BV)",
  "Bill of Lading Issued",
  "Customs Cleared",
];

export const DOCUMENT_TYPES = [
  "Proforma Invoice",
  "Commercial Invoice",
  "Packing List",
  "Certificate of Origin (COO)",
  "Bill of Lading (B/L)",
  "SGS Inspection Report",
];

export const PAYMENT_STATUSES = [
  "pending",
  "escrow",
  "released",
  "swift_confirmed",
  "ebrc_filed",
  "completed",
];

export function money(value: number | null | undefined, currency?: string | null) {
  if (value === null || value === undefined) return "—";
  const curr = currency || "USD";
  const locale = curr === "USD" ? "en-US" : "en-IN";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: curr,
    maximumFractionDigits: value >= 1000 ? 0 : 2,
  }).format(value);
}

export function shortDate(value: string | null | undefined) {
  if (!value) return "—";
  const parsed = new Date(value);
  if (isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function daysLeft(deadline: string | null | undefined) {
  if (!deadline) return null;
  const diff = Math.ceil((new Date(deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  return diff;
}

export function timeAgo(value: string | null | undefined): string {
  if (!value) return "recently";
  const date = new Date(value);
  if (isNaN(date.getTime())) return "recently";
  const now = new Date();
  const diffInSeconds = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 1000));

  if (diffInSeconds < 60) {
    return "just now";
  }
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) {
    return `${diffInMinutes} ${diffInMinutes === 1 ? "min" : "mins"} ago`;
  }
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) {
    return `${diffInHours} ${diffInHours === 1 ? "hour" : "hours"} ago`;
  }
  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 30) {
    return `${diffInDays} ${diffInDays === 1 ? "day" : "days"} ago`;
  }
  const diffInMonths = Math.floor(diffInDays / 30);
  if (diffInMonths < 12) {
    return `${diffInMonths} ${diffInMonths === 1 ? "month" : "months"} ago`;
  }
  const diffInYears = Math.floor(diffInMonths / 12);
  return `${diffInYears} ${diffInYears === 1 ? "year" : "years"} ago`;
}

export function stageLabel(key: string) {
  return ORDER_STAGES.find((s) => s.key === key)?.label ?? key;
}

export function stageIndex(key: string) {
  const i = ORDER_STAGES.findIndex((s) => s.key === key);
  return i < 0 ? 0 : i;
}

export function tierLabel(tier: string) {
  if (tier === "gold") return "Gold Shield";
  if (tier === "verified") return "Verified";
  return "Basic Member";
}

export function getTrustTier(
  profile: (Partial<Profile> & { total_rfqs_count?: number }) | null | undefined,
  rfqCount?: number,
): "gold" | "verified" | "basic" {
  if (!profile) return "basic";

  const isSupplier = profile.role === "supplier";
  const isSubscribed = Boolean(profile.is_subscribed);

  if (isSupplier) {
    const isPro = isSubscribed && profile.subscription_plan && !["free", "single"].includes(profile.subscription_plan);
    if (isPro || (profile.verification_tier === "gold" && profile.subscription_plan && !["free", "single"].includes(profile.subscription_plan))) {
      return "gold";
    }
    const completeness = getProfileCompleteness(profile as Profile);
    if (completeness.isComplete || profile.verification_tier === "verified") {
      return "verified";
    }
    return "basic";
  }

  // Buyer logic:
  // Profile completed (or basic info present) + added 3 RFQs (past or live) -> Gold Shield
  // Profile completed / active but < 3 RFQs -> Verified
  const totalRfqs = rfqCount ?? profile.total_rfqs_count ?? 0;
  const completeness = getProfileCompleteness(profile as Profile);

  if (totalRfqs >= 3) {
    return "gold";
  }

  if (completeness.isComplete || profile.verification_tier === "verified" || profile.verification_tier === "gold") {
    return "verified";
  }

  return (profile.verification_tier as "gold" | "verified" | "basic") || "basic";
}

export function orderNumber() {
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(
    d.getDate(),
  ).padStart(2, "0")}`;
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  return `AABA-${stamp}-${rand}`;
}

export function maskCompany(name: string) {
  const parts = name.trim().split(" ");
  const first = parts[0] ?? "";
  return `${first.slice(0, 2).toUpperCase()}•••• ${parts.length > 1 ? parts[parts.length - 1] : ""}`.trim();
}

export const COMMON_EXPORT_PORTS = [
  "Nhava Sheva (JNPT)",
  "Mundra Port",
  "Chennai Port",
  "Cochin Port",
  "Kolkata Port",
  "Pipavav Port",
  "Hazira Port",
  "Visakhapatnam",
] as const;

export const COMMON_DESTINATION_PORTS = [
  "Jebel Ali (Dubai, UAE)",
  "Jeddah Islamic Port (Saudi Arabia)",
  "Mombasa Port (Kenya)",
  "Port of Dar es Salaam (Tanzania)",
  "Alexandria Port (Egypt)",
  "Sohar Port (Oman)",
  "Hamad Port (Qatar)",
  "Durban Port (South Africa)",
] as const;

export interface MissingFieldItem {
  key: string;
  label: string;
}

export interface ProfileCompleteness {
  isComplete: boolean;
  percentage: number;
  completedCount: number;
  totalCount: number;
  missingFields: MissingFieldItem[];
}

import type { Profile } from "./django-types";

export function getProfileCompleteness(profile: Profile | null | undefined): ProfileCompleteness {
  if (!profile) {
    return {
      isComplete: false,
      percentage: 0,
      completedCount: 0,
      totalCount: 8,
      missingFields: [],
    };
  }

  const isSupplier = profile.role === "supplier";
  const isSubscribed = Boolean(profile.is_subscribed);

  const checks = [
    {
      key: "company_name",
      label: "Company Name",
      valid: Boolean(profile.company_name?.trim()),
    },
    {
      key: "contact_name",
      label: "Contact Person Name",
      valid: Boolean(profile.contact_name?.trim()),
    },
    {
      key: "phone",
      label: "Phone Number",
      valid: Boolean(profile.phone?.trim()),
    },
    {
      key: "whatsapp",
      label: "WhatsApp Number",
      valid: Boolean(profile.whatsapp?.trim()),
    },
    {
      key: "country",
      label: "Country",
      valid: Boolean(profile.country?.trim()),
    },
    {
      key: "city",
      label: "City",
      valid: Boolean(profile.city?.trim()),
    },
    {
      key: "about",
      label: "Company Overview / About",
      valid: Boolean(profile.about && profile.about.trim().length >= 10),
    },
    {
      key: "industry_categories",
      label: "Industry Categories",
      valid: Boolean(profile.industry_categories && profile.industry_categories.length > 0),
    },
  ];

  // For suppliers/exporters, GST and PAN are compulsory for quoting & cross-border verification
  if (isSupplier) {
    checks.push(
      {
        key: "gst_number",
        label: "GST Number",
        valid: Boolean(profile.gst_number?.trim()),
      },
      {
        key: "pan_number",
        label: "PAN Card Number",
        valid: Boolean(profile.pan_number?.trim()),
      },
    );
  } else {
    // For buyers/importers, Company Registration Number is mandatory before posting RFQs.
    // Backward-compatible fallback: checks both company_registration_number and gst_number (used by remote backends).
    const buyerCr =
      profile.company_registration_number?.trim() ||
      profile.gst_number?.trim() ||
      "";
    checks.push({
      key: "company_registration_number",
      label: "Company Registration Number",
      valid: Boolean(buyerCr),
    });
  }

  const totalCount = checks.length;
  const completedCount = checks.filter((c) => c.valid).length;
  const percentage = Math.round((completedCount / totalCount) * 100);
  const missingFields = checks
    .filter((c) => !c.valid)
    .map((c) => ({ key: c.key, label: c.label }));

  return {
    isComplete: completedCount === totalCount,
    percentage,
    completedCount,
    totalCount,
    missingFields,
  };
}

/**
 * Checks if a supplier is eligible to submit quotations on RFQs.
 * Suppliers must complete their profile with valid GST and PAN numbers.
 */
export function isSupplierReadyToQuote(profile: Profile | null | undefined): {
  ready: boolean;
  missingFields: string[];
} {
  if (!profile || profile.role !== "supplier") {
    return { ready: true, missingFields: [] };
  }

  const missing: string[] = [];
  if (!profile.gst_number?.trim()) missing.push("GST Number (15 digits)");
  if (!profile.pan_number?.trim()) missing.push("PAN Card Number (10 digits)");
  if (!profile.company_name?.trim()) missing.push("Company Name");
  if (!profile.contact_name?.trim()) missing.push("Contact Person Name");
  if (!profile.phone?.trim()) missing.push("Phone Number");
  if (!profile.whatsapp?.trim()) missing.push("WhatsApp Number");
  if (!profile.country?.trim()) missing.push("Country");
  if (!profile.city?.trim()) missing.push("City");
  if (!profile.about?.trim() || profile.about.trim().length < 10) missing.push("Company Overview / About (min 10 chars)");
  if (!profile.industry_categories || profile.industry_categories.length === 0) missing.push("Industry Categories");

  return {
    ready: missing.length === 0,
    missingFields: missing,
  };
}

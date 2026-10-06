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

export function money(value: number | null | undefined, currency = "USD") {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: value >= 1000 ? 0 : 2,
  }).format(value);
}

export function shortDate(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-GB", {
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

export function stageLabel(key: string) {
  return ORDER_STAGES.find((s) => s.key === key)?.label ?? key;
}

export function stageIndex(key: string) {
  const i = ORDER_STAGES.findIndex((s) => s.key === key);
  return i < 0 ? 0 : i;
}

export function tierLabel(tier: string) {
  if (tier === "gold") return "Gold Shield Verified";
  if (tier === "verified") return "Verified Exporter";
  return "Basic Member";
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
      label: "Phone / WhatsApp Number",
      valid: Boolean(profile.phone?.trim() || profile.whatsapp?.trim()),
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
    {
      key: isSupplier ? "export_ports" : "destination_ports",
      label: isSupplier ? "Export Ports (Exit Ports)" : "Destination Ports (Discharge Ports)",
      valid: isSupplier
        ? Boolean(profile.export_ports && profile.export_ports.length > 0)
        : Boolean(profile.destination_ports && profile.destination_ports.length > 0),
    },
  ];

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

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Profile {
  id: string;
  user_id: string | null;
  role: "buyer" | "supplier" | string;
  company_name: string;
  contact_name: string | null;
  email: string | null;
  country: string | null;
  city: string | null;
  state: string | null;
  phone: string | null;
  whatsapp: string | null;
  about: string | null;
  verification_tier: "basic" | "verified" | "gold" | string;
  is_subscribed?: boolean;
  subscription_plan?: "free" | "monthly" | "annual" | string;
  subscription_expires_at?: string | null;
  certifications: string[];
  export_ports: string[];
  destination_ports: string[];
  industry_categories: string[];
  created_at: string;
}

export interface RFQRequest {
  id: string;
  buyer_id: string;
  buyer?: Profile;
  product_title: string;
  product_description: string | null;
  industry_category: string | null;
  hs_code: string | null;
  quantity: number;
  unit: string;
  target_price: number | null;
  currency: string;
  incoterm: string;
  destination_country: string | null;
  destination_port: string | null;
  decision_deadline: string;
  quality_specs: string | null;
  status: "open" | "closed" | "awarded" | string;
  created_at: string;
}

export interface RFQQuote {
  id: string;
  rfq_id: string;
  rfq?: RFQRequest;
  supplier_id: string;
  supplier?: Profile;
  unit_price: number;
  total_value: number | null;
  currency: string;
  price_incoterm: string;
  port_of_loading: string | null;
  production_days: number | null;
  sample_offer: string;
  notes: string | null;
  status: "pending" | "accepted" | "rejected" | string;
  created_at: string;
}

export interface TradeOrder {
  id: string;
  order_number: string;
  rfq_id: string | null;
  quote_id: string | null;
  buyer_id: string;
  buyer?: Profile;
  supplier_id: string;
  supplier?: Profile;
  product_title: string;
  total_value: number | null;
  currency: string;
  port_of_loading: string | null;
  destination_port: string | null;
  status: string;
  container_number: string | null;
  vessel_tracking_url: string | null;
  created_at: string;
}

export interface OrderMilestone {
  id: string;
  order_id: string;
  sequence: number;
  title: string;
  completed: boolean;
  completed_at: string | null;
  note: string | null;
}

export interface OrderDocument {
  id: string;
  order_id: string;
  doc_type: string;
  file_name: string;
  file_url: string | null;
  uploaded_by: string | null;
  uploaded_at: string;
}

export interface PaymentTracking {
  id: string;
  order_id: string;
  status: string;
  currency: string;
  amount: number | null;
  swift_reference: string | null;
  remittance_date: string | null;
  ebrc_number: string | null;
  ebrc_filing_date: string | null;
  bank_name: string | null;
}

export interface KnowledgeArticle {
  id: string;
  title: string;
  category: string;
  region: string | null;
  summary: string | null;
  body: string | null;
  created_at: string;
}

export interface ArabOpportunity {
  id: string;
  title: string;
  country: string | null;
  sector: string | null;
  buyer_entity: string | null;
  value_usd: number | null;
  deadline: string | null;
  source_url: string | null;
  description: string | null;
  created_at: string;
}

export interface SupplierCatalog {
  id: string;
  supplier_id: string;
  product_name: string;
  category: string | null;
  hs_code: string | null;
  moq: number | null;
  indicative_price: number | null;
  unit: string | null;
  currency: string;
  description: string | null;
  created_at: string;
}

export type Tables<T extends string> = T extends "profiles"
  ? Profile
  : T extends "rfq_requests"
    ? RFQRequest
    : T extends "rfq_quotes"
      ? RFQQuote
      : T extends "trade_orders"
        ? TradeOrder
        : T extends "order_milestones"
          ? OrderMilestone
          : T extends "order_documents"
            ? OrderDocument
            : T extends "payment_tracking"
              ? PaymentTracking
              : T extends "knowledge_articles"
                ? KnowledgeArticle
                : T extends "arab_opportunities"
                  ? ArabOpportunity
                  : T extends "supplier_catalog"
                    ? SupplierCatalog
                    : Record<string, unknown>;

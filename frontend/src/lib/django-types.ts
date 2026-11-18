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
  company_registration_number?: string | null;
  gst_number?: string | null;
  pan_number?: string | null;
  about: string | null;
  verification_tier?: "basic" | "verified" | "gold" | string | null;
  is_subscribed?: boolean | null;
  subscription_plan?: "free" | "monthly" | "annual" | string | null;
  subscription_expires_at?: string | null;
  rating_average?: number | null;
  rating_count?: number | null;
  deals_closed_count?: number | null;
  fcm_token?: string | null;
  certifications?: string[] | null;
  export_ports?: string[] | null;
  destination_ports?: string[] | null;
  industry_categories?: string[] | null;
  created_at: string;
}

export interface ClosedDealInfo {
  id: string;
  unit_price: number;
  total_value?: number | null;
  currency: string;
  price_incoterm: string;
  port_of_loading?: string | null;
  production_days?: number | null;
  sample_offer?: string | null;
  notes?: string | null;
  created_at: string;
  supplier_company_name?: string;
  supplier_id?: string;
  supplier_phone?: string;
  supplier_whatsapp?: string;
  supplier_email?: string;
  supplier_contact_name?: string;
  supplier_city?: string;
  supplier_country?: string;
}

export interface RemovalCountdown {
  hours_left: number;
  minutes_left: number;
  total_seconds: number;
  formatted: string;
  is_expired: boolean;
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
  delivery_timeline: string | null;
  destination_port: string | null;
  decision_deadline: string;
  quality_specs: string | null;
  status: "open" | "fulfilled" | "fulfillment" | "closed" | "awarded" | string;
  fulfilled_at?: string | null;
  closed_deal_quote?: string | RFQQuote | null;
  closed_deal_info?: ClosedDealInfo | null;
  removal_countdown?: RemovalCountdown | null;
  is_fulfilled?: boolean;
  is_unlocked?: boolean;
  quotes_count?: number;
  suppliers_quoted_count?: number;
  created_at: string;
}

export interface RFQUnlock {
  id: string;
  rfq_id: string;
  rfq?: RFQRequest;
  supplier_id: string;
  supplier?: Profile;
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
  rfq_product_title?: string;
  rfq_quantity?: number;
  rfq_unit?: string;
  rfq_incoterm?: string;
  rfq_status?: string;
  buyer_company_name?: string;
  buyer_country?: string;
  buyer_id?: string;
  active_negotiation?: {
    id: string;
    status: string;
    counter_status: string;
    last_counter_by: string;
    last_counter_type?: string;
    last_counter_summary?: string;
    last_counter_price?: number;
    last_counter_currency?: string;
    agreed_price?: number;
    agreed_currency?: string;
    is_negotiating: boolean;
    is_agreed: boolean;
  } | null;
}

export interface AttachedDocument {
  id: string;
  title: string;
  file_url: string;
  file_name?: string;
  file_size?: string;
  is_external?: boolean;
}

export interface KnowledgeArticle {
  id: string;
  title: string;
  category: string;
  region: string | null;
  summary: string | null;
  body: string | null;
  pdf_url?: string | null;
  pdf_name?: string | null;
  source_url?: string | null;
  key_takeaways?: string | null;
  created_at: string;
  documents?: AttachedDocument[];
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
  pdf_url?: string | null;
  pdf_name?: string | null;
  description: string | null;
  requirements?: string | null;
  submission_portal?: string | null;
  contact_email?: string | null;
  status?: string | null;
  created_at: string;
  documents?: AttachedDocument[];
}

export interface SupplierCatalog {
  id: string;
  supplier_id: string;
  supplier?: Profile;
  product_name: string;
  category: string | null;
  hs_code: string | null;
  moq: number | null;
  indicative_price: number | null;
  unit: string | null;
  currency: string;
  images?: string[];
  description: string | null;
  likes_count?: number;
  is_liked?: boolean;
  created_at: string;
}

export interface ProductLike {
  id: string;
  buyer_id: string;
  buyer?: Profile;
  product_id: string;
  product?: SupplierCatalog;
  created_at: string;
}

export interface Notification {
  id: string;
  recipient_id: string;
  recipient?: Profile;
  sender_id: string | null;
  sender?: Profile | null;
  notification_type: "product_like" | "quote_request" | "quote_received" | "quote_accepted" | "counter_quote" | "trade_desk" | "general" | string;
  title: string;
  message: string;
  link: string;
  is_read: boolean;
  created_at: string;
}

export type Tables<T extends string> = T extends "profiles"
  ? Profile
  : T extends "rfq_requests"
    ? RFQRequest
    : T extends "rfq_quotes"
      ? RFQQuote
      : T extends "knowledge_articles"
        ? KnowledgeArticle
        : T extends "arab_opportunities"
          ? ArabOpportunity
          : T extends "supplier_catalog"
            ? SupplierCatalog
            : T extends "notifications"
              ? Notification
              : T extends "product_likes"
                ? ProductLike
                : Record<string, unknown>;


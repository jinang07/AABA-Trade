import type { Profile, KnowledgeArticle, ArabOpportunity, Tables } from "./django-types";
import { isNative, getPlatform } from "./capacitor";

export function getDjangoApiBase(): string {
  if (typeof window === "undefined") {
    return "http://127.0.0.1:8000/api";
  }

  const envUrl = import.meta.env.VITE_API_URL as string | undefined;

  // 1. If running inside native mobile wrapper (Android / iOS via Capacitor)
  if (isNative) {
    if (envUrl && envUrl.trim().length > 0) {
      return envUrl.trim().replace(/\/+$/, "");
    }
    return getPlatform() === "android"
      ? "http://10.0.2.2:8000/api"
      : "http://127.0.0.1:8000/api";
  }

  // 2. If explicit production API URL is set in .env
  if (envUrl && !envUrl.includes("localhost") && !envUrl.includes("127.0.0.1")) {
    return envUrl.trim().replace(/\/+$/, "");
  }

  // 3. Web browser environment (localhost, 127.0.0.1, LAN IP such as 10.171.123.115, or remote domain):
  // Return relative "/api" so all requests go to the current web server origin.
  // Vite dev server's proxy automatically forwards "/api" to http://127.0.0.1:8000.
  // This completely eliminates ERR_CONNECTION_REFUSED, port conflicts, and CORS issues permanently.
  return "/api";
}

type AuthChangeEvent = "SIGNED_IN" | "SIGNED_OUT" | "USER_UPDATED";
type AuthCallback = (event: AuthChangeEvent, session: DjangoSession | null) => void;

const authSubscribers = new Set<AuthCallback>();

const TOKEN_KEY = "aaba_django_token";
const USER_KEY = "aaba_django_user";

let backendOnline: boolean | null = null;
let lastHealthCheck = 0;
let healthCheckPromise: Promise<boolean> | null = null;
const HEALTH_CHECK_COOLDOWN = 3000; // 3 seconds

export async function checkBackendHealth(): Promise<boolean> {
  if (typeof window === "undefined") return false;

  const now = Date.now();
  if (backendOnline === true && now - lastHealthCheck < HEALTH_CHECK_COOLDOWN) {
    return true;
  }
  if (backendOnline === false && now - lastHealthCheck < HEALTH_CHECK_COOLDOWN) {
    return false;
  }

  if (healthCheckPromise) {
    return healthCheckPromise;
  }

  healthCheckPromise = (async () => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(`${getDjangoApiBase()}/rfq-requests/?limit=1`, {
        method: "GET",
        signal: controller.signal,
      }).finally(() => {
        clearTimeout(timer);
      });

      backendOnline = res != null && (res.ok || res.status < 500);
      lastHealthCheck = Date.now();
      return backendOnline;
    } catch {
      backendOnline = false;
      lastHealthCheck = Date.now();
      return false;
    } finally {
      healthCheckPromise = null;
    }
  })();

  return healthCheckPromise;
}

function notifyAuthSubscribers(event: AuthChangeEvent, session: DjangoSession | null = null) {
  authSubscribers.forEach((cb) => {
    try {
      cb(event, session);
    } catch (err) {
      console.error("[Django Auth] Callback error:", err);
    }
  });
}

export interface DjangoUser {
  id: string;
  email: string;
}

export interface DjangoSession {
  access_token: string;
  user: DjangoUser;
}

export interface GenericRecord {
  id?: string;
  user_id?: string;
  buyer_id?: string;
  supplier_id?: string;
  rfq_id?: string;
  order_id?: string;
  created_at?: string;
  [key: string]: unknown;
}

// Initial seed store for local fallback/mocking when backend is offline
const INITIAL_PROFILES: Profile[] = [
  {
    id: "11111111-1111-1111-1111-111111111101",
    user_id: "user-buyer-1",
    role: "buyer",
    company_name: "Al-Mansoor Trading LLC",
    contact_name: "Khalid Al-Mansoor",
    email: "khalid@almansoor.ae",
    country: "UAE",
    city: "Dubai",
    state: "Dubai",
    phone: "+971 4 2233445",
    whatsapp: "+971 50 1234567",
    about: "Leading building-materials importer serving the Emirates.",
    verification_tier: "verified",
    industry_categories: ["Construction", "Ceramics"],
    certifications: [],
    export_ports: [],
    destination_ports: ["Jebel Ali"],
    created_at: new Date().toISOString(),
  },
  {
    id: "11111111-1111-1111-1111-111111111201",
    user_id: "user-supplier-1",
    role: "supplier",
    company_name: "Morbi Ceramics Export Consortium",
    contact_name: "Rajesh Patel",
    email: "rajesh@morbiceramics.in",
    country: "India",
    city: "Morbi",
    state: "Gujarat",
    phone: "+91 2822 245000",
    whatsapp: "+91 98250 12345",
    about:
      "Consortium of 18 tile factories producing vitrified, glazed and ceramic tiles with 350+ container monthly capacity.",
    verification_tier: "gold",
    is_subscribed: true,
    subscription_plan: "monthly",
    subscription_expires_at: new Date(Date.now() + 30 * 86400000).toISOString(),
    industry_categories: ["Ceramics", "Building Materials"],
    certifications: ["ISO 9001", "CE", "SASO Saber"],
    export_ports: ["Mundra", "Kandla"],
    destination_ports: ["Jebel Ali", "Dammam", "Mombasa"],
    created_at: new Date().toISOString(),
  },
  {
    // Telco Jari — PRO/Premium subscribed supplier (demo)
    id: "11111111-1111-1111-1111-111111111204",
    user_id: "user-supplier-jari",
    role: "supplier",
    company_name: "Telco Jari Electronics Pvt Ltd",
    contact_name: "Jari Kapoor",
    email: "jari@telcojari.in",
    country: "India",
    city: "Bengaluru",
    state: "Karnataka",
    phone: "+91 80 4567 8901",
    whatsapp: "+91 98400 77001",
    about:
      "India-based telecom components and electronics exporter. Supplying PCBs, RF modules, switching equipment and fibre optic accessories to telcos and ISPs across the GCC and East Africa.",
    verification_tier: "gold",
    is_subscribed: true,
    subscription_plan: "monthly",
    subscription_expires_at: new Date(Date.now() + 30 * 86400000).toISOString(),
    industry_categories: ["Electronics", "Telecom", "Components"],
    certifications: ["ISO 9001", "CE", "RoHS", "BIS"],
    export_ports: ["Nhava Sheva (JNPT)", "Kochi"],
    destination_ports: ["Jebel Ali", "Dammam", "Nairobi", "Mombasa"],
    created_at: new Date().toISOString(),
  },
  {
    id: "2564d172-1bd6-473d-a39b-a1defec351ee",
    user_id: "2",
    role: "supplier",
    company_name: "telco jari",
    contact_name: "Jinang Jain",
    email: "jinangdhoni07@gmail.com",
    country: "India",
    city: "Pune",
    state: "Maharashtra",
    phone: "+91 98220 12345",
    whatsapp: "+91 98220 12345",
    about:
      "India-based telecom components and electronics exporter. Supplying PCBs, RF modules, switching equipment and fibre optic accessories to telcos and ISPs across the GCC and East Africa.",
    verification_tier: "gold",
    is_subscribed: true,
    subscription_plan: "monthly",
    subscription_expires_at: new Date(Date.now() + 365 * 86400000).toISOString(),
    industry_categories: ["Electronics", "Telecom", "Components"],
    certifications: ["ISO 9001", "CE", "RoHS", "BIS"],
    export_ports: ["Nhava Sheva (JNPT)", "Mundra"],
    destination_ports: ["Jebel Ali", "Dammam", "Nairobi", "Mombasa"],
    created_at: new Date().toISOString(),
  },
];

const INITIAL_OPPORTUNITIES: ArabOpportunity[] = [
  {
    id: "opp-1",
    title: "Supply of ceramic wall & floor tiles for housing project",
    buyer_entity: "Saudi Ministry of Housing",
    country: "Saudi Arabia",
    sector: "Construction",
    value_usd: 4200000,
    deadline: "2026-11-15",
    source_url: null,
    description: "Phase 3 residential towers in Riyadh. SASO Saber certification mandatory.",
    created_at: new Date().toISOString(),
  },
  {
    id: "opp-2",
    title: "Annual spice supply for hospitality group",
    buyer_entity: "Jumeirah Group Procurement",
    country: "UAE",
    sector: "Food & Beverage",
    value_usd: 850000,
    deadline: "2026-10-30",
    source_url: null,
    description: "Rate contract for pepper, turmeric, cardamom across 14 properties.",
    created_at: new Date().toISOString(),
  },
  {
    id: "opp-3",
    title: "Precision machining components tender",
    buyer_entity: "Egyptian Railway Authority",
    country: "Egypt",
    sector: "Engineering",
    value_usd: 1950000,
    deadline: "2026-12-01",
    source_url: null,
    description: "Cast ductile iron axle boxes and forged links. Bid bond required.",
    created_at: new Date().toISOString(),
  },
  {
    id: "opp-4",
    title: "Bulk generic pharmaceuticals & consumables procurement",
    buyer_entity: "Ministry of Public Health Procurement Directorate",
    country: "Qatar",
    sector: "Healthcare",
    value_usd: 3100000,
    deadline: "2026-11-28",
    source_url: null,
    description:
      "Multi-hospital supply tender for IV solutions, antibiotics & surgical consumables.",
    created_at: new Date().toISOString(),
  },
  {
    id: "opp-5",
    title: "Solar-powered micro-irrigation pump sets",
    buyer_entity: "National Irrigation Authority",
    country: "Kenya",
    sector: "Agriculture",
    value_usd: 1450000,
    deadline: "2026-12-15",
    source_url: null,
    description:
      "Supply of 5,000 submersible DC solar pumps and HDPE drip line rolls for smallholder farms.",
    created_at: new Date().toISOString(),
  },
];

const INITIAL_ARTICLES: KnowledgeArticle[] = [
  {
    id: "art-1",
    title: "SASO Saber: Step-by-step certification for Saudi shipments",
    category: "Compliance",
    region: "Saudi Arabia",
    summary: "Product Certificate and Shipment Certificate explained for Indian exporters.",
    body: "Register on the Saber platform, obtain the Product Certificate (PC) from an approved conformity body, then request a Shipment Certificate (SC) for each consignment before the goods arrive at a Saudi port.",
    created_at: new Date().toISOString(),
  },
  {
    id: "art-2",
    title: "India-UAE CEPA: Claiming 0% duty correctly",
    category: "Trade Agreements",
    region: "UAE",
    summary: "How to use the CEPA Certificate of Origin to remove import duty.",
    body: "Under the India-UAE CEPA, most tariff lines move to 0% duty when accompanied by a CEPA-specific Certificate of Origin issued through the DGFT CoO portal. Ensure the Value Addition criteria (typically 35%) and change in tariff classification (CTSH) are clearly certified by the issuing chamber.",
    created_at: new Date().toISOString(),
  },
  {
    id: "art-3",
    title: "ICEGATE & e-BRC: Export invoicing, IGST refunds & compliance",
    category: "Finance & Customs",
    region: "India-GCC",
    summary:
      "Complete checklist to avoid stuck GST refunds and automate electronic bank realization.",
    body: "File shipping bills through ICEGATE using the correct LUT ARN. Ensure shipping bill invoice numbers match GSTR-1 Table 6A character-for-character. Once foreign exchange is received in your EEFC/current account, generate e-BRC automatically via DGFT trade portal.",
    created_at: new Date().toISOString(),
  },
  {
    id: "art-4",
    title: "Kenya PVOC: Pre-export verification of conformity for East Africa",
    category: "Compliance",
    region: "Kenya",
    summary:
      "Avoid 15% port penalty by securing your Certificate of Conformity (CoC) before vessel departure.",
    body: "Kenya Bureau of Standards (KEBS) mandates that all regulated imports undergo inspection in India by an authorized inspection body (such as SGS or Bureau Veritas) prior to shipment to obtain a mandatory Certificate of Conformity.",
    created_at: new Date().toISOString(),
  },
];

const TABLE_ENDPOINT_MAP: Record<string, string> = {
  profiles: "profiles",
  rfq_requests: "rfq-requests",
  rfq_quotes: "rfq-quotes",
  trade_orders: "trade-orders",
  order_milestones: "order-milestones",
  order_documents: "order-documents",
  payment_tracking: "payment-tracking",
  knowledge_articles: "knowledge-articles",
  arab_opportunities: "arab-opportunities",
  supplier_catalog: "supplier-catalog",
};

function getLocalData(table: string): GenericRecord[] {
  if (typeof window === "undefined") return [];
  const stored = localStorage.getItem(`aaba_data_${table}`);
  if (stored) {
    try {
      return JSON.parse(stored) as GenericRecord[];
    } catch {
      // ignore
    }
  }
  if (table === "profiles") return [...INITIAL_PROFILES] as unknown as GenericRecord[];
  if (table === "arab_opportunities")
    return [...INITIAL_OPPORTUNITIES] as unknown as GenericRecord[];
  if (table === "knowledge_articles") return [...INITIAL_ARTICLES] as unknown as GenericRecord[];
  return [];
}

function setLocalData(table: string, data: GenericRecord[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(`aaba_data_${table}`, JSON.stringify(data));
}

class QueryBuilder<T = GenericRecord> {
  private table: string;
  private endpoint: string;
  private filters: Record<string, unknown> = {};
  private ordering: string | null = null;
  private limitNum: number | null = null;

  constructor(table: string) {
    this.table = table;
    this.endpoint = TABLE_ENDPOINT_MAP[table] || table;
  }

  select(_fields?: string) {
    return this;
  }

  eq(field: string, value: unknown) {
    this.filters[field] = value;
    return this;
  }

  order(field: string, options?: { ascending?: boolean }) {
    const isAsc = options?.ascending ?? true;
    this.ordering = isAsc ? field : `-${field}`;
    return this;
  }

  limit(count: number) {
    this.limitNum = count;
    return this;
  }

  private async fetchFromDjango(): Promise<T[] | null> {
    // If filtering by mock/local generated IDs, bypass Django remote fetch
    for (const v of Object.values(this.filters)) {
      if (
        typeof v === "string" &&
        (v.startsWith("gen-") || v.startsWith("user-") || v.startsWith("token-"))
      ) {
        return null;
      }
    }

    const isOnline = await checkBackendHealth();
    if (!isOnline) {
      return null;
    }

    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(this.filters)) {
      params.append(k, String(v));
    }
    if (this.ordering) {
      params.append("ordering", this.ordering);
    }
    if (this.limitNum) {
      params.append("limit", String(this.limitNum));
    }

    const token = typeof window !== "undefined" ? localStorage.getItem(TOKEN_KEY) : null;
    const isMockToken = token?.startsWith("token-");
    const validDjangoToken = token && !isMockToken ? token : null;
    const url = `${getDjangoApiBase()}/${this.endpoint}/?${params.toString()}`;

    try {
      const res = await fetch(url, {
        headers: {
          "Content-Type": "application/json",
          ...(validDjangoToken ? { Authorization: `Token ${validDjangoToken}` } : {}),
        },
      });

      if (!res.ok) return null;
      const json = await res.json();
      return (Array.isArray(json) ? json : (json.results ?? [])) as T[];
    } catch {
      backendOnline = false;
      lastHealthCheck = Date.now();
      return null;
    }
  }

  private getFilteredLocal(): T[] {
    let items = getLocalData(this.table);

    // Apply filters
    for (const [k, v] of Object.entries(this.filters)) {
      items = items.filter((item) => {
        if (k === "user_id" && item.user_id !== undefined) return item.user_id === v;
        if (k === "buyer_id" && item.buyer_id !== undefined) return item.buyer_id === v;
        if (k === "supplier_id" && item.supplier_id !== undefined) return item.supplier_id === v;
        if (k === "rfq_id" && item.rfq_id !== undefined) return item.rfq_id === v;
        if (k === "order_id" && item.order_id !== undefined) return item.order_id === v;
        return item[k] === v;
      });
    }

    // Apply ordering
    if (this.ordering) {
      const desc = this.ordering.startsWith("-");
      const key = desc ? this.ordering.slice(1) : this.ordering;
      items.sort((a, b) => {
        const valA = a[key];
        const valB = b[key];
        if (valA === valB) return 0;
        if (valA == null) return desc ? 1 : -1;
        if (valB == null) return desc ? -1 : 1;
        if ((valA as string | number) < (valB as string | number)) return desc ? 1 : -1;
        return desc ? -1 : 1;
      });
    }

    // Apply limit
    if (this.limitNum && this.limitNum > 0) {
      items = items.slice(0, this.limitNum);
    }

    return items as unknown as T[];
  }

  async maybeSingle(): Promise<{ data: T | null; error: Error | null }> {
    const list = (await this.fetchFromDjango()) ?? this.getFilteredLocal();
    return { data: list.length > 0 ? list[0] : null, error: null };
  }

  async single(): Promise<{ data: T | null; error: Error | null }> {
    const list = (await this.fetchFromDjango()) ?? this.getFilteredLocal();
    if (list.length === 0) {
      return { data: null, error: new Error(`No record found in ${this.table}`) };
    }
    return { data: list[0], error: null };
  }

  // Promise-like resolution (when awaited directly)
  then<TResult1 = { data: T[]; error: Error | null }, TResult2 = never>(
    onfulfilled?:
      ((value: { data: T[]; error: Error | null }) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    return this.fetchFromDjango()
      .then((remote) => {
        const data = remote ?? this.getFilteredLocal();
        return { data, error: null };
      })
      .catch(() => ({ data: this.getFilteredLocal(), error: null }))
      .then(onfulfilled, onrejected);
  }

  // Insert operation
  insert(payload: unknown) {
    const item = (Array.isArray(payload) ? payload[0] : payload) as GenericRecord;
    const newItem: GenericRecord = {
      id: item.id || `gen-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      created_at: new Date().toISOString(),
      ...item,
    };

    const runInsert = async () => {
      const token = typeof window !== "undefined" ? localStorage.getItem(TOKEN_KEY) : null;
      const isMockToken = token?.startsWith("token-");
      const validToken = token && !isMockToken ? token : null;
      const isOnline = await checkBackendHealth();

      if (isOnline) {
        try {
          const res = await fetch(`${getDjangoApiBase()}/${this.endpoint}/`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(validToken ? { Authorization: `Token ${validToken}` } : {}),
            },
            body: JSON.stringify(item),
          });
          if (res.ok) {
            const saved = (await res.json()) as T;
            return { data: saved, error: null };
          }
        } catch {
          backendOnline = false;
          lastHealthCheck = Date.now();
        }
      }

      const list = getLocalData(this.table);
      list.unshift(newItem);
      setLocalData(this.table, list);
      return { data: newItem as unknown as T, error: null };
    };

    return {
      select() {
        return {
          single: async () => runInsert(),
        };
      },
      then: <TResult1 = { data: T; error: Error | null }, TResult2 = never>(
        onfulfilled?:
          ((value: { data: T; error: Error | null }) => TResult1 | PromiseLike<TResult1>) | null,
        onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
      ) => runInsert().then(onfulfilled, onrejected),
    };
  }

  // Update operation
  update(payload: Record<string, unknown>) {
    const filters = this.filters;
    const endpoint = this.endpoint;
    const table = this.table;

    const runUpdate = async () => {
      const targetId = (filters["id"] || filters["user_id"]) as string | undefined;
      const isLocalId =
        targetId &&
        (targetId.startsWith("gen-") ||
          targetId.startsWith("user-") ||
          targetId.startsWith("token-"));
      const isOnline = !isLocalId && (await checkBackendHealth());
      const token = typeof window !== "undefined" ? localStorage.getItem(TOKEN_KEY) : null;
      const isMockToken = token?.startsWith("token-");
      const validToken = token && !isMockToken ? token : null;

      if (targetId && isOnline) {
        try {
          const res = await fetch(`${getDjangoApiBase()}/${endpoint}/${targetId}/`, {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              ...(validToken ? { Authorization: `Token ${validToken}` } : {}),
            },
            body: JSON.stringify(payload),
          });
          if (res.ok) {
            const updated = (await res.json()) as T;
            return { data: updated, error: null };
          }
        } catch {
          backendOnline = false;
          lastHealthCheck = Date.now();
        }
      }

      const list = getLocalData(table);
      let found: GenericRecord | null = null;
      const updatedList = list.map((item) => {
        let match = true;
        for (const [k, v] of Object.entries(filters)) {
          if (item[k] !== v) {
            match = false;
            break;
          }
        }
        if (match) {
          found = { ...item, ...payload };
          return found;
        }
        return item;
      });

      if (!found) {
        found = { id: targetId || `gen-${Date.now()}`, ...payload };
        updatedList.push(found);
      }
      setLocalData(table, updatedList);
      return { data: found as unknown as T, error: null };
    };

    return {
      eq(field: string, value: unknown) {
        filters[field] = value;
        return {
          then: <TResult1 = { data: T; error: Error | null }, TResult2 = never>(
            onfulfilled?:
              | ((value: { data: T; error: Error | null }) => TResult1 | PromiseLike<TResult1>)
              | null,
            onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
          ) => runUpdate().then(onfulfilled, onrejected),
        };
      },
      then: <TResult1 = { data: T; error: Error | null }, TResult2 = never>(
        onfulfilled?:
          ((value: { data: T; error: Error | null }) => TResult1 | PromiseLike<TResult1>) | null,
        onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
      ) => runUpdate().then(onfulfilled, onrejected),
    };
  }

  // Delete operation
  delete() {
    const filters = this.filters;
    const endpoint = this.endpoint;
    const table = this.table;

    const runDelete = async () => {
      const targetId = filters["id"] as string | undefined;
      const isLocalId =
        targetId &&
        (targetId.startsWith("gen-") ||
          targetId.startsWith("user-") ||
          targetId.startsWith("token-"));
      const isOnline = !isLocalId && (await checkBackendHealth());
      const token = typeof window !== "undefined" ? localStorage.getItem(TOKEN_KEY) : null;
      const isMockToken = token?.startsWith("token-");
      const validToken = token && !isMockToken ? token : null;

      if (targetId && isOnline) {
        try {
          await fetch(`${getDjangoApiBase()}/${endpoint}/${targetId}/`, {
            method: "DELETE",
            headers: {
              ...(validToken ? { Authorization: `Token ${validToken}` } : {}),
            },
          });
        } catch {
          backendOnline = false;
          lastHealthCheck = Date.now();
        }
      }
      const list = getLocalData(table);
      const filtered = list.filter((item) => item.id !== targetId);
      setLocalData(table, filtered);
      return { data: null, error: null };
    };

    return {
      eq(field: string, value: unknown) {
        filters[field] = value;
        return {
          then: <TResult1 = { data: null; error: Error | null }, TResult2 = never>(
            onfulfilled?:
              | ((value: { data: null; error: Error | null }) => TResult1 | PromiseLike<TResult1>)
              | null,
            onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
          ) => runDelete().then(onfulfilled, onrejected),
        };
      },
    };
  }
}

export const djangoApi = {
  auth: {
    async getUser(): Promise<{ data: { user: DjangoUser | null }; error: Error | null }> {
      if (typeof window === "undefined") {
        return { data: { user: null }, error: null };
      }

      const storedUser = localStorage.getItem(USER_KEY);
      if (storedUser) {
        try {
          return { data: { user: JSON.parse(storedUser) as DjangoUser }, error: null };
        } catch {
          // parse error
        }
      }

      const token = localStorage.getItem(TOKEN_KEY);
      if (!token || token.startsWith("token-")) return { data: { user: null }, error: null };

      const isOnline = await checkBackendHealth();
      if (!isOnline) return { data: { user: null }, error: null };

      try {
        const res = await fetch(`${getDjangoApiBase()}/auth/user/`, {
          headers: {
            Authorization: `Token ${token}`,
          },
        });
        if (res.ok) {
          const body = (await res.json()) as { user?: DjangoUser };
          if (body.user) {
            localStorage.setItem(USER_KEY, JSON.stringify(body.user));
            return { data: { user: body.user }, error: null };
          }
        }
      } catch {
        backendOnline = false;
        lastHealthCheck = Date.now();
      }

      return { data: { user: null }, error: null };
    },

    async getSession(): Promise<{
      data: { session: DjangoSession | null };
      error: Error | null;
    }> {
      if (typeof window === "undefined") {
        return { data: { session: null }, error: null };
      }
      const token = localStorage.getItem(TOKEN_KEY);
      const userRes = await djangoApi.auth.getUser();
      if (token && userRes.data.user) {
        return {
          data: {
            session: {
              access_token: token,
              user: userRes.data.user,
            },
          },
          error: null,
        };
      }
      return { data: { session: null }, error: null };
    },

    async signInWithPassword({ email, password }: { email: string; password: string }) {
      const apiBase = getDjangoApiBase();
      try {
        const res = await fetch(`${apiBase}/auth/login/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });

        if (res.ok) {
          const body = (await res.json()) as {
            token: string;
            user: DjangoUser;
            profile?: Profile;
          };
          backendOnline = true;
          lastHealthCheck = Date.now();
          localStorage.setItem(TOKEN_KEY, body.token);
          localStorage.setItem(USER_KEY, JSON.stringify(body.user));
          if (body.profile) {
            const profiles = getLocalData("profiles").filter((p) => p.user_id !== body.user.id);
            profiles.unshift(body.profile as unknown as GenericRecord);
            setLocalData("profiles", profiles);
          }
          notifyAuthSubscribers("SIGNED_IN", { access_token: body.token, user: body.user });
          return { data: { user: body.user, session: { access_token: body.token } }, error: null };
        }

        // Backend is online but credentials are wrong — return a real error
        let errorMessage = "Invalid email or password.";
        try {
          const errBody = (await res.json()) as { error?: string; detail?: string };
          errorMessage = errBody.error || errBody.detail || errorMessage;
        } catch {
          // ignore JSON parse failure
        }
        return { data: { user: null, session: null }, error: new Error(errorMessage) };
      } catch (err) {
        backendOnline = false;
        lastHealthCheck = Date.now();
        console.error("Login network error:", err);
        return {
          data: { user: null, session: null },
          error: new Error(`Cannot reach server at ${apiBase}. Please check your connection.`),
        };
      }
    },

    async signUp({
      email,
      password,
      role,
      company_name,
      contact_name,
      country,
      city,
      _options,
    }: {
      email: string;
      password: string;
      role?: string;
      company_name?: string;
      contact_name?: string;
      country?: string;
      city?: string;
      _options?: Record<string, unknown>;
    }) {
      const apiBase = getDjangoApiBase();
      try {
        const res = await fetch(`${apiBase}/auth/register/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            password,
            role,
            company_name,
            contact_name,
            country,
            city,
          }),
        });

        if (res.ok) {
          const body = (await res.json()) as { token: string; user: DjangoUser; profile?: Profile };
          backendOnline = true;
          lastHealthCheck = Date.now();
          localStorage.setItem(TOKEN_KEY, body.token);
          localStorage.setItem(USER_KEY, JSON.stringify(body.user));
          if (body.profile) {
            const profiles = getLocalData("profiles").filter((p) => p.user_id !== body.user.id);
            profiles.unshift(body.profile as unknown as GenericRecord);
            setLocalData("profiles", profiles);
          }
          notifyAuthSubscribers("SIGNED_IN", { access_token: body.token, user: body.user });
          return { data: { user: body.user, session: { access_token: body.token } }, error: null };
        }

        // Backend is online but registration failed — return a real error
        let errorMessage = "Registration failed. Please try again.";
        try {
          const errBody = (await res.json()) as {
            error?: string;
            detail?: string;
            email?: string[];
          };
          errorMessage = errBody.error || errBody.detail || errBody.email?.[0] || errorMessage;
        } catch {
          // ignore
        }
        return { data: { user: null, session: null }, error: new Error(errorMessage) };
      } catch (err) {
        backendOnline = false;
        lastHealthCheck = Date.now();
        console.error("Register network error:", err);
        return {
          data: { user: null, session: null },
          error: new Error(`Cannot reach server at ${apiBase}. Please check your connection.`),
        };
      }
    },

    async signOut() {
      const token = typeof window !== "undefined" ? localStorage.getItem(TOKEN_KEY) : null;
      if (token && !token.startsWith("token-")) {
        try {
          await fetch(`${getDjangoApiBase()}/auth/logout/`, {
            method: "POST",
            headers: {
              Authorization: `Token ${token}`,
            },
          });
        } catch {
          // ignore
        }
      }
      if (typeof window !== "undefined") {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
      }
      notifyAuthSubscribers("SIGNED_OUT", null);
      return { error: null };
    },

    onAuthStateChange(callback: AuthCallback) {
      authSubscribers.add(callback);
      return {
        data: {
          subscription: {
            unsubscribe: () => {
              authSubscribers.delete(callback);
            },
          },
        },
      };
    },
  },

  from<TTableName extends string = string, T = Tables<TTableName>>(table: TTableName) {
    return new QueryBuilder<T>(table);
  },
};

// Aliases for seamless drop-in
export const api = djangoApi;
export const django = djangoApi;
export default djangoApi;

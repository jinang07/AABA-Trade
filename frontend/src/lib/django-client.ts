import type { Profile, KnowledgeArticle, ArabOpportunity, Tables } from "./django-types";

import { isNative, getPlatform } from "./capacitor";

let activeApiBase: string | null = null;

export function getCandidateApiBases(): string[] {
  if (typeof window === "undefined") {
    return ["http://127.0.0.1:8000/api"];
  }

  try {
    const custom = localStorage.getItem("aaba_custom_api_url");
    if (custom && custom.trim()) {
      return [custom.trim().replace(/\/+$/, "")];
    }
  } catch {}

  const envUrl = import.meta.env.VITE_API_URL as string | undefined;
  if (
    envUrl &&
    envUrl.trim().length > 0 &&
    !envUrl.includes("localhost") &&
    !envUrl.includes("127.0.0.1")
  ) {
    return [envUrl.trim().replace(/\/+$/, "")];
  }

  if (isNative && getPlatform() === "android") {
    const isEmulator =
      typeof navigator !== "undefined" &&
      /emulator|sdk_gphone|x86_64|google_sdk/i.test(navigator.userAgent || "");

    return isEmulator
      ? ["http://10.0.2.2:8000/api", "https://crm.medexcellenceindia.com/api", "http://187.127.142.136:8000/api", "http://10.231.151.115:8000/api"]
      : ["https://crm.medexcellenceindia.com/api", "http://187.127.142.136:8000/api", "http://10.231.151.115:8000/api", "http://10.0.2.2:8000/api"];
  }

  if (isNative && getPlatform() === "ios") {
    return ["https://crm.medexcellenceindia.com/api"];
  }

  if (isNative) {
    return ["https://crm.medexcellenceindia.com/api", "http://127.0.0.1:8000/api"];
  }

  if (window.location.protocol.startsWith("http")) {
    return ["/api"];
  }

  return ["/api"];
}

export function getDjangoApiBase(): string {
  if (activeApiBase) {
    return activeApiBase;
  }
  const candidates = getCandidateApiBases();
  return candidates[0];
}

export function resolveMediaUrl(url: string | null | undefined): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (!/^(https?:\/\/|\/)/i.test(trimmed)) {
    return "";
  }
  const origin = getDjangoApiBase().replace(/\/api\/?$/, "");
  if (trimmed.includes(":8000/media/")) {
    const mediaPath = "/media/" + trimmed.split(":8000/media/")[1];
    return isNative && origin.startsWith("http") ? `${origin}${mediaPath}` : mediaPath;
  }
  if (trimmed.startsWith("/") && isNative && origin.startsWith("http")) {
    return `${origin}${trimmed}`;
  }
  return trimmed;
}

export function setActiveApiBase(url: string) {
  activeApiBase = url;
}

type AuthChangeEvent = "SIGNED_IN" | "SIGNED_OUT" | "USER_UPDATED";

type AuthCallback = (event: AuthChangeEvent, session: DjangoSession | null) => void;

const authSubscribers = new Set<AuthCallback>();

const AUTH_TOKEN_STORAGE_NAME = "aaba_django_token";

const USER_KEY = "aaba_django_user";

const PROFILE_KEY = "aaba_django_profile";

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
    const candidates = activeApiBase
      ? [activeApiBase, ...getCandidateApiBases().filter((b) => b !== activeApiBase)]
      : getCandidateApiBases();

    for (const base of candidates) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3000);

        const res = await fetch(`${base}/rfq-requests/?limit=1`, {
          method: "GET",
          signal: controller.signal,
        }).finally(() => {
          clearTimeout(timer);
        });

        if (res != null && (res.ok || res.status < 500)) {
          activeApiBase = base;
          backendOnline = true;
          lastHealthCheck = Date.now();
          return true;
        }
      } catch {
        // try next candidate
      }
    }

    backendOnline = false;
    lastHealthCheck = Date.now();
    return false;
  })().finally(() => {
    healthCheckPromise = null;
  });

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

const TABLE_ENDPOINT_MAP: Record<string, string> = {
  profiles: "profiles",

  rfq_requests: "rfq-requests",

  rfq_quotes: "rfq-quotes",

  rfq_unlocks: "rfq-unlocks",

  knowledge_articles: "knowledge-articles",

  arab_opportunities: "arab-opportunities",

  supplier_catalog: "supplier-catalog",

  notifications: "notifications",

  lead_desks: "lead-desks",

  supplier_reviews: "supplier-reviews",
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
    const isOnline = await checkBackendHealth();

    if (!isOnline) {
      return null;
    }

    // If filtering by purely local temporary IDs, bypass Django remote fetch

    for (const v of Object.values(this.filters)) {
      if (typeof v === "string" && (v.startsWith("gen-") || v.startsWith("token-"))) {
        return null;
      }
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

    const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_STORAGE_NAME) : null;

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

      if (!res.ok) {
        if (res.status === 401 && validDjangoToken && typeof window !== "undefined") {
          localStorage.removeItem(AUTH_TOKEN_STORAGE_NAME);

          localStorage.removeItem(USER_KEY);

          localStorage.removeItem(PROFILE_KEY);

          notifyAuthSubscribers("SIGNED_OUT", null);
        }

        return null;
      }

      const json = await res.json();

      let list: T[] = [];

      if (Array.isArray(json)) {
        list = json;
      } else if (json && Array.isArray((json as any).results)) {
        list = (json as any).results;
      } else if (json && typeof json === "object" && ("id" in json || "user_id" in json)) {
        list = [json as T];
      }

      if (this.table === "profiles") {
        list = list.map((item: any) => {
          if (item && item.role === "buyer") {
            const cr = item.company_registration_number || item.gst_number || "";
            return { ...item, company_registration_number: cr };
          }
          return item;
        });
      }

      // Safeguard: Ensure returned items actually match the applied filters (e.g. id, rfq_id, etc.)

      if (list.length > 0 && Object.keys(this.filters).length > 0) {
        list = list.filter((item: any) => {
          for (const [k, v] of Object.entries(this.filters)) {
            if (v !== undefined) {
              if (k === "status" && v === "active") {
                if (
                  item.status !== "open" &&
                  item.status !== "fulfilled" &&
                  item.status !== "fulfillment"
                ) {
                  return false;
                }

                continue;
              }

              if (item[k] !== undefined && String(item[k]) !== String(v)) {
                return false;
              }
            }
          }

          return true;
        });
      }

      // If filtering by ID specifically and nothing was matched in list, attempt direct detail endpoint

      if (list.length === 0 && this.filters.id) {
        try {
          const detailUrl = `${getDjangoApiBase()}/${this.endpoint}/${encodeURIComponent(String(this.filters.id))}/`;

          const detailRes = await fetch(detailUrl, {
            headers: {
              "Content-Type": "application/json",

              ...(validDjangoToken ? { Authorization: `Token ${validDjangoToken}` } : {}),
            },
          });

          if (detailRes.ok) {
            const detailJson = await detailRes.json();

            if (detailJson && typeof detailJson === "object" && !("results" in detailJson)) {
              return [detailJson as T];
            }
          }
        } catch {
          // ignore fallback error
        }
      }

      return list;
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
        if (k === "user_id" && item.user_id !== undefined)
          return String(item.user_id) === String(v);

        if (k === "buyer_id" && item.buyer_id !== undefined)
          return String(item.buyer_id) === String(v);

        if (k === "supplier_id" && item.supplier_id !== undefined)
          return String(item.supplier_id) === String(v);

        if (k === "rfq_id" && item.rfq_id !== undefined) return String(item.rfq_id) === String(v);

        if (k === "order_id" && item.order_id !== undefined)
          return String(item.order_id) === String(v);

        if (k === "status" && v === "active") {
          return (
            item.status === "open" || item.status === "fulfilled" || item.status === "fulfillment"
          );
        }

        return String(item[k]) === String(v);
      });
    }

    // Filter out fulfilled RFQs older than 2 days in local cache

    if (this.table === "rfq_requests") {
      const twoDaysMs = 2 * 24 * 60 * 60 * 1000;

      items = items.filter((item) => {
        if ((item.status === "fulfilled" || item.status === "fulfillment") && item.fulfilled_at) {
          const age = Date.now() - new Date(item.fulfilled_at as string).getTime();

          if (age > twoDaysMs) return false;
        }

        return true;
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
        let data = remote;

        if (data) {
          const localItems = this.getFilteredLocal().filter(
            (item: any) => typeof item?.id === "string" && item.id.startsWith("gen-"),
          );

          if (localItems.length > 0) {
            data = [...localItems, ...data];
          }
        } else {
          data = this.getFilteredLocal();
        }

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
      const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_STORAGE_NAME) : null;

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

            const list = getLocalData(this.table);

            list.unshift(saved as unknown as GenericRecord);

            setLocalData(this.table, list);

            return { data: saved, error: null };
          } else {
            let errorMsg = `Server error (${res.status})`;
            try {
              const errJson = await res.json();
              if (typeof errJson === "object" && errJson !== null) {
                if (errJson.detail) {
                  errorMsg = String(errJson.detail);
                } else if (errJson.error) {
                  errorMsg = String(errJson.error);
                } else {
                  const msgs = Object.entries(errJson)
                    .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : String(v)}`)
                    .join(" | ");
                  if (msgs) errorMsg = msgs;
                }
              }
            } catch {
              // ignore
            }
            return { data: null as unknown as T, error: new Error(errorMsg) };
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
      // Auto-fallback: For buyers, also send company_registration_number in gst_number so remote servers without migration 0008 persist it
      if (payload.company_registration_number && (!payload.gst_number || payload.gst_number === "")) {
        payload.gst_number = payload.company_registration_number;
      }
      const targetId = (filters["id"] || filters["user_id"]) as string | undefined;

      const isLocalId =
        targetId &&
        (targetId.startsWith("gen-") ||
          targetId.startsWith("user-") ||
          targetId.startsWith("token-"));

      const isOnline = !isLocalId && (await checkBackendHealth());

      const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_STORAGE_NAME) : null;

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
            if (updated && (updated as any).role === "buyer") {
              const cr = (updated as any).company_registration_number || (updated as any).gst_number || (payload.company_registration_number as string) || "";
              (updated as any).company_registration_number = cr;
            }

            const list = getLocalData(table);

            let matched = false;

            const updatedList = list.map((item) => {
              if (
                item.id === (updated as GenericRecord).id ||
                (item.user_id && item.user_id === (updated as GenericRecord).user_id)
              ) {
                matched = true;

                return { ...item, ...updated };
              }

              return item;
            });

            if (!matched) {
              updatedList.unshift(updated as unknown as GenericRecord);
            }

            setLocalData(table, updatedList);

            if (table === "profiles" && typeof window !== "undefined") {
              try {
                const prev = localStorage.getItem(PROFILE_KEY);
                const prevObj = prev ? JSON.parse(prev) : {};
                localStorage.setItem(PROFILE_KEY, JSON.stringify({ ...prevObj, ...updated }));
              } catch {
                localStorage.setItem(PROFILE_KEY, JSON.stringify(updated));
              }
            }

            return { data: updated, error: null };
          } else {
            let errorMsg = `Server error (${res.status})`;

            try {
              const errJson = await res.json();

              if (typeof errJson === "object" && errJson !== null) {
                const msgs = Object.entries(errJson)

                  .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : v}`)

                  .join("; ");

                if (msgs) errorMsg = msgs;
              }
            } catch {
              // ignore
            }

            console.error(`[Django Client] Failed to update ${endpoint}/${targetId}/:`, errorMsg);

            return { data: null as unknown as T, error: new Error(errorMsg) };
          }
        } catch (err) {
          backendOnline = false;

          lastHealthCheck = Date.now();

          console.warn("[Django Client] Network error during update, falling back to local:", err);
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

      if (table === "profiles" && typeof window !== "undefined" && found) {
        try {
          const prev = localStorage.getItem(PROFILE_KEY);
          const prevObj = prev ? JSON.parse(prev) : {};
          localStorage.setItem(PROFILE_KEY, JSON.stringify({ ...prevObj, ...found }));
        } catch {
          localStorage.setItem(PROFILE_KEY, JSON.stringify(found));
        }
      }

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

      const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_STORAGE_NAME) : null;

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

      const token = localStorage.getItem(AUTH_TOKEN_STORAGE_NAME);

      if (!token || token.startsWith("token-")) {
        localStorage.removeItem(USER_KEY);

        localStorage.removeItem(PROFILE_KEY);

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

      const isOnline = await checkBackendHealth();

      if (!isOnline) return { data: { user: null }, error: null };

      try {
        const res = await fetch(`${getDjangoApiBase()}/auth/user/`, {
          headers: {
            Authorization: `Token ${token}`,
          },
        });

        if (res.ok) {
          const body = (await res.json()) as { user?: DjangoUser; profile?: Profile };

          if (body.user) {
            localStorage.setItem(USER_KEY, JSON.stringify(body.user));

            if (body.profile) {
              if (body.profile.role === "buyer") {
                body.profile.company_registration_number = body.profile.company_registration_number || body.profile.gst_number || "";
              }
              localStorage.setItem(PROFILE_KEY, JSON.stringify(body.profile));
            }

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

      const token = localStorage.getItem(AUTH_TOKEN_STORAGE_NAME);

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
      const candidates = activeApiBase
        ? [activeApiBase, ...getCandidateApiBases().filter((b) => b !== activeApiBase)]
        : getCandidateApiBases();

      let lastNetworkErr: any = null;
      let lastApiBase = candidates[0];

      for (const apiBase of candidates) {
        lastApiBase = apiBase;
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

            activeApiBase = apiBase;
            backendOnline = true;
            lastHealthCheck = Date.now();

            localStorage.setItem(AUTH_TOKEN_STORAGE_NAME, body.token);
            localStorage.setItem(USER_KEY, JSON.stringify(body.user));

            if (body.profile) {
              if (body.profile.role === "buyer") {
                body.profile.company_registration_number = body.profile.company_registration_number || body.profile.gst_number || "";
              }
              localStorage.setItem(PROFILE_KEY, JSON.stringify(body.profile));
              const profiles = getLocalData("profiles").filter((p) => p.user_id !== body.user.id);
              profiles.unshift(body.profile as unknown as GenericRecord);
              setLocalData("profiles", profiles);
            }

            notifyAuthSubscribers("SIGNED_IN", { access_token: body.token, user: body.user });

            return {
              data: {
                user: body.user,
                profile: body.profile ?? null,
                session: { access_token: body.token },
              },
              error: null,
            };
          }

          let errorMessage = "Invalid email or password.";
          try {
            const errBody = (await res.json()) as { error?: string; detail?: string };
            errorMessage = errBody.error || errBody.detail || errorMessage;
          } catch {}

          return {
            data: { user: null, profile: null, session: null },
            error: new Error(errorMessage),
          };
        } catch (err) {
          lastNetworkErr = err;
        }
      }

      backendOnline = false;
      lastHealthCheck = Date.now();
      console.error("Login network error across candidates:", lastNetworkErr);

      return {
        data: { user: null, profile: null, session: null },
        error: new Error(`Cannot reach server at ${lastApiBase}. Please check your connection.`),
      };
    },

    async signUp({
      email,

      password,

      role,

      company_name,

      contact_name,

      phone,

      whatsapp,

      country,

      city,

      about,

      industry_categories,

      _options,
    }: {
      email: string;

      password: string;

      role?: string;

      company_name?: string;

      contact_name?: string;

      phone?: string;

      whatsapp?: string;

      country?: string;

      city?: string;

      about?: string;

      industry_categories?: string[];

      _options?: Record<string, unknown>;
    }) {
      const candidates = activeApiBase
        ? [activeApiBase, ...getCandidateApiBases().filter((b) => b !== activeApiBase)]
        : getCandidateApiBases();

      let lastNetworkErr: any = null;
      let lastApiBase = candidates[0];

      for (const apiBase of candidates) {
        lastApiBase = apiBase;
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
              phone,
              whatsapp,
              country,
              city,
              about,
              industry_categories,
            }),
          });

          if (res.ok) {
            const body = (await res.json()) as { token: string; user: DjangoUser; profile?: Profile };
            activeApiBase = apiBase;
            backendOnline = true;
            lastHealthCheck = Date.now();

            localStorage.setItem(AUTH_TOKEN_STORAGE_NAME, body.token);
            localStorage.setItem(USER_KEY, JSON.stringify(body.user));

            if (body.profile) {
              localStorage.setItem(PROFILE_KEY, JSON.stringify(body.profile));
              const profiles = getLocalData("profiles").filter((p) => p.user_id !== body.user.id);
              profiles.unshift(body.profile as unknown as GenericRecord);
              setLocalData("profiles", profiles);
            }

            notifyAuthSubscribers("SIGNED_IN", { access_token: body.token, user: body.user });

            return {
              data: {
                user: body.user,
                profile: body.profile ?? null,
                session: { access_token: body.token },
              },
              error: null,
            };
          }

          let errorMessage = "Registration failed. Please try again.";
          try {
            const errBody = (await res.json()) as {
              error?: string;
              detail?: string;
              email?: string[];
            };
            errorMessage = errBody.error || errBody.detail || errBody.email?.[0] || errorMessage;
          } catch {}

          return {
            data: { user: null, profile: null, session: null },
            error: new Error(errorMessage),
          };
        } catch (err) {
          lastNetworkErr = err;
        }
      }

      backendOnline = false;
      lastHealthCheck = Date.now();
      console.error("Register network error across candidates:", lastNetworkErr);

      return {
        data: { user: null, profile: null, session: null },
        error: new Error(`Cannot reach server at ${lastApiBase}. Please check your connection.`),
      };
    },

    async signOut() {
      const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_STORAGE_NAME) : null;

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
        localStorage.removeItem(AUTH_TOKEN_STORAGE_NAME);

        localStorage.removeItem(USER_KEY);

        localStorage.removeItem(PROFILE_KEY);
      }

      notifyAuthSubscribers("SIGNED_OUT", null);

      return { error: null };
    },

    async deleteAccount(): Promise<{ error: Error | null }> {
      const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_STORAGE_NAME) : null;

      if (!token) {
        return { error: new Error("You must be signed in to delete your account.") };
      }

      try {
        const res = await fetch(`${getDjangoApiBase()}/auth/delete_account/`, {
          method: "DELETE",
          headers: {
            Authorization: `Token ${token}`,
          },
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          return { error: new Error(data.error || data.detail || "Failed to delete account.") };
        }
      } catch (err) {
        return {
          error: err instanceof Error ? err : new Error("Network error while deleting account."),
        };
      }

      if (typeof window !== "undefined") {
        localStorage.removeItem(AUTH_TOKEN_STORAGE_NAME);
        localStorage.removeItem(USER_KEY);
        localStorage.removeItem(PROFILE_KEY);
      }

      notifyAuthSubscribers("SIGNED_OUT", null);

      return { error: null };
    },

    async requestPasswordResetOTP(
      email: string,
    ): Promise<{ success: boolean; message?: string; error?: string }> {
      try {
        const res = await fetch(`${getDjangoApiBase()}/auth/forgot_password/`, {
          method: "POST",

          headers: { "Content-Type": "application/json" },

          body: JSON.stringify({ email: email.trim().toLowerCase() }),
        });

        const rawText = await res.text();

        let data: any = {};

        try {
          data = rawText ? JSON.parse(rawText) : {};
        } catch {
          data = {};
        }

        if (!res.ok) {
          const errMsg =
            data.error ||
            data.detail ||
            (res.status === 404
              ? `No registered account found with email "${email}".`
              : `Server error (${res.status}). Please check your connection.`);

          return { success: false, error: errMsg };
        }

        return { success: true, message: data.message };
      } catch (err: any) {
        return {
          success: false,
          error: err.message || "Network error. Please check your connection.",
        };
      }
    },

    async verifyPasswordResetOTP(
      email: string,
      otpCode: string,
    ): Promise<{ valid: boolean; error?: string }> {
      try {
        const res = await fetch(`${getDjangoApiBase()}/auth/verify_reset_otp/`, {
          method: "POST",

          headers: { "Content-Type": "application/json" },

          body: JSON.stringify({ email: email.trim().toLowerCase(), otp_code: otpCode.trim() }),
        });

        const rawText = await res.text();

        let data: any = {};

        try {
          data = rawText ? JSON.parse(rawText) : {};
        } catch {
          data = {};
        }

        if (!res.ok) {
          return {
            valid: false,
            error: data.error || data.detail || "Invalid or expired verification code.",
          };
        }

        return { valid: true };
      } catch (err: any) {
        return { valid: false, error: err.message || "Network error." };
      }
    },

    async resetPasswordWithOTP(
      email: string,
      otpCode: string,
      newPassword: string,
    ): Promise<{ success: boolean; message?: string; error?: string }> {
      try {
        const res = await fetch(`${getDjangoApiBase()}/auth/reset_password/`, {
          method: "POST",

          headers: { "Content-Type": "application/json" },

          body: JSON.stringify({
            email: email.trim().toLowerCase(),

            otp_code: otpCode.trim(),

            new_password: newPassword,
          }),
        });

        const rawText = await res.text();

        let data: any = {};

        try {
          data = rawText ? JSON.parse(rawText) : {};
        } catch {
          data = {};
        }

        if (!res.ok) {
          return {
            success: false,
            error: data.error || data.detail || "Failed to reset password.",
          };
        }

        return { success: true, message: data.message };
      } catch (err: any) {
        return { success: false, error: err.message || "Network error." };
      }
    },

    async updateFcmToken(fcmToken: string): Promise<boolean> {
      const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_STORAGE_NAME) : null;

      if (!token) return false;

      try {
        const res = await fetch(`${getDjangoApiBase()}/auth/fcm_token/`, {
          method: "POST",

          headers: {
            "Content-Type": "application/json",

            Authorization: `Token ${token}`,
          },

          body: JSON.stringify({ fcm_token: fcmToken }),
        });

        return res.ok;
      } catch (err) {
        console.error("Failed to update FCM token on backend:", err);

        return false;
      }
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

  notifications: {
    async getUnreadCount(): Promise<number> {
      const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_STORAGE_NAME) : null;

      if (!token) return 0;

      try {
        const res = await fetch(`${getDjangoApiBase()}/notifications/unread_count/`, {
          headers: {
            Authorization: `Token ${token}`,
          },
        });

        if (res.status === 401 && typeof window !== "undefined") {
          localStorage.removeItem(AUTH_TOKEN_STORAGE_NAME);

          localStorage.removeItem(USER_KEY);

          localStorage.removeItem(PROFILE_KEY);

          notifyAuthSubscribers("SIGNED_OUT", null);

          return 0;
        }

        if (res.ok) {
          const data = await res.json();

          return data.unread_count ?? 0;
        }
      } catch {
        // ignore
      }

      return 0;
    },

    async markAsRead(id: string): Promise<boolean> {
      const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_STORAGE_NAME) : null;

      if (!token) return false;

      try {
        const res = await fetch(`${getDjangoApiBase()}/notifications/${id}/mark_as_read/`, {
          method: "POST",

          headers: {
            Authorization: `Token ${token}`,

            "Content-Type": "application/json",
          },
        });

        return res.ok;
      } catch {
        return false;
      }
    },

    async markAllAsRead(): Promise<boolean> {
      const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_STORAGE_NAME) : null;

      if (!token) return false;

      try {
        const res = await fetch(`${getDjangoApiBase()}/notifications/mark_all_as_read/`, {
          method: "POST",

          headers: {
            Authorization: `Token ${token}`,

            "Content-Type": "application/json",
          },
        });

        return res.ok;
      } catch {
        return false;
      }
    },

    async sendTestPush(): Promise<{ success: boolean; message: string; has_fcm_token?: boolean }> {
      const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_STORAGE_NAME) : null;
      if (!token) return { success: false, message: "Authentication required" };

      try {
        const res = await fetch(`${getDjangoApiBase()}/notifications/test_push/`, {
          method: "POST",
          headers: {
            Authorization: `Token ${token}`,
            "Content-Type": "application/json",
          },
        });

        if (res.ok) {
          return await res.json();
        }
        return { success: false, message: "Server returned error" };
      } catch (err: any) {
        return { success: false, message: err?.message || "Network error" };
      }
    },
  },

  products: {
    async toggleLike(
      productId: string,
    ): Promise<{ is_liked: boolean; likes_count: number } | null> {
      const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_STORAGE_NAME) : null;

      if (!token) return null;

      try {
        const res = await fetch(
          `${getDjangoApiBase()}/supplier-catalog/${productId}/toggle_like/`,
          {
            method: "POST",

            headers: {
              Authorization: `Token ${token}`,

              "Content-Type": "application/json",
            },
          },
        );

        if (res.ok) {
          return await res.json();
        }
      } catch (err) {
        console.error("toggleLike error:", err);
      }

      return null;
    },

    async requestQuote(
      productId: string,

      payload: { quantity?: number; unit?: string; notes?: string } = {},
    ): Promise<{ success: boolean; message?: string }> {
      const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_STORAGE_NAME) : null;

      if (!token) return { success: false, message: "Please log in to request a quote" };

      try {
        const res = await fetch(
          `${getDjangoApiBase()}/supplier-catalog/${productId}/request_quote/`,
          {
            method: "POST",

            headers: {
              Authorization: `Token ${token}`,

              "Content-Type": "application/json",
            },

            body: JSON.stringify(payload),
          },
        );

        if (res.ok) {
          return { success: true };
        }

        const err = await res.json().catch(() => ({}));

        return {
          success: false,
          message: err.detail || err.error || "Failed to send quote request",
        };
      } catch (err) {
        return { success: false, message: err instanceof Error ? err.message : "Network error" };
      }
    },

    async trackView(productId: string): Promise<boolean> {
      const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_STORAGE_NAME) : null;

      if (!token) return false;

      try {
        const res = await fetch(`${getDjangoApiBase()}/supplier-catalog/${productId}/track_view/`, {
          method: "POST",

          headers: {
            Authorization: `Token ${token}`,

            "Content-Type": "application/json",
          },
        });

        return res.ok;
      } catch {
        return false;
      }
    },

    async trackCatalogView(supplierId: string): Promise<boolean> {
      const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_STORAGE_NAME) : null;

      if (!token) return false;

      try {
        const res = await fetch(
          `${getDjangoApiBase()}/profiles/${supplierId}/track_catalog_view/`,
          {
            method: "POST",

            headers: {
              Authorization: `Token ${token}`,

              "Content-Type": "application/json",
            },
          },
        );

        return res.ok;
      } catch {
        return false;
      }
    },
  },

  rfqs: {
    async unlockLead(rfqId: string): Promise<{ success: boolean; detail?: string }> {
      const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_STORAGE_NAME) : null;

      if (!token) return { success: false, detail: "Authentication required" };

      try {
        const res = await fetch(`${getDjangoApiBase()}/rfq-requests/${rfqId}/unlock_lead/`, {
          method: "POST",

          headers: {
            Authorization: `Token ${token}`,

            "Content-Type": "application/json",
          },
        });

        if (res.ok) {
          const json = await res.json();

          return { success: true, detail: json.detail };
        }

        const errJson = await res.json().catch(() => ({}));

        return {
          success: false,
          detail: errJson.detail || errJson.error || "Failed to unlock lead",
        };
      } catch (err) {
        return { success: false, detail: err instanceof Error ? err.message : "Network error" };
      }
    },
  },

  leadDesks: {
    async getOrCreate(rfqId: string, supplierId?: string, quoteId?: string) {
      const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_STORAGE_NAME) : null;

      if (!token) return { success: false, error: "Authentication required" };

      try {
        const res = await fetch(`${getDjangoApiBase()}/lead-desks/`, {
          method: "POST",

          headers: {
            Authorization: `Token ${token}`,

            "Content-Type": "application/json",
          },

          body: JSON.stringify({ rfq_id: rfqId, supplier_id: supplierId, quote_id: quoteId }),
        });

        const data = await res.json();

        return {
          success: res.ok,
          data,
          error: res.ok ? null : data.error || data.detail || "Failed to initialize trade desk",
        };
      } catch (err) {
        return { success: false, error: err instanceof Error ? err.message : "Network error" };
      }
    },

    async sendMessage(
      deskId: string,
      messageType: string,
      content: string,
      dataPayload: Record<string, unknown> = {},
    ) {
      const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_STORAGE_NAME) : null;

      if (!token) return { success: false, error: "Authentication required" };

      try {
        const res = await fetch(`${getDjangoApiBase()}/lead-desks/${deskId}/send_message/`, {
          method: "POST",

          headers: {
            Authorization: `Token ${token}`,

            "Content-Type": "application/json",
          },

          body: JSON.stringify({ message_type: messageType, content, data_payload: dataPayload }),
        });

        const data = await res.json();

        return {
          success: res.ok,
          data,
          error: res.ok ? null : data.error || data.detail || "Failed to send message",
        };
      } catch (err) {
        return { success: false, error: err instanceof Error ? err.message : "Network error" };
      }
    },

    async acceptCounter(deskId: string) {
      const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_STORAGE_NAME) : null;

      if (!token) return { success: false, error: "Authentication required" };

      try {
        const res = await fetch(`${getDjangoApiBase()}/lead-desks/${deskId}/accept_counter/`, {
          method: "POST",

          headers: {
            Authorization: `Token ${token}`,

            "Content-Type": "application/json",
          },
        });

        const data = await res.json();

        return {
          success: res.ok,
          data,
          error: res.ok ? null : data.error || data.detail || "Failed to accept counter-offer",
        };
      } catch (err) {
        return { success: false, error: err instanceof Error ? err.message : "Network error" };
      }
    },

    async declineCounter(deskId: string) {
      const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_STORAGE_NAME) : null;

      if (!token) return { success: false, error: "Authentication required" };

      try {
        const res = await fetch(`${getDjangoApiBase()}/lead-desks/${deskId}/decline_counter/`, {
          method: "POST",

          headers: {
            Authorization: `Token ${token}`,

            "Content-Type": "application/json",
          },
        });

        const data = await res.json();

        return {
          success: res.ok,
          data,
          error: res.ok ? null : data.error || data.detail || "Failed to decline counter-offer",
        };
      } catch (err) {
        return { success: false, error: err instanceof Error ? err.message : "Network error" };
      }
    },

    async finalizeDeal(deskId: string) {
      const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_STORAGE_NAME) : null;

      if (!token) return { success: false, error: "Authentication required" };

      try {
        const res = await fetch(`${getDjangoApiBase()}/lead-desks/${deskId}/finalize_deal/`, {
          method: "POST",

          headers: {
            Authorization: `Token ${token}`,

            "Content-Type": "application/json",
          },
        });

        const data = await res.json();

        return {
          success: res.ok,
          data,
          error: res.ok ? null : data.error || data.detail || "Failed to finalize deal",
        };
      } catch (err) {
        return { success: false, error: err instanceof Error ? err.message : "Network error" };
      }
    },

    async submitReview(
      deskId: string,
      rating: number,
      reviewTitle: string = "",
      reviewText: string = "",
    ) {
      const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_STORAGE_NAME) : null;

      if (!token) return { success: false, error: "Authentication required" };

      try {
        const res = await fetch(`${getDjangoApiBase()}/lead-desks/${deskId}/submit_review/`, {
          method: "POST",

          headers: {
            Authorization: `Token ${token}`,

            "Content-Type": "application/json",
          },

          body: JSON.stringify({ rating, review_title: reviewTitle, review_text: reviewText }),
        });

        const data = await res.json();

        return {
          success: res.ok,
          data,
          error: res.ok ? null : data.error || data.detail || "Failed to submit review",
        };
      } catch (err) {
        return { success: false, error: err instanceof Error ? err.message : "Network error" };
      }
    },
  },

  supplierReviews: {
    async submit(params: {
      supplierId: string;

      rating: number;

      reviewTitle?: string;

      reviewText?: string;

      rfqId?: string;

      deskId?: string;
    }) {
      const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_STORAGE_NAME) : null;

      if (!token) return { success: false, error: "Authentication required" };

      try {
        const res = await fetch(`${getDjangoApiBase()}/supplier-reviews/`, {
          method: "POST",

          headers: {
            Authorization: `Token ${token}`,

            "Content-Type": "application/json",
          },

          body: JSON.stringify({
            supplier_id: params.supplierId,

            rating: params.rating,

            review_title: params.reviewTitle || "",

            review_text: params.reviewText || "",

            rfq: params.rfqId || null,

            desk: params.deskId || null,
          }),
        });

        const data = await res.json();

        return {
          success: res.ok,
          data,
          error: res.ok ? null : data.detail || data.error || "Failed to submit review",
        };
      } catch (err) {
        return { success: false, error: err instanceof Error ? err.message : "Network error" };
      }
    },
  },

  admin: {
    async getMetrics() {
      const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_STORAGE_NAME) : null;

      if (!token) return { success: false, error: "Authentication required" };

      try {
        const res = await fetch(`${getDjangoApiBase()}/admin/metrics/`, {
          headers: {
            Authorization: `Token ${token}`,

            "Content-Type": "application/json",
          },
        });

        const data = await res.json();

        return {
          success: res.ok,
          data,
          error: res.ok ? null : data.error || data.detail || "Failed to fetch admin metrics",
        };
      } catch (err) {
        return { success: false, error: err instanceof Error ? err.message : "Network error" };
      }
    },

    async recordDeal(payload: {
      rfq_id: string;
      supplier_id?: string;
      deal_price?: number;
      currency?: string;
      rating?: number;
      notes?: string;
    }) {
      const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_STORAGE_NAME) : null;

      if (!token) return { success: false, error: "Authentication required" };

      try {
        const res = await fetch(`${getDjangoApiBase()}/admin/record-deal/`, {
          method: "POST",

          headers: {
            Authorization: `Token ${token}`,

            "Content-Type": "application/json",
          },

          body: JSON.stringify(payload),
        });

        const data = await res.json();

        return {
          success: res.ok,
          data,
          error: res.ok ? null : data.error || data.detail || "Failed to record deal",
        };
      } catch (err) {
        return { success: false, error: err instanceof Error ? err.message : "Network error" };
      }
    },
  },

  payments: {
    async createOrder(payload: { plan: "annual" | "single"; rfq_id?: string }): Promise<{
      order_id?: string;

      amount?: number;

      currency?: string;

      key_id?: string;

      plan?: string;

      rfq_id?: string | null;

      company_name?: string;

      contact_email?: string;

      contact_phone?: string;

      error?: string;
    }> {
      const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_STORAGE_NAME) : null;

      if (!token) return { error: "Please log in to proceed with payment." };

      try {
        const res = await fetch(`${getDjangoApiBase()}/payments/create-order/`, {
          method: "POST",

          headers: {
            Authorization: `Token ${token}`,

            "Content-Type": "application/json",
          },

          body: JSON.stringify(payload),
        });

        const data = await res.json();

        if (!res.ok) {
          return { error: data.error || "Failed to create payment order." };
        }

        return data;
      } catch (err: any) {
        return { error: err.message || "Network error while initializing payment." };
      }
    },

    async verifyPayment(payload: {
      razorpay_order_id: string;

      razorpay_payment_id?: string;

      razorpay_signature?: string;

      plan: string;

      rfq_id?: string;
    }): Promise<{
      status?: string;

      message?: string;

      plan?: string;

      error?: string;
    }> {
      const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_STORAGE_NAME) : null;

      if (!token) return { error: "Please log in." };

      try {
        const res = await fetch(`${getDjangoApiBase()}/payments/verify-payment/`, {
          method: "POST",

          headers: {
            Authorization: `Token ${token}`,

            "Content-Type": "application/json",
          },

          body: JSON.stringify(payload),
        });

        const data = await res.json();

        if (!res.ok) {
          return { error: data.error || "Payment verification failed." };
        }

        return data;
      } catch (err: any) {
        return { error: err.message || "Network error while verifying payment." };
      }
    },

    async createPaymentLink(payload: { plan: "annual" | "single"; rfq_id?: string }): Promise<{
      payment_link_id?: string;
      short_url?: string;
      amount?: number;
      currency?: string;
      plan?: string;
      rfq_id?: string | null;
      sent_to_email?: string;
      sent_to_phone?: string;
      is_mock?: boolean;
      message?: string;
      error?: string;
    }> {
      const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_STORAGE_NAME) : null;
      if (!token) return { error: "Please log in to request a payment link." };

      try {
        const res = await fetch(`${getDjangoApiBase()}/payments/create-payment-link/`, {
          method: "POST",
          headers: {
            Authorization: `Token ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (!res.ok) {
          return { error: data.error || "Failed to send payment link." };
        }
        return data;
      } catch (err: any) {
        return { error: err.message || "Network error while requesting payment link." };
      }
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

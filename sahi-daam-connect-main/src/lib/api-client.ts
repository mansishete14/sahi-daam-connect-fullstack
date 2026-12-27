import { API_BASE_URL } from "./data-mode";

const TOKEN_STORAGE_KEY = "sahi-daam-api-token";

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (token) window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    /* ignore storage errors */
  }
}

type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  auth?: boolean;
  baseUrl?: string;
};

function buildUrl(
  path: string,
  query?: RequestOptions["query"],
  baseUrl: string = API_BASE_URL,
): string {
  const url = new URL(`${baseUrl}${path}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, query, auth = false, baseUrl } = options;
  const headers: Record<string, string> = { accept: "application/json" };

  if (body !== undefined) {
    headers["content-type"] = "application/json";
  }

  if (auth) {
    const token = getAuthToken();
    if (token) headers["authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(buildUrl(path, query, baseUrl), {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
    details?: unknown;
  };

  if (!response.ok) {
    throw new ApiError(
      response.status,
      payload.error || `Request failed with status ${response.status}`,
      payload.details,
    );
  }

  return payload as T;
}

export type ApiPriceRow = {
  crop: string;
  name: string;
  market: string;
  district: string;
  min: number;
  max: number;
  modal: number;
  price: number;
  change: number;
  is_demo: boolean;
};

export type ApiCentre = {
  id: string;
  name: string;
  names: { en: string; mr: string; hi: string };
  district: string;
  lat: number;
  lng: number;
  lanes: number;
  capacityPerHour: number;
  isOpen: boolean;
  maintenanceReason: string | null;
  queue: number;
  waitMin: number;
  loadPct: number;
  loadStatus: "GREEN" | "YELLOW" | "RED";
  load: "LOW" | "MEDIUM" | "HIGH";
};

export type ApiBookingCreateInput = {
  farmerName: string;
  mobile: string;
  village?: string | null;
  crop: string;
  quantity: number;
  vehicleType?: "tractor" | "pickup" | "truck" | "bullock" | null;
  centreId: string;
  bookingDate?: string;
  slotTime: string;
  source?: "APP" | "HELPLINE" | "IVR";
};

export const sahiApi = {
  health: () =>
    apiRequest<{ status: string; database: { status: string; latencyMs?: number } }>("/api/health"),

  auth: {
    requestOtp: (mobile: string) =>
      apiRequest<{ message: string; expiresInSec: number; smsSent: boolean }>(
        "/api/auth/farmer/otp/request",
        { method: "POST", body: { mobile } },
      ),
    verifyOtp: async (mobile: string, otp: string) => {
      const res = await apiRequest<{
        token: string;
        registered: boolean;
        farmer: Record<string, unknown> | null;
      }>("/api/auth/farmer/otp/verify", { method: "POST", body: { mobile, otp } });
      setAuthToken(res.token);
      return res;
    },
    registerFarmer: async (data: Record<string, unknown>) => {
      const res = await apiRequest<{ token: string; farmer: Record<string, unknown> }>(
        "/api/auth/farmer/register",
        { method: "POST", body: data },
      );
      setAuthToken(res.token);
      return res;
    },
    staffLogin: async (email: string, password: string) => {
      const res = await apiRequest<{
        token: string;
        user: { id: string; email: string; fullName: string; role: string; centreId: string | null };
      }>("/api/auth/staff/login", { method: "POST", body: { email, password } });
      setAuthToken(res.token);
      return res;
    },
    me: () => apiRequest<Record<string, unknown>>("/api/auth/me", { auth: true }),
    logout: () => setAuthToken(null),
  },

  centres: {
    list: (includeInactive = false) =>
      apiRequest<{ centres: ApiCentre[] }>("/api/centres", { query: { includeInactive } }),
    recommend: (lat?: number, lng?: number) =>
      apiRequest<{ recommended: unknown; centres: unknown[] }>("/api/centres/recommend", {
        query: { lat, lng },
      }),
    slots: (centreId: string, date?: string) =>
      apiRequest<{ centreId: string; date: string; recommended: unknown; slots: unknown[] }>(
        `/api/centres/${encodeURIComponent(centreId)}/slots`,
        { query: { date } },
      ),
    reroutePlan: (centreId: string, farmers = 1) =>
      apiRequest<{ centre: unknown; plan: unknown }>(
        `/api/centres/${encodeURIComponent(centreId)}/reroute`,
        { query: { farmers } },
      ),
  },

  bookings: {
    create: (data: ApiBookingCreateInput) =>
      apiRequest<{
        booking: Record<string, unknown>;
        ahead: number;
        estimatedWaitMin: number;
        smsSent: boolean;
      }>("/api/bookings", { method: "POST", body: data }),
    lookup: (query: string) =>
      apiRequest<{
        found: boolean;
        booking?: Record<string, unknown>;
        ahead?: number;
        estimatedWaitMin?: number;
      }>("/api/bookings/lookup", { query: { query } }),
    checkIn: (tokenNo: string, lat: number, lng: number) =>
      apiRequest<{ message: string; distanceKm: number; booking: Record<string, unknown> }>(
        `/api/bookings/${encodeURIComponent(tokenNo)}/checkin`,
        { method: "POST", body: { lat, lng } },
      ),
    reroute: (tokenNo: string, targetCentreId: string, slotTime?: string) =>
      apiRequest<{ message: string; booking: Record<string, unknown> }>(
        `/api/bookings/${encodeURIComponent(tokenNo)}/reroute`,
        { method: "POST", body: { targetCentreId, slotTime } },
      ),
    listStaff: (query?: Record<string, string | number | undefined>) =>
      apiRequest<{ total: number; bookings: Record<string, unknown>[] }>("/api/bookings", {
        query,
        auth: true,
      }),
    updateStaff: (id: string, patch: Record<string, unknown>) =>
      apiRequest<{ booking: Record<string, unknown> }>(`/api/bookings/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: patch,
        auth: true,
      }),
  },

  prices: {
    list: (filters?: { crop?: string; district?: string; market?: string }) =>
      apiRequest<{ dataLabel: string; disclaimer: string; prices: ApiPriceRow[] }>("/api/prices", {
        query: filters,
      }),
    trend: (crop: string) =>
      apiRequest<{ crop: string; dataLabel: string; trend: { day: string; price: number }[] }>(
        `/api/prices/${encodeURIComponent(crop)}/trend`,
      ),
  },

  store: {
    products: (filters?: { category?: string; crop?: string; q?: string }) =>
      apiRequest<{ products: Record<string, unknown>[]; note: string }>("/api/store/products", {
        query: filters,
      }),
  },

  analytics: {
    admin: (centreId?: string) =>
      apiRequest<{ scope: unknown; stats: Record<string, number>; congestionForecast: unknown }>(
        "/api/analytics/admin",
        { query: { centreId }, auth: true },
      ),
    gov: () =>
      apiRequest<{ stats: Record<string, number>; centres: unknown[]; cropDistribution: unknown[] }>(
        "/api/analytics/gov",
        { auth: true },
      ),
  },
};

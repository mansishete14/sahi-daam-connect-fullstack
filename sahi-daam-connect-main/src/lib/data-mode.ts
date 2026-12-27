/**
 * Controls whether the app reads/writes mock demo state, the Express REST API,
 * or Supabase.
 * - `VITE_DATA_MODE=api`      -> connects to the Node.js + Express backend (`VITE_API_BASE_URL`)
 * - `VITE_DATA_MODE=supabase` -> connects to Supabase directly
 * - default (`"mock"`)        -> runs cleanly offline with demo data
 */
export type DataMode = "mock" | "api" | "supabase";

const rawMode = import.meta.env["VITE_DATA_MODE"];

export const DATA_MODE: DataMode =
  rawMode === "api" ? "api" : rawMode === "supabase" ? "supabase" : "mock";

export const isMockMode = DATA_MODE === "mock";
export const isApiMode = DATA_MODE === "api";
export const isSupabaseMode = DATA_MODE === "supabase";

export const API_BASE_URL: string = String(
  import.meta.env["VITE_API_BASE_URL"] || "http://localhost:3000",
).replace(/\/+$/, "");

/**
 * Placeholder config for future real SMS-OTP integration (server-side only).
 * Real keys (`SMS_PROVIDER_API_KEY`, `SMS_PROVIDER_SENDER_ID`) must NEVER use
 * the `VITE_` prefix or be bundled into browser code.
 */
export const AUTH_CONFIG = {
  demoOtp: "1234",
  otpLength: isMockMode ? 4 : 6,
} as const;

export function mapsUrlFor(lat: number, lng: number, label: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng} (${label})`)}`;
}

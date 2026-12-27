import type { Lang } from "./types";

const LOCALE_FOR: Record<Lang, string> = {
  mr: "en-IN",
  hi: "en-IN",
  en: "en-IN",
};

/** Formats currency in Indian digit grouping (e.g. ₹1,24,500). */
export function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

/** Formats numbers using Indian digit grouping (en-IN). */
export function formatNumber(value: number, maximumFractionDigits = 0): string {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits }).format(value);
}

/** Formats a date string or Date for the selected language. */
export function formatDate(date: Date | string, lang: Lang): string {
  const parsed = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(parsed.getTime())) return String(date);
  return new Intl.DateTimeFormat(LOCALE_FOR[lang], {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(parsed);
}

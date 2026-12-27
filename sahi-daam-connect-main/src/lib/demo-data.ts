/**
 * Compatibility layer forwarding legacy `@/lib/demo-data` imports to the
 * single source of truth in `@/data/demo`.
 */

import {
  ADMIN_QUEUE_ROWS,
  ADMIN_STATS,
  CENTRE_LOAD,
  CENTRES,
  CONGESTION_FORECAST as DEMO_CONGESTION_FORECAST,
  CROP_DISTRIBUTION,
  CROP_PRICES,
  CROPS as DEMO_CROPS,
  DAILY_PROCUREMENT,
  DEMO_FARMER,
  DISTRICTS as DEMO_DISTRICTS,
  GOV_CENTRES,
  GOV_STATS as DEMO_GOV_STATS,
  PAYMENT_DELAYS,
  PRICE_TREND as DEMO_PRICE_TREND,
  SLOTS as DEMO_SLOTS,
  STORE_CATEGORIES as DEMO_STORE_CATEGORIES,
  STORE_PRODUCTS,
  VEHICLES as DEMO_VEHICLES,
  WAIT_TIME_TREND,
  type AdminQueueRow,
  type Centre,
  type CropId,
} from "@/data/demo";

export type Load = "LOW" | "MEDIUM" | "HIGH";
export type { Centre, CropId };

export const CROPS = DEMO_CROPS.map((c) => ({
  id: c.id,
  en: c.names.en,
  hi: c.names.hi,
  mr: c.names.mr,
  emoji: c.emoji,
}));

export const VEHICLES = DEMO_VEHICLES.map((v) => ({
  id: v.id,
  label: v.names.en,
  capacity: v.capacityLabel.en,
  icon: v.id === "bullock" ? "cart" : v.id === "tractor" ? "tractor" : "truck",
}));

export const DISTRICTS = [...DEMO_DISTRICTS];
export const STATES = ["Maharashtra", "Madhya Pradesh", "Telangana"];

export { CENTRES };

export const FARMER = {
  name: DEMO_FARMER.name,
  mobile: DEMO_FARMER.mobile,
  village: DEMO_FARMER.village,
  district: DEMO_FARMER.district,
  state: DEMO_FARMER.state,
  landArea: DEMO_FARMER.landArea,
  crops: DEMO_FARMER.crops,
  vehicle: DEMO_FARMER.vehicle,
  centreId: DEMO_FARMER.centreId,
};

export const PRICES = CROP_PRICES.map((p) => ({
  crop: p.crop,
  name: p.name,
  price: p.modal,
  min: p.min,
  max: p.max,
  modal: p.modal,
  change: p.change,
  market: p.market,
  district: p.district,
}));

export const PRICE_TREND: Record<string, { day: string; price: number }[]> = DEMO_PRICE_TREND;

export const SLOTS = DEMO_SLOTS.map((s) => ({
  time: s.time,
  waitMin: s.waitMin,
  load: s.load as Load,
}));

export const JOURNEY_STEPS = [
  { id: "booked", label: "Slot Booked", icon: "calendar" },
  { id: "travel", label: "Travel to Centre", icon: "route" },
  { id: "checkin", label: "GPS Check-in", icon: "mapPin" },
  { id: "queue", label: "Queue", icon: "users" },
  { id: "weighed", label: "Crop Weighed", icon: "scale" },
  { id: "quality", label: "Quality Check", icon: "shieldCheck" },
  { id: "procurement", label: "Procurement", icon: "packageCheck" },
  { id: "payment", label: "Payment", icon: "banknote" },
];

export const PAYMENT_STEPS = [
  { label: "Crop Delivered", state: "done" },
  { label: "Weight Verified", state: "done" },
  { label: "Quality Passed", state: "done" },
  { label: "Procurement Approved", state: "done" },
  { label: "Payment Generated", state: "done" },
  { label: "Bank Transfer", state: "active" },
] as const;

export const STORE_CATEGORIES = [...DEMO_STORE_CATEGORIES];
export { STORE_PRODUCTS };

export { ADMIN_STATS };

export type QueueRow = Pick<
  AdminQueueRow,
  "token" | "farmer" | "village" | "qty" | "slot" | "status"
> & {
  crop: string;
  vehicle: string;
};

export const QUEUE_ROWS: QueueRow[] = ADMIN_QUEUE_ROWS.map((r) => ({
  token: r.token,
  farmer: r.farmer,
  village: r.village,
  crop: r.cropLabel,
  qty: r.qty,
  vehicle: r.vehicleLabel,
  slot: r.slot,
  status: r.status,
}));

export const CONGESTION_FORECAST = DEMO_CONGESTION_FORECAST.map((h) => ({
  time: h.time,
  expected: h.expected,
  capacity: h.capacity ?? 25,
}));

export {
  DAILY_PROCUREMENT,
  CROP_DISTRIBUTION,
  CENTRE_LOAD,
  WAIT_TIME_TREND,
  PAYMENT_DELAYS,
  GOV_CENTRES,
};

export const GOV_STATS = {
  totalFarmers: DEMO_GOV_STATS.totalFarmers.toLocaleString("en-IN"),
  totalCentres: DEMO_GOV_STATS.totalCentres,
  todayProcurement: `${DEMO_GOV_STATS.todayProcurementQtl.toLocaleString("en-IN")} Qtl`,
  pendingPayments: `₹${DEMO_GOV_STATS.pendingPaymentsCr} Cr`,
  avgWaiting: `${DEMO_GOV_STATS.avgWaitingMin} min`,
  utilisation: `${DEMO_GOV_STATS.utilisationPct}%`,
};

export const VOICE_QA = [
  {
    q: "माझा नंबर किती आहे?",
    a: "तुमचा टोकन क्रमांक ४७ आहे. सध्या ३८ क्रमांक सुरू आहे.",
    lang: "मराठी",
  },
  {
    q: "Mera slot kab hai?",
    a: "Aapka slot aaj 10:30 baje hai, Shree Krushi Procurement Centre par. Abhi nikalne ki zaroorat nahi hai.",
    lang: "हिंदी",
  },
  {
    q: "Mere paise aaye kya?",
    a: "Aapka ₹94,500 ka payment generate ho gaya hai. Bank transfer processing me hai, 2 din me khaate me aayega.",
    lang: "हिंदी",
  },
  {
    q: "Soybean ka current price kya hai?",
    a: "Soybean ka aaj ka demo bhav ₹5,250 prati quintal hai, kal se 0.8% kam.",
    lang: "हिंदी",
  },
  {
    q: "Nearest procurement centre kaunsa hai?",
    a: "Sabse paas Shree Krushi Procurement Centre hai — 2.8 km. Lekin Wardha Centre me queue kam hai, wait sirf 17 minute.",
    lang: "हिंदी",
  },
  {
    q: "Mera waiting time kitna hai?",
    a: "Aapka anumanit waiting time 22 minute hai. Aap 9ve number par hain.",
    lang: "हिंदी",
  },
  {
    q: "What is my queue position?",
    a: "You are 9th in the queue. Token #38 is being served now, your token is #47.",
    lang: "English",
  },
];

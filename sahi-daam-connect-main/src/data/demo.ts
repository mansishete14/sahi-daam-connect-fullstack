/**
 * Single source of truth for all SAHI DAAM demo / prototype data.
 *
 * Every wait time, load percentage, and congestion status is derived from the
 * shared throughput model in `@/lib/ai` so the Farmer App, Admin Dashboard,
 * Government Command Centre, IVR, and Helpline never contradict each other.
 *
 * All market prices, queue rows, and aggregate statistics are labelled as
 * "Demo data" in the UI — never live government feeds.
 */

import {
  AVG_SERVICE_MIN,
  CAPACITY_PER_HOUR,
  WEIGHING_LANES,
  expectedWait,
  loadLevelFromStatus,
  loadPercent,
  loadStatus,
  type HourlyArrival,
  type LoadLevel,
  type LoadStatus,
  type SlotCandidate,
} from "@/lib/ai";

export type LangText = {
  mr: string;
  hi: string;
  en: string;
};

export type CropId = "soybean" | "rice" | "cotton" | "wheat" | "tur" | "gram";

export type VehicleId = "tractor" | "pickup" | "truck" | "bullock";

export type CropDef = {
  id: CropId;
  emoji: string;
  names: LangText;
};

export const CROPS: readonly CropDef[] = [
  { id: "soybean", emoji: "🌱", names: { mr: "सोयाबीन", hi: "सोयाबीन", en: "Soybean" } },
  { id: "rice", emoji: "🌾", names: { mr: "भात", hi: "धान", en: "Rice" } },
  { id: "cotton", emoji: "🧵", names: { mr: "कापूस", hi: "कपास", en: "Cotton" } },
  { id: "wheat", emoji: "🌿", names: { mr: "गहू", hi: "गेहूँ", en: "Wheat" } },
  { id: "tur", emoji: "🫘", names: { mr: "तूर", hi: "अरहर (तूर)", en: "Tur" } },
  { id: "gram", emoji: "🟡", names: { mr: "हरभरा", hi: "चना", en: "Gram" } },
];

export type VehicleDef = {
  id: VehicleId;
  capacityQtl: number;
  names: LangText;
  capacityLabel: LangText;
};

export const VEHICLES: readonly VehicleDef[] = [
  {
    id: "tractor",
    capacityQtl: 25,
    names: { mr: "ट्रॅक्टर", hi: "ट्रैक्टर", en: "Tractor" },
    capacityLabel: { mr: "२५ क्विंटल पर्यंत", hi: "25 क्विंटल तक", en: "up to 25 qtl" },
  },
  {
    id: "pickup",
    capacityQtl: 15,
    names: { mr: "पिकअप", hi: "पिकअप", en: "Pickup" },
    capacityLabel: { mr: "१५ क्विंटल पर्यंत", hi: "15 क्विंटल तक", en: "up to 15 qtl" },
  },
  {
    id: "truck",
    capacityQtl: 90,
    names: { mr: "ट्रक", hi: "ट्रक", en: "Truck" },
    capacityLabel: { mr: "९० क्विंटल पर्यंत", hi: "90 क्विंटल तक", en: "up to 90 qtl" },
  },
  {
    id: "bullock",
    capacityQtl: 8,
    names: { mr: "बैलगाडी", hi: "बैलगाड़ी", en: "Bullock Cart" },
    capacityLabel: { mr: "८ क्विंटल पर्यंत", hi: "8 क्विंटल तक", en: "up to 8 qtl" },
  },
];

export const DISTRICTS = ["Nagpur", "Wardha", "Bhandara", "Amravati"] as const;
export type DistrictId = (typeof DISTRICTS)[number];

export const DISTRICT_NAMES: Record<DistrictId, LangText> = {
  Nagpur: { mr: "नागपूर", hi: "नागपुर", en: "Nagpur" },
  Wardha: { mr: "वर्धा", hi: "वर्धा", en: "Wardha" },
  Bhandara: { mr: "भंडारा", hi: "भंडारा", en: "Bhandara" },
  Amravati: { mr: "अमरावती", hi: "अमरावती", en: "Amravati" },
};

export type CentreSeed = {
  id: "c-a" | "c-b" | "c-c" | "c-d";
  name: string;
  names: LangText;
  district: DistrictId;
  distanceKm: number;
  travelMin: number;
  queue: number;
  expectedArrivalsPerHour: number;
  lanes: number;
  capacityPerHour: number;
  isOpen: boolean;
  lat: number;
  lng: number;
  x: number;
  y: number;
};

export type Centre = CentreSeed & {
  waitMin: number;
  loadPct: number;
  loadStatus: LoadStatus;
  load: LoadLevel;
  capacity: number;
  status: "Open" | "Closed";
};

function buildCentre(seed: CentreSeed): Centre {
  const waitMin = expectedWait(seed.queue, seed.lanes, AVG_SERVICE_MIN);
  const loadPct = loadPercent(seed.expectedArrivalsPerHour, seed.capacityPerHour);
  const statusCode = loadStatus(loadPct);
  return {
    ...seed,
    waitMin,
    loadPct,
    loadStatus: statusCode,
    load: loadLevelFromStatus(statusCode),
    capacity: seed.capacityPerHour,
    status: seed.isOpen ? "Open" : "Closed",
  };
}

/**
 * Four Maharashtra procurement centres derived from the throughput model:
 * - c-a Nagpur:   queue 24, expected 28/hr vs 25/hr -> 112% RED (HIGH),   wait 58 min
 * - c-b Wardha:   queue  7, expected 12/hr vs 25/hr ->  48% GREEN (LOW),   wait 17 min
 * - c-c Bhandara: queue 15, expected 21/hr vs 25/hr ->  84% YELLOW (MED),  wait 36 min
 * - c-d Amravati: queue  9, expected 14/hr vs 25/hr ->  56% GREEN (LOW),   wait 22 min
 */
export const CENTRES: Centre[] = [
  buildCentre({
    id: "c-a",
    name: "Shree Krushi Procurement Centre, Nagpur",
    names: {
      mr: "श्री कृषी खरेदी केंद्र, नागपूर",
      hi: "श्री कृषि खरीद केंद्र, नागपुर",
      en: "Shree Krushi Procurement Centre, Nagpur",
    },
    district: "Nagpur",
    distanceKm: 2.8,
    travelMin: 12,
    queue: 24,
    expectedArrivalsPerHour: 28,
    lanes: WEIGHING_LANES,
    capacityPerHour: CAPACITY_PER_HOUR,
    isOpen: true,
    lat: 21.1458,
    lng: 79.0882,
    x: 56,
    y: 38,
  }),
  buildCentre({
    id: "c-b",
    name: "Wardha Procurement Centre",
    names: {
      mr: "वर्धा खरेदी केंद्र",
      hi: "वर्धा खरीद केंद्र",
      en: "Wardha Procurement Centre",
    },
    district: "Wardha",
    distanceKm: 4.2,
    travelMin: 18,
    queue: 7,
    expectedArrivalsPerHour: 12,
    lanes: WEIGHING_LANES,
    capacityPerHour: CAPACITY_PER_HOUR,
    isOpen: true,
    lat: 20.7453,
    lng: 78.6022,
    x: 38,
    y: 62,
  }),
  buildCentre({
    id: "c-c",
    name: "Bhandara Procurement Centre",
    names: {
      mr: "भंडारा खरेदी केंद्र",
      hi: "भंडारा खरीद केंद्र",
      en: "Bhandara Procurement Centre",
    },
    district: "Bhandara",
    distanceKm: 6.1,
    travelMin: 24,
    queue: 15,
    expectedArrivalsPerHour: 21,
    lanes: WEIGHING_LANES,
    capacityPerHour: CAPACITY_PER_HOUR,
    isOpen: true,
    lat: 21.1667,
    lng: 79.65,
    x: 80,
    y: 34,
  }),
  buildCentre({
    id: "c-d",
    name: "Amravati Procurement Centre",
    names: {
      mr: "अमरावती खरेदी केंद्र",
      hi: "अमरावती खरीद केंद्र",
      en: "Amravati Procurement Centre",
    },
    district: "Amravati",
    distanceKm: 11.4,
    travelMin: 32,
    queue: 9,
    expectedArrivalsPerHour: 14,
    lanes: WEIGHING_LANES,
    capacityPerHour: CAPACITY_PER_HOUR,
    isOpen: true,
    lat: 20.9374,
    lng: 77.7796,
    x: 18,
    y: 44,
  }),
];

export const THROUGHPUT_MODEL = {
  avgServiceMin: AVG_SERVICE_MIN,
  lanes: WEIGHING_LANES,
  capacityPerHour: CAPACITY_PER_HOUR,
} as const;

export const DEMO_OTP = "1234";

export const DEMO_FARMER = {
  name: "Ramesh Patil",
  mobile: "9822041007",
  village: "Khapa",
  district: "Nagpur" as DistrictId,
  state: "Maharashtra",
  landAreaAcres: 4.5,
  landArea: "4.5 acres",
  defaultCrop: "soybean" as CropId,
  crops: ["soybean", "rice", "cotton", "wheat", "tur", "gram"] as CropId[],
  vehicleId: "tractor" as VehicleId,
  vehicle: "Tractor",
  centreId: "c-a" as Centre["id"],
};

export const DEMO_TOKEN = {
  tokenNumber: 47,
  tokenNo: "SD-047",
  servingNumber: 38,
  farmersAhead: 9,
  centreId: "c-a" as Centre["id"],
  slotTime: "10:30 AM",
  recommendedSlotTime: "11:30 AM",
  crop: "soybean" as CropId,
  quantityQtl: 18,
  waitMin: expectedWait(9, WEIGHING_LANES, AVG_SERVICE_MIN),
};

export type CropPrice = {
  crop: CropId;
  name: string;
  min: number;
  max: number;
  modal: number;
  price: number;
  change: number;
  market: string;
  district: DistrictId;
};

/** Demo Market Data — illustrative MSP-like values, NOT live government rates. */
export const CROP_PRICES: CropPrice[] = [
  {
    crop: "soybean",
    name: "Soybean",
    min: 5050,
    max: 5380,
    modal: 5250,
    price: 5250,
    change: -0.8,
    market: "Nagpur APMC",
    district: "Nagpur",
  },
  {
    crop: "rice",
    name: "Rice",
    min: 3100,
    max: 3390,
    modal: 3250,
    price: 3250,
    change: 2.1,
    market: "Bhandara APMC",
    district: "Bhandara",
  },
  {
    crop: "cotton",
    name: "Cotton",
    min: 6950,
    max: 7420,
    modal: 7200,
    price: 7200,
    change: 1.4,
    market: "Wardha APMC",
    district: "Wardha",
  },
  {
    crop: "wheat",
    name: "Wheat",
    min: 2380,
    max: 2560,
    modal: 2450,
    price: 2450,
    change: 0.4,
    market: "Nagpur APMC",
    district: "Nagpur",
  },
  {
    crop: "tur",
    name: "Tur",
    min: 8250,
    max: 8820,
    modal: 8600,
    price: 8600,
    change: 3.2,
    market: "Amravati APMC",
    district: "Amravati",
  },
  {
    crop: "gram",
    name: "Gram",
    min: 5400,
    max: 5810,
    modal: 5650,
    price: 5650,
    change: 1.1,
    market: "Wardha APMC",
    district: "Wardha",
  },
];

export const PRICE_TREND: Record<CropId, { day: string; price: number }[]> = {
  soybean: [
    { day: "Mon", price: 5180 },
    { day: "Tue", price: 5210 },
    { day: "Wed", price: 5290 },
    { day: "Thu", price: 5320 },
    { day: "Fri", price: 5270 },
    { day: "Sat", price: 5240 },
    { day: "Sun", price: 5250 },
  ],
  rice: [
    { day: "Mon", price: 3120 },
    { day: "Tue", price: 3150 },
    { day: "Wed", price: 3180 },
    { day: "Thu", price: 3190 },
    { day: "Fri", price: 3220 },
    { day: "Sat", price: 3240 },
    { day: "Sun", price: 3250 },
  ],
  cotton: [
    { day: "Mon", price: 7020 },
    { day: "Tue", price: 7080 },
    { day: "Wed", price: 7040 },
    { day: "Thu", price: 7110 },
    { day: "Fri", price: 7160 },
    { day: "Sat", price: 7180 },
    { day: "Sun", price: 7200 },
  ],
  wheat: [
    { day: "Mon", price: 2400 },
    { day: "Tue", price: 2410 },
    { day: "Wed", price: 2420 },
    { day: "Thu", price: 2430 },
    { day: "Fri", price: 2440 },
    { day: "Sat", price: 2445 },
    { day: "Sun", price: 2450 },
  ],
  tur: [
    { day: "Mon", price: 8300 },
    { day: "Tue", price: 8360 },
    { day: "Wed", price: 8420 },
    { day: "Thu", price: 8500 },
    { day: "Fri", price: 8540 },
    { day: "Sat", price: 8580 },
    { day: "Sun", price: 8600 },
  ],
  gram: [
    { day: "Mon", price: 5520 },
    { day: "Tue", price: 5550 },
    { day: "Wed", price: 5580 },
    { day: "Thu", price: 5610 },
    { day: "Fri", price: 5600 },
    { day: "Sat", price: 5630 },
    { day: "Sun", price: 5650 },
  ],
};

export const SLOT_CANDIDATES: SlotCandidate[] = [
  { time: "10:00 AM", minutesFromMidnight: 600, expectedArrivals: 27 },
  { time: "11:30 AM", minutesFromMidnight: 690, expectedArrivals: 9 },
  { time: "12:30 PM", minutesFromMidnight: 750, expectedArrivals: 18 },
  { time: "2:30 PM", minutesFromMidnight: 870, expectedArrivals: 14 },
  { time: "4:00 PM", minutesFromMidnight: 960, expectedArrivals: 11 },
];

export const SLOTS = SLOT_CANDIDATES.map((s) => {
  const waitMin = expectedWait(s.expectedArrivals, WEIGHING_LANES, AVG_SERVICE_MIN);
  const pct = loadPercent(s.expectedArrivals, CAPACITY_PER_HOUR);
  return {
    time: s.time,
    minutesFromMidnight: s.minutesFromMidnight,
    expectedArrivals: s.expectedArrivals,
    waitMin,
    loadPct: pct,
    status: loadStatus(pct),
    load: loadLevelFromStatus(loadStatus(pct)),
  };
});

export type AdminQueueRow = {
  token: number;
  tokenNo: string;
  farmer: string;
  mobile: string;
  village: string;
  crop: CropId;
  cropLabel: string;
  qty: number;
  vehicle: VehicleId;
  vehicleLabel: string;
  slot: string;
  status: "Serving" | "Processing" | "Checked In" | "Waiting" | "Completed" | "Skipped";
};

/** 12 demo queue rows for Nagpur (c-a) — every farmer has a unique 10-digit mobile. */
export const ADMIN_QUEUE_ROWS: AdminQueueRow[] = [
  {
    token: 38,
    tokenNo: "SD-038",
    farmer: "Sunil Deshmukh",
    mobile: "9822041001",
    village: "Kalmeshwar",
    crop: "soybean",
    cropLabel: "Soybean",
    qty: 22,
    vehicle: "tractor",
    vehicleLabel: "Tractor",
    slot: "9:30 AM",
    status: "Serving",
  },
  {
    token: 39,
    tokenNo: "SD-039",
    farmer: "Anita Wankhede",
    mobile: "9822041002",
    village: "Saoner",
    crop: "cotton",
    cropLabel: "Cotton",
    qty: 14,
    vehicle: "pickup",
    vehicleLabel: "Pickup",
    slot: "9:45 AM",
    status: "Processing",
  },
  {
    token: 40,
    tokenNo: "SD-040",
    farmer: "Prakash Gawande",
    mobile: "9822041003",
    village: "Hingna",
    crop: "soybean",
    cropLabel: "Soybean",
    qty: 19,
    vehicle: "tractor",
    vehicleLabel: "Tractor",
    slot: "10:00 AM",
    status: "Checked In",
  },
  {
    token: 41,
    tokenNo: "SD-041",
    farmer: "Vaishali Kale",
    mobile: "9822041004",
    village: "Katol",
    crop: "wheat",
    cropLabel: "Wheat",
    qty: 11,
    vehicle: "pickup",
    vehicleLabel: "Pickup",
    slot: "10:00 AM",
    status: "Checked In",
  },
  {
    token: 42,
    tokenNo: "SD-042",
    farmer: "Devidas Thakre",
    mobile: "9822041005",
    village: "Narkhed",
    crop: "rice",
    cropLabel: "Rice",
    qty: 25,
    vehicle: "truck",
    vehicleLabel: "Truck",
    slot: "10:15 AM",
    status: "Waiting",
  },
  {
    token: 43,
    tokenNo: "SD-043",
    farmer: "Manoj Bhoyar",
    mobile: "9822041006",
    village: "Umred",
    crop: "soybean",
    cropLabel: "Soybean",
    qty: 16,
    vehicle: "tractor",
    vehicleLabel: "Tractor",
    slot: "10:15 AM",
    status: "Waiting",
  },
  {
    token: 44,
    tokenNo: "SD-044",
    farmer: "Shalini Raut",
    mobile: "9822041008",
    village: "Mouda",
    crop: "gram",
    cropLabel: "Gram",
    qty: 9,
    vehicle: "bullock",
    vehicleLabel: "Bullock Cart",
    slot: "10:30 AM",
    status: "Waiting",
  },
  {
    token: 45,
    tokenNo: "SD-045",
    farmer: "Gopal Chavan",
    mobile: "9822041009",
    village: "Parseoni",
    crop: "cotton",
    cropLabel: "Cotton",
    qty: 21,
    vehicle: "tractor",
    vehicleLabel: "Tractor",
    slot: "10:30 AM",
    status: "Waiting",
  },
  {
    token: 46,
    tokenNo: "SD-046",
    farmer: "Nitin Ingle",
    mobile: "9822041010",
    village: "Kuhi",
    crop: "tur",
    cropLabel: "Tur",
    qty: 13,
    vehicle: "pickup",
    vehicleLabel: "Pickup",
    slot: "10:30 AM",
    status: "Waiting",
  },
  {
    token: 47,
    tokenNo: "SD-047",
    farmer: "Ramesh Patil",
    mobile: "9822041007",
    village: "Khapa",
    crop: "soybean",
    cropLabel: "Soybean",
    qty: 18,
    vehicle: "tractor",
    vehicleLabel: "Tractor",
    slot: "10:30 AM",
    status: "Waiting",
  },
  {
    token: 48,
    tokenNo: "SD-048",
    farmer: "Savita Meshram",
    mobile: "9822041011",
    village: "Kamptee",
    crop: "rice",
    cropLabel: "Rice",
    qty: 15,
    vehicle: "pickup",
    vehicleLabel: "Pickup",
    slot: "11:00 AM",
    status: "Waiting",
  },
  {
    token: 49,
    tokenNo: "SD-049",
    farmer: "Rajesh Korde",
    mobile: "9822041012",
    village: "Ramtek",
    crop: "wheat",
    cropLabel: "Wheat",
    qty: 20,
    vehicle: "tractor",
    vehicleLabel: "Tractor",
    slot: "11:30 AM",
    status: "Waiting",
  },
];

export const ADMIN_STATS = {
  registeredFarmers: 186,
  todayBookings: 94,
  checkedIn: 61,
  completed: 38,
  waiting: CENTRES[0]?.queue ?? 24,
  avgProcessingMin: AVG_SERVICE_MIN,
};

export const CONGESTION_FORECAST: HourlyArrival[] = [
  { time: "9 AM", expected: 18, capacity: CAPACITY_PER_HOUR },
  { time: "10 AM", expected: 27, capacity: CAPACITY_PER_HOUR },
  { time: "11 AM", expected: 42, capacity: CAPACITY_PER_HOUR },
  { time: "12 PM", expected: 39, capacity: CAPACITY_PER_HOUR },
  { time: "1 PM", expected: 31, capacity: CAPACITY_PER_HOUR },
  { time: "2 PM", expected: 22, capacity: CAPACITY_PER_HOUR },
  { time: "3 PM", expected: 15, capacity: CAPACITY_PER_HOUR },
];

export const DAILY_PROCUREMENT = [
  { day: "Mon", quintals: 1240, farmers: 62 },
  { day: "Tue", quintals: 1580, farmers: 78 },
  { day: "Wed", quintals: 1420, farmers: 71 },
  { day: "Thu", quintals: 1890, farmers: 94 },
  { day: "Fri", quintals: 2050, farmers: 102 },
  { day: "Sat", quintals: 1760, farmers: 88 },
  { day: "Sun", quintals: 980, farmers: 47 },
];

export const CROP_DISTRIBUTION = [
  { crop: "soybean" as CropId, name: "Soybean", value: 38 },
  { crop: "rice" as CropId, name: "Rice", value: 24 },
  { crop: "cotton" as CropId, name: "Cotton", value: 16 },
  { crop: "wheat" as CropId, name: "Wheat", value: 10 },
  { crop: "tur" as CropId, name: "Tur", value: 7 },
  { crop: "gram" as CropId, name: "Gram", value: 5 },
];

/** Derived directly from CENTRES so gov and farmer views are always identical. */
export const CENTRE_LOAD = CENTRES.map((c) => ({
  id: c.id,
  centre: c.district,
  load: c.loadPct,
  queue: c.queue,
  waitMin: c.waitMin,
  status: c.loadStatus,
}));

export const GOV_CENTRES = CENTRES.map((c) => ({
  id: c.id,
  name: c.name,
  district: c.district,
  status: c.loadStatus,
  queue: c.queue,
  load: c.loadPct,
  waitMin: c.waitMin,
  x: c.x,
  y: c.y,
}));

const avgWaitAll = Math.round(
  CENTRES.reduce((sum, c) => sum + c.waitMin, 0) / Math.max(1, CENTRES.length),
);
const avgUtilAll = Math.round(
  CENTRES.reduce((sum, c) => sum + c.loadPct, 0) / Math.max(1, CENTRES.length),
);

export const GOV_STATS = {
  totalFarmers: 12480,
  totalCentres: CENTRES.length,
  todayProcurementQtl: 8420,
  pendingPaymentsCr: 2.14,
  avgWaitingMin: avgWaitAll,
  utilisationPct: avgUtilAll,
};

export const WAIT_TIME_TREND = [
  { day: "Mon", minutes: 48 },
  { day: "Tue", minutes: 41 },
  { day: "Wed", minutes: 44 },
  { day: "Thu", minutes: 36 },
  { day: "Fri", minutes: 29 },
  { day: "Sat", minutes: 33 },
  { day: "Sun", minutes: avgWaitAll },
];

export const PAYMENT_DELAYS = [
  { stage: "Approval", days: 1 },
  { stage: "Payment Gen.", days: 2 },
  { stage: "Bank Transfer", days: 4 },
  { stage: "Credited", days: 1 },
];

export const STORE_CATEGORIES = ["Seeds", "Fertilizers", "Tools", "Soil Testing"] as const;

export const STORE_PRODUCTS = [
  {
    name: "Certified Soybean Seed (JS-9560)",
    category: "Seeds",
    crops: ["Soybean"],
    info: "State-certified seed lot with germination certificate. Consult your local Krishi Kendra for sowing guidance.",
    availability: "In Stock",
    verified: "Govt. Certified Seed",
  },
  {
    name: "Urea 46% N (Subsidised)",
    category: "Fertilizers",
    crops: ["Wheat", "Rice"],
    info: "Subsidised nitrogen fertiliser. Apply as per your Soil Health Card recommendation from your local Krishi Kendra.",
    availability: "In Stock",
    verified: "Govt. Approved",
  },
  {
    name: "Single Super Phosphate (SSP)",
    category: "Fertilizers",
    crops: ["Soybean", "Cotton"],
    info: "Phosphorus and sulphur source. Consult your local Krishi Kendra and Soil Health Card.",
    availability: "Limited Stock",
    verified: "Govt. Approved",
  },
  {
    name: "Battery Knapsack Sprayer",
    category: "Tools",
    crops: ["All crops"],
    info: "Eligible for equipment subsidy under state farm mechanisation scheme. Check details at Krishi Kendra.",
    availability: "Subsidy Available",
    verified: "Scheme Eligible",
  },
  {
    name: "Rotavator (5 ft)",
    category: "Tools",
    crops: ["All crops"],
    info: "Available on custom hiring centre rental basis.",
    availability: "On Rent",
    verified: "Scheme Eligible",
  },
  {
    name: "Soil Health Card Testing Kit",
    category: "Soil Testing",
    crops: ["All crops"],
    info: "Free soil sample collection and NPK testing through your district Krishi Kendra.",
    availability: "Available",
    verified: "Govt. Programme",
  },
];

export function cropPriceFor(cropId: CropId): number {
  return CROP_PRICES.find((p) => p.crop === cropId)?.modal ?? 0;
}

export function centreById(centreId: string): Centre {
  return CENTRES.find((c) => c.id === centreId) ?? (CENTRES[0] as Centre);
}

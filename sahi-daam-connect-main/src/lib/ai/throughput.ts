/**
 * Rule-based throughput & "AI" recommendation functions for SAHI DAAM.
 *
 * All functions are pure and deterministic so they can be unit-tested and
 * swapped later for trained ML models (e.g. LSTM / XGBoost) once real
 * procurement arrival logs exist.
 */

export const AVG_SERVICE_MIN = 17;
export const WEIGHING_LANES = 7;
/** ≈ 25 farmers/hour with 7 parallel lanes and 17 min end-to-end processing. */
export const CAPACITY_PER_HOUR = Math.round((60 / AVG_SERVICE_MIN) * WEIGHING_LANES);
/** ≈ 2.4 minutes per token completion across 7 parallel lanes. */
export const MIN_PER_TOKEN = Math.round((AVG_SERVICE_MIN / WEIGHING_LANES) * 10) / 10;
/** Extra buffer added when farmers are redirected to an alternate centre. */
export const REROUTE_EXTRA_WAIT_MIN = 6;

export type LoadStatus = "GREEN" | "YELLOW" | "RED";
export type LoadLevel = "LOW" | "MEDIUM" | "HIGH";

export type SlotCandidate = {
  time: string;
  /** 24-hour minutes from midnight for reliable tie-breaking (e.g. 600 for 10:00 AM). */
  minutesFromMidnight: number;
  expectedArrivals: number;
  waitMin?: number;
};

export type HourlyArrival = {
  time: string;
  expected: number;
  capacity?: number;
};

export type CentreCandidate = {
  id: string;
  name: string;
  distanceKm: number;
  queue: number;
  lanes?: number;
  capacityPerHour?: number;
  isOpen?: boolean;
};

export type RecommendedSlotResult = {
  slot: SlotCandidate;
  waitMin: number;
  loadPct: number;
  status: LoadStatus;
  reasonKey: string;
};

export type CongestionForecastResult = {
  peakHour: string;
  peakExpected: number;
  capacity: number;
  loadPct: number;
  status: LoadStatus;
  overflowFarmers: number;
  recommendation: string;
};

export type RankedCentre = {
  centre: CentreCandidate;
  waitMin: number;
  loadPct: number;
  status: LoadStatus;
  score: number;
};

export type ReroutePlanResult = {
  fromCentreId: string;
  targetCentre: CentreCandidate | null;
  farmersToShift: number;
  baseWaitMin: number;
  extraWaitMin: number;
  projectedWaitMin: number;
};

/** Expected waiting time in minutes: farmersAhead × avgServiceMin ÷ lanes (rounded). */
export function expectedWait(
  farmersAhead: number,
  lanes: number = WEIGHING_LANES,
  avgServiceMin: number = AVG_SERVICE_MIN,
): number {
  if (farmersAhead <= 0 || lanes <= 0 || avgServiceMin <= 0) return 0;
  return Math.round((farmersAhead * avgServiceMin) / lanes);
}

/** Capacity utilization percentage: expectedArrivals ÷ capacityPerHour × 100 (rounded). */
export function loadPercent(
  expectedArrivals: number,
  capacityPerHour: number = CAPACITY_PER_HOUR,
): number {
  if (expectedArrivals <= 0 || capacityPerHour <= 0) return 0;
  return Math.round((expectedArrivals / capacityPerHour) * 100);
}

/** Status thresholds: <70 GREEN, 70–100 YELLOW, >100 RED. */
export function loadStatus(pct: number): LoadStatus {
  if (pct < 70) return "GREEN";
  if (pct <= 100) return "YELLOW";
  return "RED";
}

/** Human-friendly load level mapped from the exact same thresholds as loadStatus. */
export function loadLevelFromStatus(status: LoadStatus): LoadLevel {
  if (status === "GREEN") return "LOW";
  if (status === "YELLOW") return "MEDIUM";
  return "HIGH";
}

/**
 * Picks the slot with the lowest expected wait time.
 * Tie-breaker: earliest slot (smallest minutesFromMidnight).
 */
export function recommendSlot(
  slots: readonly SlotCandidate[],
  centreLoadPct: number = 0,
  lanes: number = WEIGHING_LANES,
  capacityPerHour: number = CAPACITY_PER_HOUR,
): RecommendedSlotResult | null {
  const first = slots[0];
  if (!first) return null;

  const multiplier = centreLoadPct > 100 ? 1.15 : centreLoadPct >= 70 ? 1.05 : 1;

  const scored = slots.map((slot) => {
    const baseWait = slot.waitMin ?? expectedWait(slot.expectedArrivals, lanes);
    const waitMin = Math.round(baseWait * multiplier);
    const loadPct = loadPercent(slot.expectedArrivals, capacityPerHour);
    const status = loadStatus(loadPct);
    return { slot, waitMin, loadPct, status };
  });

  scored.sort((a, b) => {
    if (a.waitMin !== b.waitMin) return a.waitMin - b.waitMin;
    return a.slot.minutesFromMidnight - b.slot.minutesFromMidnight;
  });

  const best = scored[0];
  if (!best) return null;

  const reasonKey =
    best.status === "GREEN"
      ? "ai.reason.lowestCrowd"
      : best.status === "YELLOW"
        ? "ai.reason.moderateWait"
        : "ai.reason.bestAvailable";

  return {
    slot: best.slot,
    waitMin: best.waitMin,
    loadPct: best.loadPct,
    status: best.status,
    reasonKey,
  };
}

/** Analyses hourly expected arrivals against capacity to find the peak congestion window. */
export function forecastCongestion(
  hourlyArrivals: readonly HourlyArrival[],
  capacity: number = CAPACITY_PER_HOUR,
): CongestionForecastResult | null {
  const first = hourlyArrivals[0];
  if (!first) return null;

  let peak = first;
  for (const row of hourlyArrivals) {
    if (row.expected > peak.expected) peak = row;
  }

  const effectiveCapacity = peak.capacity ?? capacity;
  const pct = loadPercent(peak.expected, effectiveCapacity);
  const status = loadStatus(pct);
  const overflowFarmers = Math.max(0, peak.expected - effectiveCapacity);

  const recommendation =
    status === "RED"
      ? `Shift ${overflowFarmers} farmers to a nearby low-load centre during ${peak.time}`
      : status === "YELLOW"
        ? `Monitor ${peak.time}; consider nudging flexible bookings to off-peak slots`
        : "Operations normal across all forecast hours";

  return {
    peakHour: peak.time,
    peakExpected: peak.expected,
    capacity: effectiveCapacity,
    loadPct: pct,
    status,
    overflowFarmers,
    recommendation,
  };
}

/**
 * Ranks open procurement centres by combined score: distance (km) + expected wait (min).
 * Lower score is better. Closed centres are ranked after open ones.
 */
export function bestCentre(
  centres: readonly CentreCandidate[],
  farmerLocation?: {
    lat: number;
    lng: number;
    centreCoords?: Record<string, { lat: number; lng: number }>;
  },
): RankedCentre | null {
  const ranked = rankCentres(centres, farmerLocation);
  return ranked[0] ?? null;
}

/** Returns all centres sorted by (distanceKm + waitMin) ascending, open centres first. */
export function rankCentres(
  centres: readonly CentreCandidate[],
  farmerLocation?: {
    lat: number;
    lng: number;
    centreCoords?: Record<string, { lat: number; lng: number }>;
  },
): RankedCentre[] {
  const items = centres.map((centre) => {
    let distanceKm = centre.distanceKm;
    const coords = farmerLocation?.centreCoords?.[centre.id];
    if (farmerLocation && coords) {
      distanceKm = haversineKm(farmerLocation.lat, farmerLocation.lng, coords.lat, coords.lng);
    }

    const waitMin = expectedWait(centre.queue, centre.lanes ?? WEIGHING_LANES);
    const loadPct = loadPercent(centre.queue, centre.capacityPerHour ?? CAPACITY_PER_HOUR);
    const status = loadStatus(loadPct);
    const score = Math.round((distanceKm + waitMin) * 10) / 10;

    return { centre: { ...centre, distanceKm }, waitMin, loadPct, status, score };
  });

  items.sort((a, b) => {
    const openA = a.centre.isOpen !== false ? 0 : 1;
    const openB = b.centre.isOpen !== false ? 0 : 1;
    if (openA !== openB) return openA - openB;
    if (a.score !== b.score) return a.score - b.score;
    return a.centre.distanceKm - b.centre.distanceKm;
  });

  return items;
}

/**
 * Computes a re-route suggestion from an overloaded/closed centre to the least
 * crowded open alternate centre, adding REROUTE_EXTRA_WAIT_MIN (+6 min).
 */
export function reroutePlan(
  overloadedCentre: CentreCandidate,
  otherCentres: readonly CentreCandidate[],
  nFarmers: number,
): ReroutePlanResult {
  const candidates = otherCentres.filter((c) => c.id !== overloadedCentre.id && c.isOpen !== false);
  const target = bestCentre(candidates)?.centre ?? null;

  if (!target) {
    return {
      fromCentreId: overloadedCentre.id,
      targetCentre: null,
      farmersToShift: 0,
      baseWaitMin: 0,
      extraWaitMin: 0,
      projectedWaitMin: 0,
    };
  }

  const baseWaitMin = expectedWait(target.queue, target.lanes ?? WEIGHING_LANES);
  const extraWaitMin = nFarmers > 0 ? REROUTE_EXTRA_WAIT_MIN : 0;

  return {
    fromCentreId: overloadedCentre.id,
    targetCentre: target,
    farmersToShift: Math.max(0, nFarmers),
    baseWaitMin,
    extraWaitMin,
    projectedWaitMin: baseWaitMin + extraWaitMin,
  };
}

/** Great-circle distance in km rounded to 1 decimal place. */
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(r * c * 10) / 10;
}

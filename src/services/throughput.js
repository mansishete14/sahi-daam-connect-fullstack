/**
 * Rule-based throughput & AI recommendation engine for SAHI DAAM.
 * Deterministic port of the frontend model (`src/lib/ai/throughput.ts`) so
 * Farmer App, Admin Dashboard, Gov Dashboard, Helpline, and IVR stay aligned.
 */

const AVG_SERVICE_MIN = 17;
const WEIGHING_LANES = 7;
const CAPACITY_PER_HOUR = Math.round((60 / AVG_SERVICE_MIN) * WEIGHING_LANES);
const MIN_PER_TOKEN = Math.round((AVG_SERVICE_MIN / WEIGHING_LANES) * 10) / 10;
const REROUTE_EXTRA_WAIT_MIN = 6;

const DEFAULT_SLOT_CANDIDATES = [
  { time: '10:00 AM', minutesFromMidnight: 600, expectedArrivals: 27 },
  { time: '11:30 AM', minutesFromMidnight: 690, expectedArrivals: 9 },
  { time: '12:30 PM', minutesFromMidnight: 750, expectedArrivals: 18 },
  { time: '2:30 PM', minutesFromMidnight: 870, expectedArrivals: 14 },
  { time: '4:00 PM', minutesFromMidnight: 960, expectedArrivals: 11 },
];

const DEFAULT_HOURLY_ARRIVALS = [
  { time: '9 AM', expected: 18, capacity: CAPACITY_PER_HOUR },
  { time: '10 AM', expected: 27, capacity: CAPACITY_PER_HOUR },
  { time: '11 AM', expected: 42, capacity: CAPACITY_PER_HOUR },
  { time: '12 PM', expected: 39, capacity: CAPACITY_PER_HOUR },
  { time: '1 PM', expected: 31, capacity: CAPACITY_PER_HOUR },
  { time: '2 PM', expected: 22, capacity: CAPACITY_PER_HOUR },
  { time: '3 PM', expected: 15, capacity: CAPACITY_PER_HOUR },
];

function expectedWait(farmersAhead, lanes = WEIGHING_LANES, avgServiceMin = AVG_SERVICE_MIN) {
  if (farmersAhead <= 0 || lanes <= 0 || avgServiceMin <= 0) return 0;
  return Math.round((farmersAhead * avgServiceMin) / lanes);
}

function loadPercent(expectedArrivals, capacityPerHour = CAPACITY_PER_HOUR) {
  if (expectedArrivals <= 0 || capacityPerHour <= 0) return 0;
  return Math.round((expectedArrivals / capacityPerHour) * 100);
}

function loadStatus(pct) {
  if (pct < 70) return 'GREEN';
  if (pct <= 100) return 'YELLOW';
  return 'RED';
}

function loadLevelFromStatus(status) {
  if (status === 'GREEN') return 'LOW';
  if (status === 'YELLOW') return 'MEDIUM';
  return 'HIGH';
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const r = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(r * c * 10) / 10;
}

function recommendSlot(
  slots = DEFAULT_SLOT_CANDIDATES,
  centreLoadPct = 0,
  lanes = WEIGHING_LANES,
  capacityPerHour = CAPACITY_PER_HOUR,
) {
  if (!slots || slots.length === 0) return null;

  const multiplier = centreLoadPct > 100 ? 1.15 : centreLoadPct >= 70 ? 1.05 : 1;

  const scored = slots.map((slot) => {
    const baseWait = slot.waitMin ?? expectedWait(slot.expectedArrivals, lanes);
    const waitMin = Math.round(baseWait * multiplier);
    const loadPct = loadPercent(slot.expectedArrivals, capacityPerHour);
    const status = loadStatus(loadPct);
    return {
      slot,
      waitMin,
      loadPct,
      status,
      load: loadLevelFromStatus(status),
    };
  });

  scored.sort((a, b) => {
    if (a.waitMin !== b.waitMin) return a.waitMin - b.waitMin;
    return a.slot.minutesFromMidnight - b.slot.minutesFromMidnight;
  });

  const best = scored[0];
  const reasonKey =
    best.status === 'GREEN'
      ? 'ai.reason.lowestCrowd'
      : best.status === 'YELLOW'
        ? 'ai.reason.moderateWait'
        : 'ai.reason.bestAvailable';

  return {
    recommended: {
      ...best,
      reasonKey,
    },
    slots: scored,
  };
}

function forecastCongestion(hourlyArrivals = DEFAULT_HOURLY_ARRIVALS, capacity = CAPACITY_PER_HOUR) {
  if (!hourlyArrivals || hourlyArrivals.length === 0) return null;

  let peak = hourlyArrivals[0];
  for (const row of hourlyArrivals) {
    if (row.expected > peak.expected) peak = row;
  }

  const effectiveCapacity = peak.capacity ?? capacity;
  const pct = loadPercent(peak.expected, effectiveCapacity);
  const status = loadStatus(pct);
  const overflowFarmers = Math.max(0, peak.expected - effectiveCapacity);

  const recommendation =
    status === 'RED'
      ? `Shift ${overflowFarmers} farmers to a nearby low-load centre during ${peak.time}`
      : status === 'YELLOW'
        ? `Monitor ${peak.time}; consider nudging flexible bookings to off-peak slots`
        : 'Operations normal across all forecast hours';

  return {
    peakHour: peak.time,
    peakExpected: peak.expected,
    capacity: effectiveCapacity,
    loadPct: pct,
    status,
    load: loadLevelFromStatus(status),
    overflowFarmers,
    recommendation,
    hourly: hourlyArrivals,
  };
}

function rankCentres(centres, farmerLocation = null) {
  const items = centres.map((centre) => {
    let distanceKm = Number(centre.distanceKm ?? 0);
    if (
      farmerLocation &&
      Number.isFinite(farmerLocation.lat) &&
      Number.isFinite(farmerLocation.lng) &&
      Number.isFinite(Number(centre.lat)) &&
      Number.isFinite(Number(centre.lng))
    ) {
      distanceKm = haversineKm(
        farmerLocation.lat,
        farmerLocation.lng,
        Number(centre.lat),
        Number(centre.lng),
      );
    }

    const queue = Number(centre.queue ?? 0);
    const lanes = Number(centre.lanes ?? WEIGHING_LANES);
    const capacityPerHour = Number(centre.capacityPerHour ?? CAPACITY_PER_HOUR);
    const waitMin = expectedWait(queue, lanes);
    const loadPct = loadPercent(queue, capacityPerHour);
    const status = loadStatus(loadPct);
    const score = Math.round((distanceKm + waitMin) * 10) / 10;

    return {
      centre: { ...centre, distanceKm, queue, lanes, capacityPerHour },
      waitMin,
      loadPct,
      status,
      load: loadLevelFromStatus(status),
      score,
    };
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

function bestCentre(centres, farmerLocation = null) {
  return rankCentres(centres, farmerLocation)[0] ?? null;
}

function reroutePlan(overloadedCentre, otherCentres, nFarmers = 1) {
  const candidates = otherCentres.filter(
    (c) => c.id !== overloadedCentre.id && c.isOpen !== false,
  );
  const best = bestCentre(candidates);
  const target = best ? best.centre : null;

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

module.exports = {
  AVG_SERVICE_MIN,
  WEIGHING_LANES,
  CAPACITY_PER_HOUR,
  MIN_PER_TOKEN,
  REROUTE_EXTRA_WAIT_MIN,
  DEFAULT_SLOT_CANDIDATES,
  DEFAULT_HOURLY_ARRIVALS,
  expectedWait,
  loadPercent,
  loadStatus,
  loadLevelFromStatus,
  haversineKm,
  recommendSlot,
  forecastCongestion,
  rankCentres,
  bestCentre,
  reroutePlan,
};

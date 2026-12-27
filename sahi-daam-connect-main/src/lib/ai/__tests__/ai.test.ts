import { describe, expect, it } from "vitest";

import {
  AVG_SERVICE_MIN,
  CAPACITY_PER_HOUR,
  MIN_PER_TOKEN,
  REROUTE_EXTRA_WAIT_MIN,
  WEIGHING_LANES,
  bestCentre,
  expectedWait,
  forecastCongestion,
  loadPercent,
  loadStatus,
  recommendSlot,
  reroutePlan,
} from "../throughput";
import { CENTRES, CONGESTION_FORECAST, GOV_CENTRES, SLOT_CANDIDATES } from "@/data/demo";

describe("throughput constants & formulas", () => {
  it("uses the documented 17 min / 7 lanes ≈ 25 farmers/hour model", () => {
    expect(AVG_SERVICE_MIN).toBe(17);
    expect(WEIGHING_LANES).toBe(7);
    expect(CAPACITY_PER_HOUR).toBe(25);
    expect(MIN_PER_TOKEN).toBe(2.4);
  });

  it("computes expectedWait(farmersAhead, lanes, avgServiceMin) rounded", () => {
    expect(expectedWait(0, 7, 17)).toBe(0);
    expect(expectedWait(-5, 7, 17)).toBe(0);
    expect(expectedWait(7, 7, 17)).toBe(17);
    expect(expectedWait(9, 7, 17)).toBe(22);
    expect(expectedWait(15, 7, 17)).toBe(36);
    expect(expectedWait(24, 7, 17)).toBe(58);
  });

  it("computes loadPercent and exact status thresholds", () => {
    expect(loadPercent(0, 25)).toBe(0);
    expect(loadPercent(12, 25)).toBe(48);
    expect(loadPercent(21, 25)).toBe(84);
    expect(loadPercent(28, 25)).toBe(112);

    expect(loadStatus(69)).toBe("GREEN");
    expect(loadStatus(70)).toBe("YELLOW");
    expect(loadStatus(100)).toBe("YELLOW");
    expect(loadStatus(101)).toBe("RED");
  });
});

describe("recommendSlot", () => {
  it("picks the slot with the lowest expected wait", () => {
    const result = recommendSlot(SLOT_CANDIDATES, 112);
    expect(result).not.toBeNull();
    expect(result?.slot.time).toBe("11:30 AM");
    expect(result?.status).toBe("GREEN");
  });

  it("tie-breaks equal waits by earliest slot time", () => {
    const result = recommendSlot([
      { time: "2:00 PM", minutesFromMidnight: 840, expectedArrivals: 10 },
      { time: "10:00 AM", minutesFromMidnight: 600, expectedArrivals: 10 },
    ]);
    expect(result?.slot.time).toBe("10:00 AM");
  });

  it("returns null for an empty slot list", () => {
    expect(recommendSlot([])).toBeNull();
  });
});

describe("forecastCongestion", () => {
  it("identifies the peak hour and overflow farmers", () => {
    const forecast = forecastCongestion(CONGESTION_FORECAST, CAPACITY_PER_HOUR);
    expect(forecast).not.toBeNull();
    expect(forecast?.peakHour).toBe("11 AM");
    expect(forecast?.peakExpected).toBe(42);
    expect(forecast?.loadPct).toBe(168);
    expect(forecast?.status).toBe("RED");
    expect(forecast?.overflowFarmers).toBe(17);
  });

  it("returns null for empty input", () => {
    expect(forecastCongestion([])).toBeNull();
  });
});

describe("bestCentre & reroutePlan", () => {
  it("ranks open centres by distance + wait time", () => {
    const best = bestCentre(CENTRES);
    expect(best?.centre.id).toBe("c-b"); // Wardha: 4.2 km + 17 min = 21.2
  });

  it("creates a reroute plan adding +6 min extra wait", () => {
    const overloaded = CENTRES[0]!;
    const plan = reroutePlan(overloaded, CENTRES, 12);
    expect(plan.targetCentre?.id).toBe("c-b");
    expect(plan.extraWaitMin).toBe(REROUTE_EXTRA_WAIT_MIN);
    expect(plan.projectedWaitMin).toBe(plan.baseWaitMin + 6);
  });

  it("keeps farmer centres and gov centres strictly consistent", () => {
    for (const c of CENTRES) {
      const gov = GOV_CENTRES.find((g) => g.id === c.id);
      expect(gov).toBeDefined();
      expect(gov?.queue).toBe(c.queue);
      expect(gov?.load).toBe(c.loadPct);
      expect(gov?.status).toBe(c.loadStatus);
      expect(gov?.waitMin).toBe(c.waitMin);
    }
  });
});

const test = require('node:test');
const assert = require('node:assert/strict');
const {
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
} = require('../src/services/throughput');

test('expectedWait computes rounded wait time across parallel lanes', () => {
  assert.equal(expectedWait(0), 0);
  assert.equal(expectedWait(-5), 0);
  assert.equal(expectedWait(24, 7, 17), 58);
  assert.equal(expectedWait(7, 7, 17), 17);
  assert.equal(expectedWait(9, 7, 17), 22);
});

test('loadPercent and loadStatus follow thresholds (<70 GREEN, 70-100 YELLOW, >100 RED)', () => {
  assert.equal(loadPercent(0, 25), 0);
  assert.equal(loadPercent(12, 25), 48);
  assert.equal(loadPercent(21, 25), 84);
  assert.equal(loadPercent(28, 25), 112);

  assert.equal(loadStatus(48), 'GREEN');
  assert.equal(loadStatus(70), 'YELLOW');
  assert.equal(loadStatus(100), 'YELLOW');
  assert.equal(loadStatus(101), 'RED');

  assert.equal(loadLevelFromStatus('GREEN'), 'LOW');
  assert.equal(loadLevelFromStatus('YELLOW'), 'MEDIUM');
  assert.equal(loadLevelFromStatus('RED'), 'HIGH');
});

test('haversineKm calculates approximate distance accurately', () => {
  assert.equal(haversineKm(21.1458, 79.0882, 21.1458, 79.0882), 0);
  const nagpurToWardha = haversineKm(21.1458, 79.0882, 20.7453, 78.6022);
  assert.ok(nagpurToWardha > 60 && nagpurToWardha < 75, `got ${nagpurToWardha}`);
});

test('recommendSlot selects slot with lowest expected wait and earliest tie-breaker', () => {
  const res = recommendSlot(
    [
      { time: '10:00 AM', minutesFromMidnight: 600, expectedArrivals: 27 },
      { time: '11:30 AM', minutesFromMidnight: 690, expectedArrivals: 9 },
      { time: '12:30 PM', minutesFromMidnight: 750, expectedArrivals: 9 },
    ],
    48,
  );
  assert.equal(res.recommended.slot.time, '11:30 AM');
  assert.equal(res.recommended.status, 'GREEN');
  assert.equal(res.recommended.reasonKey, 'ai.reason.lowestCrowd');
  assert.equal(res.slots.length, 3);
});

test('forecastCongestion identifies peak window and overflow count', () => {
  const result = forecastCongestion(
    [
      { time: '9 AM', expected: 18, capacity: 25 },
      { time: '11 AM', expected: 42, capacity: 25 },
      { time: '2 PM', expected: 15, capacity: 25 },
    ],
    25,
  );
  assert.equal(result.peakHour, '11 AM');
  assert.equal(result.overflowFarmers, 17);
  assert.equal(result.status, 'RED');
  assert.match(result.recommendation, /Shift 17 farmers/);
});

test('rankCentres and bestCentre prioritize open centres with lowest score', () => {
  const centres = [
    { id: 'c-a', name: 'Nagpur', distanceKm: 2.8, queue: 24, isOpen: true },
    { id: 'c-b', name: 'Wardha', distanceKm: 4.2, queue: 7, isOpen: true },
    { id: 'c-x', name: 'Closed', distanceKm: 0.5, queue: 0, isOpen: false },
  ];
  const ranked = rankCentres(centres);
  assert.equal(ranked[0].centre.id, 'c-b');
  assert.equal(ranked[2].centre.id, 'c-x');
  assert.equal(bestCentre(centres).centre.id, 'c-b');
});

test('reroutePlan redirects to least-crowded open alternate with +6 min buffer', () => {
  const overloaded = { id: 'c-a', name: 'Nagpur', distanceKm: 2.8, queue: 24, isOpen: true };
  const others = [
    overloaded,
    { id: 'c-b', name: 'Wardha', distanceKm: 4.2, queue: 7, isOpen: true },
    { id: 'c-c', name: 'Bhandara', distanceKm: 6.1, queue: 15, isOpen: true },
  ];
  const plan = reroutePlan(overloaded, others, 5);
  assert.equal(plan.targetCentre.id, 'c-b');
  assert.equal(plan.baseWaitMin, 17);
  assert.equal(plan.extraWaitMin, 6);
  assert.equal(plan.projectedWaitMin, 23);
});

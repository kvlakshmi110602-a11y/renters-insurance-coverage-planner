"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { DEFAULT_PLAN, analyze, sensitivity, createStore } = require("../lib/renters");

test("default inventory totals $35,000 across five categories", () => {
  const a = analyze({});
  assert.equal(a.inventoryCents, 3500000);
  assert.equal(a.recommendedLimitCents, 3500000);
  assert.equal(a.propertyGapCents, 1500000);
  assert.ok(Math.abs(a.coverageRatio - 20 / 35) < 1e-9);
});

test("total loss pays limit minus deductible; renter absorbs the gap", () => {
  const a = analyze({});
  assert.equal(a.totalLossPayoutCents, 1950000); // $20,000 - $500
  assert.equal(a.totalLossOutOfPocketCents, 1550000); // $15,000 gap + $500
});

test("recommended limit rounds inventory up to the next $5,000", () => {
  const a = analyze({ otherBelongingsCents: 510000 }); // $35,100 inventory
  assert.equal(a.inventoryCents, 3510000);
  assert.equal(a.recommendedLimitCents, 4000000);
});

test("ACV values belongings after depreciation", () => {
  const a = analyze({});
  assert.equal(a.acvCents, 2100000); // $35,000 at 40% depreciation
});

test("at the full limit, ACV pays far less than replacement cost", () => {
  const full = { currentPropertyLimitCents: 3500000 };
  assert.equal(analyze(full).totalLossPayoutCents, 3450000);
  assert.equal(analyze({ ...full, replacementCost: false }).totalLossPayoutCents, 2050000);
});

test("liability recommendation is at least $300k and covers assets", () => {
  assert.equal(analyze({}).recommendedLiabilityCents, 30000000);
  assert.equal(analyze({ assetsToProtectCents: 40000000 }).recommendedLiabilityCents, 50000000);
  assert.equal(analyze({ assetsToProtectCents: 200000000 }).recommendedLiabilityCents, 100000000);
  assert.equal(analyze({}).liabilityGapCents, 20000000);
});

test("loss of use converts to months of rent plus extra living costs", () => {
  const a = analyze({});
  assert.ok(Math.abs(a.lossOfUseMonths - 6000 / 2200) < 1e-9); // ~2.7 months
  assert.equal(a.recommendedLossOfUseCents, 1320000); // 6 x $2,200
});

test("jewelry above the theft sublimit needs scheduling", () => {
  const a = analyze({});
  assert.equal(a.jewelryGapCents, 250000);
  assert.equal(a.jewelrySchedulingCostCents, 6000); // 1.5% of $4,000
  assert.equal(analyze({ jewelryValueCents: 100000 }).jewelryGapCents, 0);
});

test("default score is 52 with explainable weighted parts", () => {
  const a = analyze({});
  assert.equal(a.score, 52);
  assert.equal(a.status, "gaps");
  const sum = Object.values(a.scoreParts).reduce((x, y) => x + y, 0);
  assert.ok(Math.abs(sum - 51.76) < 0.01);
});

test("fixing every gap scores 100", () => {
  const a = analyze({
    currentPropertyLimitCents: 3500000, liabilityLimitCents: 30000000,
    lossOfUseLimitCents: 1320000, jewelrySublimitCents: 400000,
  });
  assert.equal(a.score, 100);
  assert.equal(a.status, "well-covered");
  assert.equal(a.propertyGapCents, 0);
});

test("premium steps reconcile exactly in integer cents", () => {
  const a = analyze({ claimsLast5Years: 2, hasSecuritySystem: true, bundleDiscount: true, buildingType: "house" });
  const deltaSum = a.premium.steps.reduce((x, s) => x + s.deltaCents, 0);
  assert.equal(a.premium.baseCents + deltaSum, a.premium.annualCents);
  assert.equal(analyze({}).premium.annualCents, 20160); // $202/yr default
});

test("claims compound at +18% each", () => {
  const one = analyze({ claimsLast5Years: 1 }).premium.annualCents;
  const two = analyze({ claimsLast5Years: 2 }).premium.annualCents;
  assert.equal(one, Math.round(20160 * 1.18));
  assert.equal(two, Math.round(20160 * 1.18 * 1.18));
});

test("sensitivity prices each fix by rerunning analyze", () => {
  const s = sensitivity({});
  assert.equal(s.raiseLimitToRecommended.propertyGapCents, 0);
  assert.equal(s.raiseLimitToRecommended.premiumDeltaCents, 15120); // +$151/yr
  assert.equal(s.raiseLimitToRecommended.score, 69);
  assert.equal(s.raiseLiabilityToRecommended.premiumDeltaCents, 1613); // +$16/yr
  assert.equal(s.settlementBasis.premiumDeltaCents, -2160); // ACV saves $22/yr
  assert.equal(s.deductibles.length, 4);
  assert.equal(s.liabilityTiers.length, 4);
  assert.ok(s.deductibles.every((d) => d.affordable)); // $3,000 fund covers all
});

test("deductible affordability flags an emergency fund that is too small", () => {
  const s = sensitivity({ emergencyFundCents: 40000 });
  assert.deepEqual(s.deductibles.map((d) => d.affordable), [true, false, false, false]);
  assert.ok(analyze({ emergencyFundCents: 40000 }).warnings.some((w) => w.includes("emergency fund")));
});

test("validation rejects bad enums and negative money with field errors", () => {
  assert.throws(() => analyze({ deductibleCents: 123 }), (e) => !!e.errors.deductibleCents);
  assert.throws(() => analyze({ buildingType: "castle" }), (e) => !!e.errors.buildingType);
  assert.throws(() => analyze({ furnitureCents: -1 }), (e) => !!e.errors.furnitureCents);
  assert.throws(() => analyze({ claimsLast5Years: 1.5 }), (e) => !!e.errors.claimsLast5Years);
});

test("scenario store adds, lists, and deletes", () => {
  const store = createStore();
  const item = store.add("Full cover", { currentPropertyLimitCents: 3500000 });
  assert.equal(store.list().length, 1);
  assert.equal(item.plan.currentPropertyLimitCents, 3500000);
  assert.equal(item.plan.deductibleCents, DEFAULT_PLAN.deductibleCents);
  assert.equal(store.remove(item.id), true);
  assert.equal(store.remove(item.id), false);
  assert.equal(store.list().length, 0);
});

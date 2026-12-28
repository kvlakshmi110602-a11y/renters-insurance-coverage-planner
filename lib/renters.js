"use strict";
/**
 * Renters Insurance Coverage Planner — pure core.
 * Sample data and illustrative factors only. Not a quote from any insurer
 * and not insurance advice. All money is integer cents.
 */

const DEFAULT_PLAN = {
  furnitureCents: 1200000,      // $12,000
  electronicsCents: 800000,     // $8,000
  clothingCents: 600000,        // $6,000
  kitchenCents: 400000,         // $4,000
  otherBelongingsCents: 500000, // $5,000  -> $35,000 inventory
  currentPropertyLimitCents: 2000000, // $20,000
  deductibleCents: 50000,             // $500
  liabilityLimitCents: 10000000,      // $100,000
  assetsToProtectCents: 18000000,     // $180,000
  lossOfUseLimitCents: 600000,        // $6,000
  monthlyRentCents: 180000,           // $1,800
  extraLivingMonthlyCents: 40000,     // $400/mo extra while displaced
  jewelryValueCents: 400000,          // $4,000
  jewelrySublimitCents: 150000,       // $1,500 theft sublimit
  emergencyFundCents: 300000,         // $3,000
  depreciationPct: 40,                // illustrative ACV haircut
  claimsLast5Years: 0,
  buildingType: "apartment",          // apartment | condo | house | dorm
  replacementCost: true,              // false = actual cash value
  hasSecuritySystem: false,
  bundleDiscount: false,
};

const DEDUCTIBLES = [25000, 50000, 100000, 250000];
const LIABILITY_TIERS = [10000000, 30000000, 50000000, 100000000];
const BUILDINGS = ["apartment", "condo", "house", "dorm"];

const MONEY_FIELDS = [
  "furnitureCents", "electronicsCents", "clothingCents", "kitchenCents",
  "otherBelongingsCents", "currentPropertyLimitCents", "assetsToProtectCents",
  "lossOfUseLimitCents", "monthlyRentCents", "extraLivingMonthlyCents",
  "jewelryValueCents", "jewelrySublimitCents", "emergencyFundCents",
];

function validate(input) {
  const plan = { ...DEFAULT_PLAN, ...(input || {}) };
  const errors = {};
  for (const f of MONEY_FIELDS) {
    if (!Number.isInteger(plan[f]) || plan[f] < 0 || plan[f] > 10000000000)
      errors[f] = "must be a non-negative amount in cents";
  }
  if (!DEDUCTIBLES.includes(plan.deductibleCents))
    errors.deductibleCents = "must be one of $250, $500, $1,000, $2,500";
  if (!LIABILITY_TIERS.includes(plan.liabilityLimitCents))
    errors.liabilityLimitCents = "must be one of $100k, $300k, $500k, $1M";
  if (!BUILDINGS.includes(plan.buildingType))
    errors.buildingType = "must be apartment, condo, house, or dorm";
  if (!(plan.depreciationPct >= 0 && plan.depreciationPct <= 90))
    errors.depreciationPct = "must be between 0 and 90";
  if (!Number.isInteger(plan.claimsLast5Years) || plan.claimsLast5Years < 0 || plan.claimsLast5Years > 10)
    errors.claimsLast5Years = "must be a whole number from 0 to 10";
  for (const f of ["replacementCost", "hasSecuritySystem", "bundleDiscount"])
    if (typeof plan[f] !== "boolean") errors[f] = "must be true or false";
  if (Object.keys(errors).length) {
    const err = new Error("Validation failed");
    err.errors = errors;
    throw err;
  }
  return plan;
}

const roundUp = (cents, step) => Math.ceil(cents / step) * step;

function recommendedLiability(assetsCents) {
  // At least $300k, then the first tier that covers assets (cap $1M here).
  return LIABILITY_TIERS.find((t) => t >= Math.max(30000000, assetsCents)) || 100000000;
}

function premium(plan) {
  // Illustrative sample model: base $9.00 per $1,000 of property limit,
  // then each factor applied sequentially. Each step rounds once and
  // records the exact delta, so base + sum(deltas) = annual premium.
  const baseCents = Math.round((plan.currentPropertyLimitCents / 100000) * 900);
  const steps = [];
  let running = baseCents;
  const apply = (label, factor, note) => {
    const next = Math.round(running * factor);
    steps.push({ label, factor, deltaCents: next - running, runningCents: next, note });
    running = next;
  };
  const dedFactor = { 25000: 1.15, 50000: 1.0, 100000: 0.9, 250000: 0.8 }[plan.deductibleCents];
  apply("Deductible", dedFactor, `$${plan.deductibleCents / 100} deductible`);
  const liabFactor = { 10000000: 1.0, 30000000: 1.08, 50000000: 1.14, 100000000: 1.25 }[plan.liabilityLimitCents];
  apply("Liability limit", liabFactor, `$${plan.liabilityLimitCents / 100} liability`);
  apply("Settlement basis", plan.replacementCost ? 1.12 : 1.0,
    plan.replacementCost ? "Replacement-cost endorsement" : "Actual cash value (depreciated)");
  const bFactor = { apartment: 1.0, condo: 1.05, house: 1.12, dorm: 0.85 }[plan.buildingType];
  apply("Building type", bFactor, plan.buildingType);
  if (plan.claimsLast5Years > 0)
    apply("Claims history", Math.pow(1.18, plan.claimsLast5Years),
      `${plan.claimsLast5Years} claim(s) in 5 years, +18% each compounding`);
  if (plan.hasSecuritySystem) apply("Security system", 0.95, "Monitored alarm discount");
  if (plan.bundleDiscount) apply("Bundle discount", 0.9, "Renters + auto bundle");
  return { baseCents, steps, annualCents: running, monthlyCents: Math.round(running / 12) };
}

function analyze(input) {
  const plan = validate(input);
  const inventoryCents = plan.furnitureCents + plan.electronicsCents + plan.clothingCents +
    plan.kitchenCents + plan.otherBelongingsCents;
  const acvCents = Math.round(inventoryCents * (1 - plan.depreciationPct / 100));
  // Recommended limit: full replacement inventory, rounded up to $5,000.
  const recommendedLimitCents = inventoryCents === 0 ? 0 : roundUp(inventoryCents, 500000);
  const propertyGapCents = Math.max(0, recommendedLimitCents - plan.currentPropertyLimitCents);
  const coverageRatio = inventoryCents === 0 ? 1 : plan.currentPropertyLimitCents / inventoryCents;

  // Total-loss claim: payout capped at the limit (and at ACV on an ACV
  // policy), minus the deductible, never below zero.
  const claimBasisCents = plan.replacementCost ? inventoryCents : acvCents;
  const totalLossPayoutCents = Math.max(0,
    Math.min(plan.currentPropertyLimitCents, claimBasisCents) - plan.deductibleCents);
  const totalLossOutOfPocketCents = inventoryCents - totalLossPayoutCents;

  const recLiabilityCents = recommendedLiability(plan.assetsToProtectCents);
  const liabilityGapCents = Math.max(0, recLiabilityCents - plan.liabilityLimitCents);

  const monthlyDisplacementCents = plan.monthlyRentCents + plan.extraLivingMonthlyCents;
  const lossOfUseMonths = monthlyDisplacementCents === 0 ? null
    : plan.lossOfUseLimitCents / monthlyDisplacementCents;
  const recommendedLossOfUseCents = monthlyDisplacementCents * 6; // 6-month target

  const jewelryGapCents = Math.max(0, plan.jewelryValueCents - plan.jewelrySublimitCents);
  // Scheduling (endorsing) jewelry typically costs ~1–2% of value a year.
  const jewelrySchedulingCostCents = Math.round(plan.jewelryValueCents * 0.015);

  // Explainable score, weights sum to 100.
  const parts = {
    property: 40 * Math.min(1, coverageRatio),
    liability: 25 * Math.min(1, plan.liabilityLimitCents / recLiabilityCents),
    lossOfUse: 15 * (lossOfUseMonths === null ? 1 : Math.min(1, lossOfUseMonths / 6)),
    jewelry: 10 * (plan.jewelryValueCents === 0 ? 1
      : Math.min(1, plan.jewelrySublimitCents / plan.jewelryValueCents)),
    deductible: plan.emergencyFundCents >= 2 * plan.deductibleCents ? 10
      : plan.emergencyFundCents >= plan.deductibleCents ? 5
      : 5 * (plan.deductibleCents === 0 ? 1 : plan.emergencyFundCents / plan.deductibleCents),
  };
  const score = Math.round(Object.values(parts).reduce((a, b) => a + b, 0));
  const status = score >= 90 ? "well-covered" : score >= 70 ? "mostly-covered"
    : score >= 50 ? "gaps" : "underinsured";

  const warnings = [];
  if (propertyGapCents > 0)
    warnings.push(`Your belongings total $${inventoryCents / 100} but the limit is $${plan.currentPropertyLimitCents / 100} — a $${propertyGapCents / 100} gap a total loss would leave on you.`);
  if (!plan.replacementCost)
    warnings.push(`Actual-cash-value cover pays depreciated value: at ${plan.depreciationPct}% depreciation your $${inventoryCents / 100} of belongings is valued at $${acvCents / 100} on claim day.`);
  if (liabilityGapCents > 0)
    warnings.push(`Liability limit $${plan.liabilityLimitCents / 100} is below the $${recLiabilityCents / 100} recommended for $${plan.assetsToProtectCents / 100} of assets — one serious injury claim can exceed $100,000 quickly.`);
  if (lossOfUseMonths !== null && lossOfUseMonths < 6)
    warnings.push(`Loss-of-use cover lasts about ${lossOfUseMonths.toFixed(1)} months at $${monthlyDisplacementCents / 100}/month of rent plus extra living costs; the planner targets 6 months ($${recommendedLossOfUseCents / 100}).`);
  if (jewelryGapCents > 0)
    warnings.push(`Jewelry worth $${plan.jewelryValueCents / 100} exceeds the $${plan.jewelrySublimitCents / 100} theft sublimit by $${jewelryGapCents / 100} — scheduling it separately costs about $${jewelrySchedulingCostCents / 100}/year in this sample model.`);
  if (plan.emergencyFundCents < plan.deductibleCents)
    warnings.push(`Your $${plan.deductibleCents / 100} deductible is larger than your $${plan.emergencyFundCents / 100} emergency fund — a claim would mean borrowing the difference.`);
  warnings.push("A landlord's policy covers the building, not your belongings or your liability — that gap is exactly what renters cover fills. Roommates usually need their own policy.");

  return {
    plan,
    inventoryCents, acvCents, recommendedLimitCents, propertyGapCents, coverageRatio,
    totalLossPayoutCents, totalLossOutOfPocketCents,
    recommendedLiabilityCents: recLiabilityCents, liabilityGapCents,
    monthlyDisplacementCents, lossOfUseMonths, recommendedLossOfUseCents,
    jewelryGapCents, jewelrySchedulingCostCents,
    score, scoreParts: parts, status,
    premium: premium(plan),
    warnings,
    disclaimer: "Sample data and illustrative factors only — not a quote from any insurer and not insurance advice.",
  };
}

function sensitivity(input) {
  const plan = validate(input);
  const base = analyze(plan);
  const variant = (label, changes) => {
    const a = analyze({ ...plan, ...changes });
    return {
      label,
      annualPremiumCents: a.premium.annualCents,
      premiumDeltaCents: a.premium.annualCents - base.premium.annualCents,
      score: a.score,
      totalLossPayoutCents: a.totalLossPayoutCents,
      propertyGapCents: a.propertyGapCents,
    };
  };
  return {
    raiseLimitToRecommended: variant("Raise property limit to recommended",
      { currentPropertyLimitCents: base.recommendedLimitCents }),
    raiseLiabilityToRecommended: variant("Raise liability to recommended",
      { liabilityLimitCents: base.recommendedLiabilityCents }),
    settlementBasis: variant(plan.replacementCost ? "Switch to actual cash value" : "Switch to replacement cost",
      { replacementCost: !plan.replacementCost }),
    deductibles: DEDUCTIBLES.map((d) => ({
      deductibleCents: d,
      ...variant(`$${d / 100} deductible`, { deductibleCents: d }),
      affordable: plan.emergencyFundCents >= d,
    })),
    liabilityTiers: LIABILITY_TIERS.map((t) => ({
      liabilityLimitCents: t,
      ...variant(`$${t / 100} liability`, { liabilityLimitCents: t }),
    })),
  };
}

function createStore() {
  const items = [];
  let nextId = 1;
  return {
    list: () => items.map((i) => ({ ...i })),
    add(name, planInput) {
      const plan = validate(planInput);
      const item = { id: nextId++, name: String(name || `Scenario ${nextId - 1}`).slice(0, 80), plan };
      items.push(item);
      return { ...item };
    },
    remove(id) {
      const idx = items.findIndex((i) => i.id === Number(id));
      if (idx === -1) return false;
      items.splice(idx, 1);
      return true;
    },
  };
}

module.exports = { DEFAULT_PLAN, DEDUCTIBLES, LIABILITY_TIERS, validate, analyze, sensitivity, premium, createStore };

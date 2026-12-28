export interface RentersPlan {
  furnitureCents: number;
  electronicsCents: number;
  clothingCents: number;
  kitchenCents: number;
  otherBelongingsCents: number;
  currentPropertyLimitCents: number;
  deductibleCents: number;
  liabilityLimitCents: number;
  assetsToProtectCents: number;
  lossOfUseLimitCents: number;
  monthlyRentCents: number;
  extraLivingMonthlyCents: number;
  jewelryValueCents: number;
  jewelrySublimitCents: number;
  emergencyFundCents: number;
  depreciationPct: number;
  claimsLast5Years: number;
  buildingType: "apartment" | "condo" | "house" | "dorm";
  replacementCost: boolean;
  hasSecuritySystem: boolean;
  bundleDiscount: boolean;
}

export interface PremiumStep {
  label: string;
  factor: number;
  deltaCents: number;
  runningCents: number;
  note: string;
}

export interface RentersAnalysis {
  plan: RentersPlan;
  inventoryCents: number;
  acvCents: number;
  recommendedLimitCents: number;
  propertyGapCents: number;
  coverageRatio: number;
  totalLossPayoutCents: number;
  totalLossOutOfPocketCents: number;
  recommendedLiabilityCents: number;
  liabilityGapCents: number;
  monthlyDisplacementCents: number;
  lossOfUseMonths: number | null;
  recommendedLossOfUseCents: number;
  jewelryGapCents: number;
  jewelrySchedulingCostCents: number;
  score: number;
  scoreParts: { property: number; liability: number; lossOfUse: number; jewelry: number; deductible: number };
  status: "well-covered" | "mostly-covered" | "gaps" | "underinsured";
  premium: { baseCents: number; steps: PremiumStep[]; annualCents: number; monthlyCents: number };
  warnings: string[];
  disclaimer: string;
}

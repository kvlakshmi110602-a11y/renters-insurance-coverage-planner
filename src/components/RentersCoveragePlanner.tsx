import React, { useEffect, useState } from "react";
import type { RentersAnalysis, RentersPlan } from "../types";

const money = (c: number) =>
  "$" + (c / 100).toLocaleString(undefined, { maximumFractionDigits: c % 100 ? 2 : 0 });

const NUMBER_FIELDS: Array<[keyof RentersPlan, string]> = [
  ["furnitureCents", "Furniture ($)"],
  ["electronicsCents", "Electronics ($)"],
  ["clothingCents", "Clothing ($)"],
  ["kitchenCents", "Kitchen & household ($)"],
  ["otherBelongingsCents", "Other belongings ($)"],
  ["currentPropertyLimitCents", "Current property limit ($)"],
  ["assetsToProtectCents", "Assets to protect ($)"],
  ["lossOfUseLimitCents", "Loss-of-use limit ($)"],
  ["monthlyRentCents", "Monthly rent ($)"],
  ["extraLivingMonthlyCents", "Extra living costs if displaced ($/mo)"],
  ["jewelryValueCents", "Jewelry value ($)"],
  ["jewelrySublimitCents", "Jewelry theft sublimit ($)"],
  ["emergencyFundCents", "Emergency fund ($)"],
];

/**
 * Accessible planner form. All coverage math lives in lib/renters.js behind
 * POST /api/analyze, so this UI, the demo page, and the tests never disagree.
 */
export function RentersCoveragePlanner() {
  const [plan, setPlan] = useState<RentersPlan | null>(null);
  const [analysis, setAnalysis] = useState<RentersAnalysis | null>(null);
  const [error, setError] = useState<string>("");

  useEffect(() => {
    fetch("/api/defaults")
      .then((r) => r.json())
      .then((d) => setPlan(d.defaultPlan));
  }, []);

  useEffect(() => {
    if (!plan) return;
    fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(plan),
    })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) {
          setError("Please fix: " + Object.entries(data.fields || {}).map(([k, v]) => `${k} ${v}`).join("; "));
          return;
        }
        setError("");
        setAnalysis(data.analysis);
      })
      .catch(() => setError("Could not reach the planner API."));
  }, [plan]);

  if (!plan) return <p>Loading planner…</p>;
  const set = (patch: Partial<RentersPlan>) => setPlan({ ...plan, ...patch });

  return (
    <main>
      <h1>Renters Insurance Coverage Planner</h1>
      <p>
        Your landlord's policy covers the building — not your belongings or your liability.
        Illustrative sample model only, not a quote or insurance advice.
      </p>
      <form aria-label="Belongings and coverage inputs" onSubmit={(e) => e.preventDefault()}>
        {NUMBER_FIELDS.map(([name, label]) => (
          <label key={name}>
            {label}
            <input
              type="number"
              min={0}
              step={100}
              value={(plan[name] as number) / 100}
              onChange={(e) => set({ [name]: Math.round((parseFloat(e.target.value) || 0) * 100) } as Partial<RentersPlan>)}
            />
          </label>
        ))}
        <label>
          Deductible
          <select value={plan.deductibleCents} onChange={(e) => set({ deductibleCents: Number(e.target.value) })}>
            {[25000, 50000, 100000, 250000].map((d) => (
              <option key={d} value={d}>{money(d)}</option>
            ))}
          </select>
        </label>
        <label>
          Liability limit
          <select value={plan.liabilityLimitCents} onChange={(e) => set({ liabilityLimitCents: Number(e.target.value) })}>
            {[10000000, 30000000, 50000000, 100000000].map((t) => (
              <option key={t} value={t}>{money(t)}</option>
            ))}
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={plan.replacementCost}
            onChange={(e) => set({ replacementCost: e.target.checked })}
          />
          Replacement-cost cover (off = actual cash value)
        </label>
      </form>
      {error && <p role="alert">{error}</p>}
      {analysis && (
        <section aria-live="polite" aria-label="Coverage planner results">
          <h2>Coverage score: {analysis.score}/100 ({analysis.status.replace(/-/g, " ")})</h2>
          <p>
            Belongings {money(analysis.inventoryCents)} vs limit {money(plan.currentPropertyLimitCents)} —
            gap {money(analysis.propertyGapCents)}. Total loss pays {money(analysis.totalLossPayoutCents)};
            you absorb {money(analysis.totalLossOutOfPocketCents)}.
          </p>
          <p>
            Sample premium {money(analysis.premium.annualCents)}/year
            ({money(analysis.premium.monthlyCents)}/month), built step by step in the API response.
          </p>
          {analysis.warnings.map((w) => (
            <p key={w}>{w}</p>
          ))}
          <p>{analysis.disclaimer}</p>
        </section>
      )}
    </main>
  );
}

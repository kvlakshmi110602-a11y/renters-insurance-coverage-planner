# Renters Insurance Coverage Planner

A full-stack sample project by **Venkata Lakshmi Kothapalli** (Full Stack Developer, United States) built around the gap most renters never check: **your landlord's policy covers the building — not your belongings, not your liability, and not your hotel bill if the place burns.**

> Sample data and illustrative factors only. This is not a quote from any insurer and not insurance advice. No real customer or company data is used.

## What it does

Enter a belongings inventory (furniture, electronics, clothing, kitchen, other), your current property limit, deductible, liability limit, loss-of-use limit, rent, jewelry value, and more. The app computes:

- **Inventory vs limit** — default: $12k furniture + $8k electronics + $6k clothing + $4k kitchen + $5k other = **$35,000 of belongings** against a $20,000 limit (57% covered, a **$15,000 gap**). A total loss pays $19,500 after the $500 deductible; the renter absorbs **$15,500**.
- **Replacement cost vs actual cash value** — at an illustrative 40% depreciation, the same belongings are worth $21,000 on an ACV policy. The trap: at the default $20,000 limit both bases pay the same, so the ACV haircut stays hidden until the limit is raised — at a full $35,000 limit, replacement cost pays $34,500 while ACV pays $20,500, to save about $22/year.
- **Liability adequacy** — recommended limit is at least $300,000 and at least your assets (default: $180,000 of assets → $300,000 recommended vs $100,000 current). Raising it costs only about **$16/year more** in the sample model.
- **Loss of use in months** — $6,000 of cover at $2,200/month (rent + extra living costs) lasts **2.7 months**; the planner targets 6 months ($13,200).
- **Jewelry sublimit gap** — $4,000 of jewelry vs a typical $1,500 theft sublimit leaves a $2,500 gap; scheduling it separately costs about $60/year (1.5% of value) in the sample model.
- **Explainable sample premium** — base $9.00 per $1,000 of property limit, then deductible, liability, settlement basis, building type, claims (+18% each, compounding), security and bundle discounts applied step by step. Base + every step delta = final premium, exactly, in integer cents. Default: **$202/year ($17/month)**.
- **Coverage score (0–100)** with weighted, explainable components (property 40, liability 25, loss of use 15, jewelry 10, deductible affordability 5). Default: **52, gaps** — fixing every gap scores 100.
- **What-if tables** — raising the property limit to the recommended $35,000 closes the gap for about **$151/year more** and lifts the score to 69; deductible options checked against the emergency fund; every liability tier priced.

## Tech stack

React.js · TypeScript · JavaScript (ES6+) · Node.js REST APIs · HTML5 · CSS3 · WCAG accessibility (labels, `role="alert"`, `aria-live` results, visible focus) · Jest-style testing approach with Node's built-in test runner · Git/GitHub

## Architecture

One pure core, `lib/renters.js`, holds validation, inventory/gap math, ACV, liability and loss-of-use adequacy, the jewelry sublimit check, the premium step engine, the score, and sensitivity — shared by the REST API and the tests so UI, API, and tests can never disagree. `server/server.js` is a zero-dependency Node.js REST API, `public/index.html` is the accessible demo page, and `src/` mirrors it in React + TypeScript. Saved scenarios live in an in-memory store (reset on restart).

```mermaid
flowchart LR
    UI["Planner UI<br/>React + TypeScript"] --> API["POST /api/analyze<br/>Node.js REST API"]
    API --> CORE["lib/renters.js<br/>inventory gap · ACV · liability · loss of use · jewelry"]
    CORE --> SENS["Sensitivity<br/>raise limit · liability · deductible · ACV vs replacement"]
    SENS --> VAL["Validation<br/>400 + field errors"]
    VAL --> STORE["Saved scenarios<br/>in-memory via REST"]
```

![Architecture diagram](docs/architecture.svg)

## API

| Method | Route | Purpose |
|---|---|---|
| GET | `/` | Accessible demo page |
| GET | `/api/defaults` | Default sample plan |
| POST | `/api/analyze` | `{ analysis, sensitivity }` for a plan (400 + field errors on invalid input) |
| GET | `/api/scenarios` | List saved scenarios |
| POST | `/api/scenarios` | Save a scenario (`{ name, plan }`) |
| DELETE | `/api/scenarios/:id` | Delete a saved scenario |

## Run it

```bash
npm start   # http://localhost:3034 (PORT env var overrides)
npm test    # 16 tests, Node's built-in runner, no install needed
```

Open http://localhost:3034 to use the clickable demo interface. Try it: `POST /api/analyze` with `{}` for the default; set `currentPropertyLimitCents` to `3500000` and watch the gap close; then set `replacementCost` to `false` at that limit and watch the total-loss payout fall from $34,500 to $20,500; set `liabilityLimitCents` to `30000000` and note the premium moves only about $16/year.

## Key ideas

- **The landlord's policy is not your policy.** It covers the building; belongings, liability, and displacement costs are the renter's problem.
- **Inventory first, limit second.** People guess a limit; adding up five categories usually doubles it.
- **ACV hides until it hurts.** A low limit masks the depreciation haircut — the planner shows both bases at the recommended limit.
- **Sublimits are silent caps.** Jewelry theft cover is often capped far below the property limit; scheduling is priced explicitly.
- **Liability is the cheapest fix.** $100k → $300k is about $16/year in the sample model against $200,000 more protection.
- **Integer cents everywhere**, each premium step rounded once with the exact delta recorded, so the breakdown always reconciles.

## Contact

Venkata Lakshmi Kothapalli — vlakshmik1106@gmail.com — https://venkata-lakshmi-kothapalli.netlify.app/

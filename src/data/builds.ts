import { daysAgo } from "@/lib/dates";
import { makeBuild, makeVariant } from "@/data/buildTemplate";
import { P } from "@/data/people";
import type { Build, Variant } from "@/data/types";

const v = (id: string, variant: Variant): Variant => ({ ...variant, id });

/* Day 3: documents still arriving, several decisions open. */
const pi: Build = makeBuild(
  {
    name: "Professional Indemnity · Tech and consultancy",
    line: "Professional Indemnity",
    carrier: "Zurich",
    trading: "referrals",
    brief:
      "A new class for us. Professional indemnity for IT contractors and consultancies with fee income up to £10m. Online form, auto-written where it can be. Contractors under £1m should get a quick quote.",
    variants: [
      v("contractors", makeVariant("Contractors", "automatic", "Sole IT contractors, fee income under £1m")),
      v("consultancies", makeVariant("Consultancies", "referrals", "Firms with staff, fee income £1m to £10m")),
    ],
  },
  { id: "pi-tech", startedAt: daysAgo(2, 9) },
);
pi.issues = [
  {
    id: "fee-cap",
    kind: "clash",
    title: "Two different fee income caps",
    detail: "The guidelines go £5m above what Zurich allows.",
    sides: [
      { source: "Authority letter, section 3", says: "Fee income up to £10m." },
      { source: "Underwriting guidelines, section 2.1", says: "Accept fee income up to £15m." },
    ],
    suggestion: "Use £10m. The authority always wins; ask Zurich if £15m was meant.",
    ask: P.insurer("Zurich"),
  },
  {
    id: "turnover",
    kind: "clash",
    title: "The form and the rating use different figures",
    detail: "The price can't be worked out from the answer the broker gives.",
    sides: [
      { source: "Question set, question 4", says: "'What was your turnover last year?'" },
      { source: "Product brief", says: "Priced on fee income." },
    ],
    suggestion: "Ask for fee income instead of turnover.",
    ask: P.actuary,
  },
  {
    id: "us",
    kind: "gap",
    title: "No rule for US or Canadian clients",
    detail: "The authority leaves them out, but the guidelines don't mention them.",
    sides: [{ source: "Authority letter, section 5", says: "Territory: worldwide excluding US and Canada." }],
    suggestion: "Add a decline rule for clients based in the US or Canada.",
    ask: P.underwriter,
  },
  {
    id: "excess",
    kind: "gap",
    title: "No excess above £5m fee income",
    detail: "The excess table stops halfway through the range we want to write.",
    sides: [{ source: "Authority letter, table 2", says: "Excess bands: up to £1m, £1m to £5m." }],
    suggestion: "Carry the £5m band's excess up to £10m until Zurich confirms.",
    ask: P.insurer("Zurich"),
  },
  {
    id: "contract",
    kind: "gap",
    title: "No threshold for one large contract",
    detail: "The guidelines ask for a referral but give no number.",
    sides: [
      { source: "Underwriting guidelines, section 4.6", says: "Refer firms that rely heavily on one contract." },
    ],
    suggestion: "Refer when one contract is more than 40% of fee income.",
    ask: P.underwriter,
  },
];
pi.concepts = pi.concepts.map((c) =>
  c.id === "runoff"
    ? { ...c, verdict: "needed", evidence: "Guidelines section 4.2 and the wording both mention it." }
    : c.id === "sof"
      ? { ...c, evidence: "The brief asks for a quick quote for contractors under £1m." }
      : c.id === "mi"
        ? { ...c, verdict: "to_confirm", evidence: "Underwriting asked for a fee income band on other products." }
        : c,
);
pi.time = [{ step: "start", working: 0.6, waiting: 1.8 }];

/* Day 6: approved information, definition parts to approve, aggregator fields to map. */
const agg: Build = makeBuild(
  {
    name: "Cyber · Sole traders (aggregator)",
    line: "Cyber",
    carrier: "AXA",
    trading: "aggregator",
    brief:
      "Cyber cover for sole traders through QuoteBridge, on AXA's aggregator authority. Turnover up to £250k, limits up to £1m, reusing the wording from Cyber · Aggregator.",
    variants: [v("sole", makeVariant("Sole traders", "aggregator", "Self-employed, turnover up to £250k"))],
  },
  { id: "cyber-sole", startedAt: daysAgo(6, 9) },
);
agg.time = [
  { step: "start", working: 0.8, waiting: 1.9 },
  { step: "check", working: 0.3, waiting: 1.6 },
  { step: "build", working: 0.7, waiting: 0.7 },
];

/* Day 9: definition approved, first tests failing. */
const startups: Build = makeBuild(
  {
    name: "Management Liability · Start-ups",
    line: "Management Liability",
    carrier: "AXA",
    trading: "automatic",
    brief:
      "A fourth management liability variant for companies under 3 years old, on AXA's existing wording. Short form, traded automatically with no underwriter.",
    variants: [v("startups", makeVariant("Start-ups", "automatic", "Companies trading for less than 3 years"))],
  },
  { id: "mlp-startups", startedAt: daysAgo(9, 9) },
);
startups.time = [
  { step: "start", working: 0.5, waiting: 2.6 },
  { step: "check", working: 0.2, waiting: 1.9 },
  { step: "build", working: 1.1, waiting: 1.8 },
  { step: "test", working: 0.4, waiting: 0.5 },
];

/* Day 12: tested, waiting for the underwriter, then the insurer. */
const property: Build = makeBuild(
  {
    name: "Property · Small landlords",
    line: "Property",
    carrier: "Zurich",
    trading: "referrals",
    brief:
      "Buildings and liability cover for landlords with up to 10 properties. Zurich's wording and rates. Online form with referrals for unoccupied buildings.",
    variants: [v("landlords", makeVariant("Small landlords", "referrals", "Up to 10 residential properties"))],
  },
  { id: "property-landlords", startedAt: daysAgo(12, 9) },
);
property.time = [
  { step: "start", working: 0.7, waiting: 3.1 },
  { step: "check", working: 0.3, waiting: 2.2 },
  { step: "build", working: 1.0, waiting: 1.4 },
  { step: "test", working: 0.6, waiting: 0.3 },
  { step: "approve", working: 0.1, waiting: 2.3 },
];

export const BUILDS: Build[] = [pi, agg, startups, property];

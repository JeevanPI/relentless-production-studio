import { P } from "@/data/people";
import type {
  Artefact,
  Build,
  Concept,
  DefinitionPart,
  FieldMapping,
  InsuranceClass,
  Issue,
  JourneyPage,
  Party,
  TestCheck,
  TradingRoute,
  Variant,
} from "@/data/types";

/**
 * Turns a brief into a full build: the documents to gather, concepts to settle, definition parts,
 * tests and sign-offs. The agents are simulated, so what they "find" is illustrative.
 */

export const CLASSES: InsuranceClass[] = [
  "Cyber",
  "Management Liability",
  "Professional Indemnity",
  "Haulage Motor Fleet",
  "Property",
  "Other",
];

/** What the rating is based on, by class. */
const EXPOSURE: Record<InsuranceClass, string> = {
  Cyber: "Annual turnover",
  "Management Liability": "Total assets",
  "Professional Indemnity": "Fee income",
  "Haulage Motor Fleet": "Fleet size",
  Property: "Rebuild value",
  Other: "Annual turnover",
};

export function slug(text: string): string {
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 36);
  return cleaned || "product";
}

/** Defaults for a variant, by how it trades. */
export function makeVariant(name: string, route: TradingRoute, audience = ""): Variant {
  const questions: Record<TradingRoute, string> = {
    automatic: "Statement of facts, then about 10 questions",
    referrals: "Full question set, about 35 questions",
    aggregator: "The partner's questions, plus ours where they have none",
    manual: "Fact finder, reviewed by an underwriter",
  };
  return {
    id: `${slug(name)}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    route,
    audience,
    questions: questions[route],
  };
}

export function documentsFor(carrier: string, trading: TradingRoute): Artefact[] {
  const insurer = P.insurer(carrier || "Insurer");
  const doc = (
    id: string,
    name: string,
    why: string,
    need: Artefact["need"],
    from: Party,
    signsOff: Party,
    onRead: Artefact["onRead"],
    nextVersion: Artefact["nextVersion"],
  ): Artefact => ({
    id,
    name,
    why,
    need,
    from,
    signsOff,
    completeness: 0,
    status: "missing",
    missing: ["Not added yet"],
    onRead,
    nextVersion,
  });

  return [
    doc(
      "authority",
      "Authority letter",
      "What the insurer lets us write: limits, territories, excesses.",
      "always",
      insurer,
      insurer,
      {
        completeness: 85,
        note: "Found limits, excess bands and territories",
        missing: ["Maximum premium isn't stated"],
      },
      [
        { what: "Highest limit", before: "£5m", after: "£3m", affects: "rules" },
        { what: "Excess, top band", before: "£2,500", after: "£5,000", affects: "rating" },
      ],
    ),
    doc(
      "guidelines",
      "Underwriting guidelines",
      "Who we quote, decline and refer. The rules come from here.",
      "always",
      P.underwriter,
      P.underwriter,
      {
        completeness: 80,
        note: "Drafted 9 decline and 14 referral criteria",
        missing: ["No threshold for previous claims"],
      },
      [
        {
          what: "Previous claims",
          before: "Refer 2 or more in 5 years",
          after: "Refer 1 or more in 5 years",
          affects: "rules",
        },
      ],
    ),
    doc(
      "interview",
      "Interview with the lead underwriter",
      "Captures what isn't in any document, so the agents can't find it for you.",
      "always",
      P.underwriter,
      P.underwriter,
      { completeness: 90, note: "Transcribed: 19 answers captured, 3 follow-ups", missing: [] },
      [
        {
          what: "New answer",
          before: "Not discussed",
          after: "Accept overseas subsidiaries in the EU",
          affects: "rules",
        },
      ],
    ),
    doc(
      "questions",
      "Question set",
      "What the broker is asked.",
      "always",
      P.underwriter,
      P.underwriter,
      {
        completeness: 75,
        note: "Read 34 questions; 21 match the question library",
        missing: ["No vulnerable-customer question"],
      },
      [
        {
          what: "Question added",
          before: "34 questions",
          after: "35 questions, adding previous insurer",
          affects: "questions",
        },
      ],
    ),
    doc(
      "wording",
      "Policy wording",
      "The contract of insurance. From the insurer, or written in-house.",
      "always",
      insurer,
      insurer,
      { completeness: 95, note: "Read 12 sections, 4 extensions and 2 endorsements", missing: [] },
      [
        {
          what: "Extension removed",
          before: "4 extensions",
          after: "3 extensions; court attendance costs removed",
          affects: "documents",
        },
      ],
    ),
    doc(
      "rating",
      "Rating workbook",
      "The actuary's Excel calculator. Prices are built from it and tested against it.",
      "always",
      P.actuary,
      P.underwriter,
      { completeness: 95, note: "Read 9 rating factors and 48 worked examples", missing: [] },
      [
        { what: "Minimum premium", before: "£250", after: "£275", affects: "rating" },
        { what: "Claims loading", before: "10% per claim", after: "12.5% per claim", affects: "rating" },
      ],
    ),
    doc(
      "templates",
      "Quote and schedule templates",
      "The PDFs brokers receive.",
      trading === "automatic" ? "depends" : "always",
      P.marketing,
      P.tpm,
      {
        completeness: 80,
        note: "Read quote summary and schedule",
        missing: trading === "automatic" ? [] : ["No template for referred quotes"],
      },
      [{ what: "Logo and layout", before: "2025 brand", after: "2027 brand", affects: "documents" }],
    ),
    ...(trading === "aggregator"
      ? [
          doc(
            "aggregator-spec",
            "Aggregator's product definition",
            "The partner's fields, so ours can be joined to them.",
            "always",
            P.aggregator,
            P.tpm,
            { completeness: 100, note: "Read 42 partner fields", missing: [] },
            [
              {
                what: "Field renamed",
                before: "annual_turnover",
                after: "turnover_last_year",
                affects: "aggregator",
              },
            ],
          ),
        ]
      : []),
  ];
}

export function briefDocument(brief: string): Artefact {
  const length = brief.trim().length;
  const completeness = length >= 120 ? 100 : length >= 40 ? 70 : 30;
  return {
    id: "brief",
    name: "Product brief",
    why: "Who the product is for and what is agreed so far.",
    need: "always",
    from: P.tpm,
    signsOff: P.tpm,
    completeness,
    status: "draft",
    missing: completeness < 100 ? ["It's short. Say more about the customers, the limits or what's agreed"] : [],
    onRead: { completeness: 100, note: "Brief updated", missing: [] },
    nextVersion: [
      { what: "Target customers", before: "As first written", after: "Updated", affects: "questions" },
    ],
  };
}

export interface NewProduct {
  name: string;
  line: InsuranceClass;
  carrier: string;
  trading: TradingRoute;
  variants: Variant[];
  brief: string;
}

function concepts({ line, trading }: NewProduct): Concept[] {
  const claimsMade = ["Cyber", "Management Liability", "Professional Indemnity"].includes(line);
  return [
    {
      id: "sof",
      name: "Statement of facts",
      explain: "A short list of facts that keeps riskier businesses out, so the rest can trade automatically.",
      verdict: trading === "automatic" ? "needed" : trading === "manual" ? "not_needed" : "to_confirm",
      evidence:
        trading === "automatic"
          ? "The brief says it trades automatically."
          : trading === "manual"
            ? "An underwriter reviews every case, so nothing trades automatically."
            : "The brief doesn't say whether simple cases should skip the full form.",
    },
    {
      id: "retro",
      name: "Retroactive date",
      explain: "Claims-made cover only answers for work done after this date.",
      verdict: claimsMade ? "needed" : "not_needed",
      evidence: claimsMade
        ? `${line} is written on a claims-made basis.`
        : `${line} covers events when they happen.`,
    },
    {
      id: "runoff",
      name: "Run-off",
      explain: "Cover that carries on after a business stops trading.",
      verdict: claimsMade ? "to_confirm" : "not_needed",
      evidence: claimsMade
        ? "Other claims-made products have it. The documents don't mention it."
        : "Not used on this class.",
    },
    {
      id: "excess",
      name: "Excess",
      explain: "The part of each claim the customer pays.",
      verdict: "needed",
      evidence: "Every live product has one.",
    },
    {
      id: "aggregator",
      name: "Aggregator splice",
      explain: "Joining our definition to a partner's, so both work as one.",
      verdict: trading === "aggregator" ? "needed" : "not_needed",
      evidence:
        trading === "aggregator" ? "It trades through an aggregator." : "It doesn't trade through an aggregator.",
    },
    {
      id: "mi",
      name: "Hidden fields for reporting",
      explain: "Hidden form fields that store rating details for management reports.",
      verdict: "needed",
      evidence: "Underwriting has asked for them later on every product so far.",
    },
    {
      id: "vulnerable",
      name: "Vulnerable customer question",
      explain: "Asked so that these customers get extra care.",
      verdict: "needed",
      evidence: "Compliance is adding it to every product (CH-104).",
    },
  ];
}

function issues({ line, carrier }: NewProduct): Issue[] {
  const exposure = EXPOSURE[line].toLowerCase();
  return [
    {
      id: "limit",
      kind: "clash",
      title: "Two different highest limits",
      detail: "The guidelines go above what the insurer allows.",
      sides: [
        { source: "Authority letter", says: "Limits up to £5m any one claim." },
        { source: "Underwriting guidelines", says: "Offer limits up to £10m." },
      ],
      suggestion: `Use £5m. The authority always wins; ask ${carrier} later if £10m was meant.`,
      ask: P.insurer(carrier),
      foundIn: "authority",
    },
    {
      id: "claims",
      kind: "gap",
      title: "No threshold for previous claims",
      detail: "The guidelines say 'poor claims history' without a number, so no rule can be built.",
      sides: [{ source: "Underwriting guidelines", says: "Refer businesses with a poor claims history." }],
      suggestion: "Refer 2 or more claims in 5 years, as REF-07 does on other products.",
      ask: P.underwriter,
      foundIn: "guidelines",
    },
    {
      id: "exposure",
      kind: "clash",
      title: "The form and the rating use different figures",
      detail: "The price can't be worked out from the answer the broker gives.",
      sides: [
        { source: "Question set", says: "'What was your total income last year?'" },
        { source: "Rating workbook", says: `Prices are based on ${exposure}.` },
      ],
      suggestion: `Ask for ${exposure} instead.`,
      ask: P.actuary,
      foundIn: "rating",
    },
  ];
}

function parts(input: NewProduct, id: string): DefinitionPart[] {
  const exposure = EXPOSURE[input.line];
  const auto = input.trading === "automatic";
  const manual = input.trading === "manual";
  const list: DefinitionPart[] = [
    {
      id: "questions",
      title: "Questions and forms",
      agent: "journey",
      summary: auto
        ? "9 statements of fact and 10 questions, 13 reused from the library."
        : manual
          ? "A fact finder of 35 questions over 5 pages, 21 reused from the library."
          : "35 questions over 5 pages, 21 reused from the library.",
      columns: ["Question", "Answer", "Where from"],
      rows: [
        [exposure, "Number", "Library Q-EXP-02"],
        ["Any claims in the last 5 years?", "None, 1, 2 or more", "Library Q-CLM-01"],
        ["Where are your customers based?", "UK, EU, worldwide", "Library Q-TER-01"],
        ["Could this customer be considered vulnerable?", "Yes or no", "Library Q-VULN-01"],
        ["What limit do you need?", "£1m, £2m, £5m", "New"],
      ],
      code: `product: ${id}
variants: [${input.variants.map((v) => slug(v.name)).join(", ")}]
pages:
  - id: about-the-business
    questions:
      - use: Q-EXP-02        # ${exposure}
        rating_input: exposure
      - use: Q-CLM-01
      - use: Q-VULN-01
  - id: cover
    questions:
      - id: Q-LIM-01
        text: "What limit do you need?"
        type: choice
        options: [1000000, 2000000, 5000000]`,
      builtFrom: ["questions", "guidelines", "interview"],
    },
    {
      id: "rules",
      title: auto ? "Decline rules" : "Decline and referral rules",
      agent: "builder",
      summary: auto
        ? "9 decline rules. No referrals, because it trades automatically."
        : manual
          ? "9 decline rules. Every other case goes to an underwriter."
          : "9 decline rules and 14 referral rules, 4 tied into the referral library.",
      columns: ["Rule", "When", "Result", "Where from"],
      rows: [
        ["DEC-01", "Customers in the US or Canada", "Decline", "New"],
        ["DEC-02", "Limit above the authority", "Decline", "New"],
        ...(auto
          ? [["DEC-03", "Any statement of fact isn't true", "Decline", "New"]]
          : manual
            ? [["REF-ALL", "Every case that isn't declined", "Refer", "New"]]
            : [
              ["REF-07", "2 or more claims in 5 years", "Refer", "Library"],
              ["REF-VULN-01", "Customer may be vulnerable", "Refer", "Library"],
              ["REF-12", "Trading less than 1 year", "Refer", "Library"],
            ]),
      ],
      code: `decline:
  - id: DEC-01
    when: customer_territory in [US, CA]
    message: "We can't quote for customers in the US or Canada."
  - id: DEC-02
    when: limit > authority.max_limit
referral:${
        auto
          ? " []   # trades automatically"
          : manual
            ? "\n  - id: REF-ALL\n    when: always   # an underwriter reviews every case"
            : `
  - use: REF-07        # 2 or more claims in 5 years
  - use: REF-VULN-01   # vulnerable customer
  - use: REF-12        # trading less than 1 year`
      }`,
      builtFrom: ["guidelines", "authority", "interview"],
    },
    {
      id: "rating",
      title: "Rating model",
      agent: "builder",
      summary: "9 factors from the actuary's workbook. Minimum premium £250.",
      columns: ["Factor", "Effect on price", "Workbook cell"],
      rows: [
        [exposure, "Sets the base premium", "Base!B4:C18"],
        ["Claims in the last 5 years", "+10% per claim", "Loadings!B3"],
        ["Limit", "£1m ×1.00, £2m ×1.30, £5m ×1.85", "Limits!B2:C4"],
        ["Territory", "EU ×1.10", "Loadings!B9"],
        ["Minimum premium", "£250.00", "Base!B22"],
      ],
      code: `rating:
  source: ${id}-workbook.xlsx
  base_premium: by exposure_band     # Base!B4:C18
  factors: [claims_5y, limit, territory, trade, excess]
  minimum_premium: 250.00
  rounding: nearest_penny`,
      builtFrom: ["rating", "authority"],
    },
    {
      id: "documents",
      title: "Documents",
      agent: "writer",
      summary: auto
        ? "3 templates: quote summary, schedule and wording."
        : "4 templates: quote summary, referred quote, schedule and wording.",
      columns: ["Document", "Sent when", "Fields filled"],
      rows: [
        ["Quote summary", "A price is offered", "Customer, limit, excess, premium"],
        ...(auto ? [] : [["Referred quote", "An underwriter is reviewing it", "Customer, reference, reason"]]),
        ["Policy schedule", "The policy is bound", "Customer, dates, limit, excess, premium"],
        ["Policy wording", "The policy is bound", "None, fixed document"],
      ],
      code: `documents:
  - quote_summary.docx -> PDF${auto ? "" : "\n  - referred_quote.docx -> PDF"}
  - schedule.docx -> PDF
    fields: [customer, period, limit, excess, premium]
  - wording: ${slug(input.carrier)}-wording.pdf`,
      builtFrom: ["templates", "wording"],
    },
    {
      id: "mi",
      title: "Hidden fields for reporting",
      agent: "builder",
      summary: "5 hidden fields, so rating details reach the monthly reports.",
      columns: ["Hidden field", "What it stores", "Report"],
      rows: [
        ["exposure_band", `Band for ${exposure.toLowerCase()}`, "Monthly insurer report"],
        ["base_premium", "Price before loadings", "Pricing report"],
        ["loadings_total", "All loadings added together", "Pricing report"],
        ["referral_reasons", "Rules that sent it to referral", "Referral report"],
        ["rating_version", "Workbook version used", "Monthly insurer report"],
      ],
      code: `hidden_fields:
  - exposure_band
  - base_premium
  - loadings_total
  - referral_reasons
  - rating_version`,
      builtFrom: ["rating"],
    },
  ];
  if (input.trading === "aggregator") {
    list.push({
      id: "aggregator",
      title: "Aggregator mapping",
      agent: "builder",
      summary: "8 of our fields joined to the partner's definition.",
      columns: [],
      rows: [],
      code: `aggregator:
  partner: quotebridge
  spec: aggregator-definition.json
  unmatched_fields: ask_on_our_page`,
      builtFrom: ["aggregator-spec", "questions"],
    });
  }
  return list;
}

function mapping(line: InsuranceClass): FieldMapping[] {
  const theirs = [
    "annual_turnover",
    "trade_code",
    "claims_count_5y",
    "cover_limit",
    "start_date",
    "post_code",
    "employee_count",
    "voluntary_excess",
  ];
  const map = (id: string, ours: string, suggested: string, note?: string): FieldMapping => ({
    id,
    ours,
    suggested,
    note,
    options: [...theirs, "Ask on our own page"],
  });
  return [
    map("exposure", EXPOSURE[line], "annual_turnover"),
    map("trade", "Trade", "trade_code", "They use a different trade list. 6 of 212 codes had no match."),
    map("claims", "Claims in the last 5 years", "claims_count_5y"),
    map("limit", "Limit", "cover_limit"),
    map("inception", "Inception date", "start_date"),
    map("excess", "Excess", "voluntary_excess", "Theirs is voluntary only. Our compulsory excess is added on top."),
    map("vulnerable", "Vulnerable customer", "Ask on our own page", "The partner has no field for this yet."),
    map("territory", "Where customers are based", "", "No clear match. Your decision."),
  ];
}

function tests({ trading }: NewProduct): TestCheck[] {
  return [
    {
      id: "pricing",
      group: "Pricing",
      name: "Prices match the workbook's worked examples to the penny",
      cases: 48,
      examples: [
        { name: "Smallest band, £1m limit, no claims", expected: 250 },
        { name: "Middle band, £2m limit, no claims", expected: 611.65 },
        { name: "Middle band, £2m limit, 1 claim", expected: 672.82, wrong: 672.81 },
        { name: "Top band, £5m limit, 2 claims", expected: 2843.4, wrong: 2841 },
      ],
      failsFirst: {
        failure: "2 worked examples are wrong: the claims loading is rounded too early.",
        fix: "Moved the rounding to the last step, as the workbook does.",
      },
    },
    { id: "declines", group: "Rules", name: "Every decline rule works on its own test case", cases: 9 },
    ...(trading === "automatic"
      ? []
      : [
          { id: "referrals", group: "Rules" as const, name: trading === "manual" ? "Every case that isn't declined goes to an underwriter" : "Every referral rule sends its case to an underwriter", cases: 14 },
          { id: "overlap", group: "Rules" as const, name: "No case is caught by two rules, and none is missed", cases: 23 },
        ]),
    {
      id: "journeys",
      group: "Journeys",
      name: "Brokers can go from quote to bind: today, in the future and past-dated",
      cases: 12,
    },
    { id: "docs", group: "Documents", name: "Every document fills every field", cases: 8 },
    { id: "hidden", group: "Hidden fields", name: "Hidden fields receive the rating details", cases: 5 },
    ...(trading === "aggregator"
      ? [{ id: "agg", group: "Journeys" as const, name: "Quotes from the aggregator arrive with every mapped field", cases: 16 }]
      : []),
  ];
}

function journeyPages({ line, trading }: NewProduct): JourneyPage[] {
  const auto = trading === "automatic";
  const review = trading === "manual" ? { outcome: "refer" as const, reason: "An underwriter reviews every case." } : {};
  const refer = (reason: string) =>
    auto ? { outcome: "decline" as const, reason } : { outcome: "refer" as const, reason };
  const bands: Record<InsuranceClass, string[]> = {
    Cyber: ["Up to £500k", "£500k to £2m", "£2m to £10m"],
    "Management Liability": ["Up to £500k", "£500k to £2m", "£2m to £10m"],
    "Professional Indemnity": ["Up to £250k", "£250k to £1m", "£1m to £10m"],
    "Haulage Motor Fleet": ["Up to 5 vehicles", "6 to 20 vehicles", "21 to 100 vehicles"],
    Property: ["Up to £500k", "£500k to £2m", "£2m to £10m"],
    Other: ["Up to £500k", "£500k to £2m", "£2m to £10m"],
  };
  return [
    {
      title: "About the business",
      questions: [
        {
          id: "exposure",
          text: EXPOSURE[line],
          options: bands[line].map((label, i) => ({ label, factor: [1, 1.9, 3.6][i] })),
        },
        {
          id: "territory",
          text: "Where are the customers based?",
          options: [
            { label: "UK only", factor: 1 },
            { label: "UK and EU", factor: 1.1 },
            {
              label: "US or Canada",
              outcome: "decline",
              reason: "We can't quote for customers in the US or Canada.",
            },
          ],
        },
        {
          id: "vulnerable",
          text: "Could this customer be considered vulnerable?",
          options: [{ label: "No", factor: 1 }, { label: "Yes", ...refer("The customer may need extra care.") }],
        },
      ],
    },
    {
      title: "Claims and cover",
      questions: [
        {
          id: "claims",
          text: "Claims in the last 5 years",
          options: [
            { label: "None", factor: 1 },
            { label: "1", factor: 1.1 },
            { label: "2 or more", ...refer("Two or more claims in 5 years.") },
          ],
        },
        {
          id: "limit",
          text: "What limit do you need?",
          options: [
            { label: "£1m", factor: 1, ...review },
            { label: "£2m", factor: 1.3, ...review },
            { label: "£5m", factor: 1.85, ...review },
          ],
        },
      ],
    },
  ];
}

export function makeBuild(input: NewProduct, over: { id?: string; startedAt?: string } = {}): Build {
  const id = over.id ?? `${slug(input.name)}-${Math.random().toString(36).slice(2, 6)}`;
  return {
    id,
    name: input.name.trim(),
    line: input.line,
    carrier: input.carrier.trim(),
    trading: input.trading,
    brief: input.brief.trim(),
    startedAt: over.startedAt ?? new Date().toISOString(),
    targetDays: 14,
    variants: input.variants,
    artefacts: [briefDocument(input.brief), ...documentsFor(input.carrier.trim(), input.trading)],
    concepts: concepts(input),
    issues: issues(input),
    parts: parts(input, slug(input.name)),
    tests: tests(input),
    signOffs: [
      { id: "tpm", party: P.tpm, what: "The definition, test record and documentation" },
      { id: "underwriter", party: P.underwriter, what: "The rules and prices" },
      {
        id: "insurer",
        party: P.insurer(input.carrier.trim()),
        what: "The product against the authority, and every document",
      },
    ],
    journey: { basePremium: 250, pages: journeyPages(input) },
    mapping: input.trading === "aggregator" ? mapping(input.line) : [],
    time: [],
  };
}

import { P } from "@/data/people";
import type {
  AgentId,
  Change,
  ChangeKind,
  ChangeSource,
  Finding,
  ImpactArea,
  ImpactCell,
  LiveProduct,
  PeopleTask,
  TestCheck,
} from "@/data/types";

export const CHANGE_KINDS: { value: ChangeKind; label: string; explain: string }[] = [
  { value: "question", label: "New or changed question", explain: "Forms, rules, reports and PDF forms" },
  { value: "rule", label: "Decline or referral rule", explain: "Rules and the referral library" },
  { value: "rating", label: "New rating workbook", explain: "Prices tested before and after the swap" },
  { value: "mi", label: "New reporting field", explain: "Rating output, hidden field and reports" },
  { value: "wording", label: "Wording or document", explain: "Templates, wording and insurer approval" },
  { value: "platform", label: "Platform fix", explain: "Something a platform release broke" },
];

const AREAS: Record<ChangeKind, Partial<Record<ImpactArea, ImpactCell>>> = {
  question: { webForm: "agent", rules: "agent", reports: "agent", insurer: "people", training: "people" },
  rule: { rules: "agent", reports: "agent", insurer: "people", training: "people" },
  rating: { rating: "agent", insurer: "people" },
  mi: { rating: "agent", hidden: "agent", reports: "agent" },
  wording: { documents: "agent", insurer: "people" },
  platform: { webForm: "agent", documents: "agent" },
};

const EDIT: Record<ChangeKind, { part: string; text: string; agent: AgentId; before: string; after: string }> = {
  question: {
    part: "Web form and rules",
    text: "Add the question to the form and link it to the rules",
    agent: "journey",
    before: "Not asked",
    after: "Asked on 'About the business', answer saved and reported",
  },
  rule: {
    part: "Rules",
    text: "Change the rule and its test case",
    agent: "builder",
    before: "Current rule",
    after: "New threshold, with a test case on each side of it",
  },
  rating: {
    part: "Rating engine",
    text: "Swap in the new workbook",
    agent: "builder",
    before: "Current workbook",
    after: "New workbook, every factor read again",
  },
  mi: {
    part: "Rating output, hidden field and report",
    text: "Send the value from the rating engine, store it in a hidden field and add a report column",
    agent: "builder",
    before: "Not captured",
    after: "Captured on every quote and shown in the monthly report",
  },
  wording: {
    part: "Documents",
    text: "Update the template or wording",
    agent: "writer",
    before: "Current version",
    after: "New version, every field checked",
  },
  platform: {
    part: "Definition",
    text: "Adapt to the platform's new component",
    agent: "builder",
    before: "Old component",
    after: "New component, same behaviour",
  },
};

export interface NewChange {
  title: string;
  summary: string;
  source: ChangeSource;
  kind: ChangeKind;
  raisedBy: string;
  productIds: string[];
}

export function makeChange(
  input: NewChange,
  ref: string,
  products: LiveProduct[],
  inFlight: { ref: string; id: string; productIds: string[] }[],
): Change {
  const chosen = products.filter((item) => input.productIds.includes(item.id));
  const carriers = [...new Set(chosen.map((item) => item.carrier))];
  const withPdf = input.kind === "question" ? chosen.filter((item) => item.pdfForm) : [];
  const needsInsurer = AREAS[input.kind].insurer === "people";
  const needsTraining = AREAS[input.kind].training === "people";
  const edit = EDIT[input.kind];

  const findings: Finding[] = inFlight
    .filter((other) => other.productIds.some((id) => input.productIds.includes(id)))
    .slice(0, 2)
    .map((other) => ({
      id: `after-${other.id}`,
      kind: "conflict",
      text: `${other.ref} is already changing ${
        other.productIds.filter((id) => input.productIds.includes(id)).length
      } of the same products.`,
      suggestion: `Release this after ${other.ref}, so neither undoes the other.`,
      after: other.id,
    }));
  if (input.kind === "question" || input.kind === "rule") {
    findings.push({
      id: "reuse",
      kind: "reuse",
      text: "The referral library has REF-07 'Customer circumstances need review', which covers similar cases.",
      suggestion: "Tie into REF-07 instead of adding a new rule.",
    });
  }

  const tasks: PeopleTask[] = [
    ...(withPdf.length
      ? [
          {
            id: "pdf",
            kind: "document" as const,
            text: `Update the PDF proposal form for ${withPdf.map((item) => item.short).join(" and ")}`,
            owner: P.marketing,
            dueInDays: 10,
          },
        ]
      : []),
    ...(needsTraining
      ? [
          {
            id: "training",
            kind: "training" as const,
            text: "Brief underwriters on what changes for them",
            owner: P.training,
            dueInDays: 12,
          },
        ]
      : []),
  ];

  const tests: TestCheck[] = [
    ...(input.kind === "rating"
      ? [
          {
            id: "old",
            group: "Pricing" as const,
            phase: "before" as const,
            name: "Before the swap: prices still match the current workbook",
            cases: 48 * chosen.length,
          },
          {
            id: "new",
            group: "Pricing" as const,
            phase: "after" as const,
            name: "After the swap: prices match the new workbook",
            cases: 48 * chosen.length,
            examples: [
              { name: "Smallest band, no claims", before: 250, expected: 262.5 },
              { name: "Middle band, 1 claim", before: 672.82, expected: 701.4 },
            ],
          },
        ]
      : [
          {
            id: "change",
            group: (input.kind === "wording" ? "Documents" : "Journeys") as TestCheck["group"],
            name: "The change works on every product it touches",
            cases: 4 * chosen.length,
          },
        ]),
    {
      id: "pack",
      group: "Regression",
      name: "Regression pack: everything else is unchanged",
      cases: chosen.reduce((sum, item) => sum + item.checks, 0),
    },
  ];

  return {
    id: ref.toLowerCase(),
    ref,
    title: input.title.trim(),
    source: input.source,
    kind: input.kind,
    raisedBy: input.raisedBy,
    raisedAt: new Date().toISOString(),
    summary: input.summary.trim(),
    impact: Object.fromEntries(
      chosen.map((item) => [
        item.id,
        {
          ...AREAS[input.kind],
          ...(input.kind === "question" && item.pdfForm ? { pdfForm: "people" as const } : {}),
        },
      ]),
    ),
    findings,
    edits: chosen.map((item) => ({ id: `e-${item.id}`, productId: item.id, ...edit })),
    tasks,
    tests,
    signOffs: [
      { id: "tpm", party: P.tpm, what: "The changes and the test record" },
      ...(input.kind === "platform" || input.kind === "mi"
        ? []
        : [{ id: "underwriter", party: P.underwriter, what: "The rules and prices" }]),
      ...(needsInsurer
        ? carriers.map((carrier) => ({
            id: `insurer-${carrier.toLowerCase()}`,
            party: P.insurer(carrier),
            what: "The change against the authority",
          }))
        : []),
    ],
    time: [],
  };
}

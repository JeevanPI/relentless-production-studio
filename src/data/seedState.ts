import { BUILDS } from "@/data/builds";
import { CHANGES } from "@/data/changes";
import { TPM_NAME } from "@/data/people";
import { seedSources } from "@/data/sources";
import { REGRESSION_RUNS } from "@/data/products";
import { daysAgo, shortDate } from "@/lib/dates";
import type {
  ArtefactState,
  Build,
  BuildState,
  Change,
  ChangeState,
  StudioEvent,
  StudioState,
} from "@/data/types";

export function freshBuildState(build: Build): BuildState {
  return {
    version: 1,
    fixed: [],
    runs: [],
    signedOff: {},
    evidence: {},
    asked: {},
    artefacts: Object.fromEntries(
      build.artefacts.map((a) => [
        a.id,
        { completeness: a.completeness, status: a.status, version: a.status === "missing" ? 0 : 1, missing: a.missing },
      ]),
    ),
    issues: {},
    concepts: {},
    questions: [],
    parts: Object.fromEntries(
      build.parts.map((p) => [
        p.id,
        { status: "drafted", history: [{ version: 1, at: build.startedAt, note: "First draft" }] },
      ]),
    ),
    mapping: Object.fromEntries(build.mapping.map((m) => [m.id, m.suggested])),
    variants: build.variants,
  };
}

export function freshChangeState(): ChangeState {
  return {
    version: 1,
    fixed: [],
    runs: [],
    signedOff: {},
    evidence: {},
    asked: {},
    findings: {},
    tasks: {},
    editsApproved: false,
  };
}

function signedDocs(build: Build, daysBack: number): Record<string, ArtefactState> {
  return Object.fromEntries(
    build.artefacts.map((a) => [
      a.id,
      {
        completeness: 100,
        status: a.id === "interview" ? "draft" : "signed_off",
        version: a.id === "authority" ? 2 : 1,
        missing: [],
        file: `${a.id}.${a.id === "rating" ? "xlsx" : a.id === "interview" ? "mp4" : "pdf"}`,
        signedAt: a.id === "interview" ? undefined : daysAgo(daysBack, 15),
        note: a.id === "brief" ? undefined : a.onRead.note,
        evidence: a.signsOff.role === "tpm" || a.id === "interview" ? undefined : `Email, ${shortDate(daysAgo(daysBack))}`,
      } satisfies ArtefactState,
    ]),
  );
}

function settled(build: Build, daysBack: number): BuildState["issues"] {
  return Object.fromEntries(
    build.issues.map((i) => [
      i.id,
      { status: "settled", how: "accepted", decision: i.suggestion, at: daysAgo(daysBack, 11) },
    ]),
  );
}

const confirmed = (build: Build): BuildState["concepts"] =>
  Object.fromEntries(build.concepts.filter((c) => c.verdict === "to_confirm").map((c) => [c.id, "not_needed"]));

function seedBuilds(): Record<string, BuildState> {
  const [pi, agg, startups, property] = BUILDS;
  const piState = freshBuildState(pi);
  const doc = (d: Partial<ArtefactState>): ArtefactState => ({
    completeness: 0,
    status: "missing",
    version: 0,
    missing: [],
    ...d,
  });
  piState.artefacts = {
    brief: doc({ completeness: 100, status: "signed_off", version: 1, file: "pi-brief.docx", signedAt: daysAgo(2, 10) }),
    authority: doc({ completeness: 85, status: "draft", version: 1, file: "zurich-authority-pi.pdf", missing: ["Maximum fee income for contractors isn't stated"], note: "Found limits, excess bands and territories", askedAt: daysAgo(1, 9) }),
    guidelines: doc({ completeness: 70, status: "draft", version: 1, file: "pi-guidelines-draft.docx", missing: ["Nothing on US or Canadian clients", "No threshold for large contracts"], note: "Drafted 7 decline and 12 referral criteria" }),
    interview: doc({ missing: ["Not recorded yet"] }),
    questions: doc({ completeness: 60, status: "draft", version: 1, file: "pi-questions.xlsx", missing: ["Asks for turnover instead of fee income", "No vulnerable-customer question"], note: "Read 38 questions; 24 match the question library" }),
    wording: doc({ completeness: 90, status: "draft", version: 1, file: "zurich-pi-wording.pdf", missing: ["Run-off extension mentioned but not attached"], note: "Read 14 sections and 3 extensions", askedAt: daysAgo(1, 9) }),
    rating: doc({ missing: ["Not added yet"], askedAt: daysAgo(2, 11) }),
    templates: doc({ completeness: 40, status: "draft", version: 1, file: "quote-template.docx", missing: ["Schedule has no retroactive date", "No template for referred quotes"], note: "Read quote summary and schedule" }),
  };

  const aggState: BuildState = {
    ...freshBuildState(agg),
    artefacts: signedDocs(agg, 3),
    issues: settled(agg, 3),
    concepts: confirmed(agg),
  };
  for (const id of ["questions", "rules"]) aggState.parts[id] = { ...aggState.parts[id], status: "approved" };

  const startupState: BuildState = {
    ...freshBuildState(startups),
    version: 2,
    artefacts: signedDocs(startups, 5),
    issues: settled(startups, 5),
    concepts: confirmed(startups),
    runs: [{ version: 2, at: daysAgo(0, 8, 40), failed: ["pricing"] }],
  };
  for (const p of startups.parts)
    startupState.parts[p.id] = {
      status: "approved",
      history:
        p.id === "questions"
          ? [
              { version: 1, at: daysAgo(8), note: "First draft" },
              { version: 2, at: daysAgo(4, 14), note: "Sent back: ask 'under 3 years', not 'under 2'" },
            ]
          : [{ version: 1, at: daysAgo(8), note: "First draft" }],
    };

  const propertyState: BuildState = {
    ...freshBuildState(property),
    version: 3,
    fixed: ["pricing"],
    artefacts: signedDocs(property, 6),
    issues: settled(property, 7),
    concepts: confirmed(property),
    runs: [
      { version: 2, at: daysAgo(4, 10), failed: ["pricing"] },
      { version: 3, at: daysAgo(3, 11), failed: [] },
    ],
    signedOff: { tpm: daysAgo(3, 15) },
    asked: { underwriter: daysAgo(3, 15, 5) },
  };
  for (const p of property.parts)
    propertyState.parts[p.id] = {
      status: "approved",
      history: [{ version: 1, at: daysAgo(9), note: "First draft" }],
    };

  return { [pi.id]: piState, [agg.id]: aggState, [startups.id]: startupState, [property.id]: propertyState };
}

function seedChanges(): Record<string, ChangeState> {
  const accept = (change: Change) =>
    Object.fromEntries(
      change.findings.map((f) => [f.id, { decision: "accepted" as const, note: f.suggestion }]),
    );
  const ch103 = CHANGES.find((c) => c.id === "ch-103")!;
  return {
    "ch-104": { ...freshChangeState(), asked: { "task:training": daysAgo(5, 10) } },
    "ch-105": { ...freshChangeState(), runs: [{ version: 1, at: daysAgo(4, 6, 10), failed: ["date", "excess"] }] },
    "ch-103": {
      ...freshChangeState(),
      findings: accept(ch103),
      editsApproved: true,
      runs: [{ version: 1, at: daysAgo(7, 12), failed: [] }],
      signedOff: { tpm: daysAgo(7, 13), underwriter: daysAgo(6, 10) },
      evidence: { underwriter: `Email, ${shortDate(daysAgo(6))}: "Happy with the new prices"` },
      asked: { underwriter: daysAgo(7, 13), axa: daysAgo(6, 10, 30) },
    },
  };
}

function seedEvents(): StudioEvent[] {
  let id = 0;
  const e = (at: string, kind: StudioEvent["kind"], text: string, by: Partial<StudioEvent>, workId?: string): StudioEvent => ({
    id: `seed-${id++}`,
    at,
    kind,
    text,
    workId,
    ...by,
  });
  const me = { person: TPM_NAME };
  return [
    e(daysAgo(12, 9, 5), "setup", "Property · Small landlords started from the brief", me, "property-landlords"),
    e(daysAgo(12, 9, 6), "setup", "Drew up the plan: 8 documents to gather, then five steps", { agent: "planner", read: ["Product brief"], changed: ["Plan"] }, "property-landlords"),
    e(daysAgo(12, 14, 4), "document", "Added MLP workbook v5, emailed by Daniel Osei", { ...me, changed: ["MLP workbook"] }, "ch-103"),
    e(daysAgo(12, 14, 9), "decision", "Checked 7 live products: 3 affected, 9 changes for agents, 3 for people", { agent: "analyst", read: ["7 product definitions", "MLP workbook v5"], changed: ["Impact check"] }, "ch-103"),
    e(daysAgo(9, 9, 3), "setup", "Management Liability · Start-ups started from the brief", me, "mlp-startups"),
    e(daysAgo(7, 12, 0), "test", "Regression tests on version 1: all 249 passing", { agent: "test", read: ["Workbook v4 examples", "Workbook v5 examples"], changed: ["Test record"] }, "ch-103"),
    e(daysAgo(7, 13, 0), "approval", "Approved the changes and the test record", me, "ch-103"),
    e(daysAgo(6, 10, 0), "approval", "Recorded Priya Nair's approval of the new prices, given by email", me, "ch-103"),
    e(daysAgo(6, 11, 2), "setup", "Raised the vulnerable-customer change from an email by Ruth Calder", me, "ch-104"),
    e(daysAgo(6, 11, 6), "decision", "Checked 7 live products: all 7 affected, 4 points need a decision", { agent: "analyst", read: ["7 product definitions", "Referral library", "Work in progress"], changed: ["Impact check"] }, "ch-104"),
    e(daysAgo(6, 9, 2), "setup", "Cyber · Sole traders (aggregator) started from the brief", me, "cyber-sole"),
    e(daysAgo(4, 6, 10), "test", "Regression pack after platform release 2026.12: 2 of 1,802 failing", { agent: "watch", read: ["Platform release notes", "Regression pack"], changed: ["CH-105 raised"] }, "ch-105"),
    e(daysAgo(4, 14, 12), "rebuild", "Rebuilt 'Questions and forms' as version 2", { agent: "journey", read: ["Your note", "Authority letter"], changed: ["Questions and forms"] }, "mlp-startups"),
    e(daysAgo(4, 14, 10), "decision", "Sent back 'Questions and forms': ask 'under 3 years', not 'under 2'", me, "mlp-startups"),
    e(daysAgo(3, 11, 2), "test", "Tests on version 3: all passing", { agent: "test", read: ["Rating workbook", "Definition v3"], changed: ["Test record"] }, "property-landlords"),
    e(daysAgo(3, 15, 0), "approval", "Approved the definition, test record and documentation", me, "property-landlords"),
    e(daysAgo(2, 9, 4), "setup", "Professional Indemnity · Tech and consultancy started from the brief", me, "pi-tech"),
    e(daysAgo(2, 9, 5), "setup", "Drew up the plan: 7 documents to gather, then five steps", { agent: "planner", read: ["Product brief"], changed: ["Plan"] }, "pi-tech"),
    e(daysAgo(1, 9, 30), "document", "Read 5 documents and scored how complete each one is", { agent: "analyst", read: ["Authority letter", "Guidelines", "Question set", "Wording", "Templates"], changed: ["Completeness scores"] }, "pi-tech"),
    e(daysAgo(1, 9, 41), "decision", "Found 2 clashes and 3 gaps between the documents", { agent: "analyst", read: ["Authority letter", "Guidelines", "Question set"], changed: ["Gaps and clashes"] }, "pi-tech"),
    e(daysAgo(1, 16, 20), "rebuild", "Matched 7 of 8 fields to the aggregator's definition", { agent: "builder", read: ["Aggregator's definition"], changed: ["Aggregator mapping"] }, "cyber-sole"),
    e(daysAgo(0, 8, 40), "test", "Tests on version 2: 1 failing", { agent: "test", read: ["Rating workbook", "Definition v2"], changed: ["Test record"] }, "mlp-startups"),
    e(daysAgo(0, 8, 55), "document", "Updated the documentation for Start-ups to match version 2", { agent: "writer", read: ["Definition v2"], changed: ["Product documentation"] }, "mlp-startups"),
  ];
}

export function seedState(): StudioState {
  return {
    sources: seedSources(),
    actions: [],
    customBuilds: [],
    customChanges: [],
    builds: seedBuilds(),
    changes: seedChanges(),
    events: seedEvents(),
    lessons: [
      {
        id: "lesson-1",
        at: daysAgo(4, 14, 10),
        text: "For start-ups, take the trading age from the authority letter, not the statement of facts.",
        from: "Management Liability · Start-ups",
        agent: "journey",
        status: "proposed",
      },
      {
        id: "lesson-2",
        at: daysAgo(40),
        text: "Always check whether the aggregator's excess is compulsory or voluntary before mapping it.",
        from: "Cyber · Aggregator",
        agent: "builder",
        status: "learned",
      },
    ],
    runs: REGRESSION_RUNS,
    suggestions: {},
    settings: { integration: "unknown", noteTaker: "unknown", keepRecordings: "unknown" },
    draft: null,
    seenAt: daysAgo(1, 17),
  };
}

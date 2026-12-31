import { useSyncExternalStore } from "react";
import { makeBuild, parts as draftParts, slug, type NewProduct } from "@/data/buildTemplate";
import { makeChange, type NewChange } from "@/data/changeTemplate";
import { TPM_NAME, agent as findAgent, partyLabel, partyName } from "@/data/people";
import { sampleTranscript } from "@/data/sources";
import { SOURCE_TYPES } from "@/data/sourceTypes";
import { SUGGESTIONS, TOTAL_CHECKS } from "@/data/products";
import { freshBuildState, freshChangeState, seedState } from "@/data/seedState";
import type {
  Build,
  BuildState,
  Change,
  ChangeState,
  ConceptVerdict,
  CaptureMethod,
  CreateDraft,
  Source,
  SourceFinding,
  Party,
  StudioEvent,
  StudioState,
  Variant,
  WorkState,
  SourceUse,
  IssueState,
  ArtefactState,
} from "@/data/types";
import {
  buildSignOffBlock,
  documentsCovered,
  changeSignOffBlock,
  editsBlock,
  failingNow,
  goLiveBlock,
  testBlock,
  partApprovalBlock,
  totalCases,
} from "@/domain/rules";
import {
  acceptedFindings,
  askAbout,
  conflictOf,
  coverGuide,
  recheck,
  isRecording,
  draftGuide,
  emailLines,
  extractFindings,
  fileBlock,
  parseTranscript,
  suggestTarget,
  summarise,
} from "@/domain/sources";
import { allBuilds, allChanges, checksFor, liveProducts, type FollowUp } from "@/domain/studio";

/**
 * The whole studio's state, kept in this browser only. Every action goes through here, checks its
 * gate in `domain/rules.ts`, and writes to the audit trail.
 */

const KEY = "product-studio-v2";

function load(): StudioState {
  const fresh = seedState();
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) {
      const kept = { ...fresh, ...(JSON.parse(saved) as StudioState) };
      // Drafts are worked out from the product's details, so products made earlier get the current ones.
      return { ...kept, customBuilds: kept.customBuilds.map((b) => ({ ...b, parts: draftParts(b, slug(b.name)) })) };
    }
  } catch {
    // Blocked or unreadable storage: start afresh.
  }
  return fresh;
}

let state = load();
const listeners = new Set<() => void>();

function set(next: StudioState) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked: carry on in memory.
  }
  listeners.forEach((listener) => listener());
}

export function useStudio(): StudioState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
}

export const getStudio = () => state;
export const resetStudio = () => set(seedState());

type NewEvent = Omit<StudioEvent, "id" | "at" | "workId">;
const now = () => new Date().toISOString();
const uid = () => Math.random().toString(36).slice(2, 10);

function stamp(events: NewEvent[], workId?: string): StudioEvent[] {
  return events.map((event, index) => ({
    ...event,
    // A millisecond apart, so the order they happened in is kept.
    at: new Date(Date.now() + index).toISOString(),
    id: uid(),
    workId,
  }));
}

/** Only the TPM uses Product Studio, so every action that isn't an agent's is theirs. */
const me = (kind: StudioEvent["kind"], text: string): NewEvent => ({ kind, text, person: TPM_NAME });

function updateBuild(id: string, edit: (s: BuildState, b: Build) => [BuildState, NewEvent[]] | null) {
  const build = allBuilds(state).find((b) => b.id === id);
  const current = state.builds[id];
  const result = build && current ? edit(current, build) : null;
  if (!result) return false;
  set({
    ...state,
    builds: { ...state.builds, [id]: result[0] },
    events: [...state.events, ...stamp(result[1], id)],
  });
  return true;
}

function updateChange(id: string, edit: (s: ChangeState, c: Change) => [ChangeState, NewEvent[]] | null) {
  const change = allChanges(state).find((c) => c.id === id);
  const current = state.changes[id];
  const result = change && current ? edit(current, change) : null;
  if (!result) return false;
  set({
    ...state,
    changes: { ...state.changes, [id]: result[0] },
    events: [...state.events, ...stamp(result[1], id)],
  });
  return true;
}

/** A new version clears approvals, but people still have the tasks they were asked to do. */
const tasksOnly = (asked: Record<string, string>) =>
  Object.fromEntries(Object.entries(asked).filter(([id]) => id.startsWith("task:")));

/** A new version: tests are out of date and every sign-off is cleared. */
export function bump<T extends WorkState>(s: T): [T, NewEvent[]] {
  const hadSignOffs = Object.keys(s.signedOff).length > 0;
  return [
    { ...s, version: s.version + 1, signedOff: {}, evidence: {}, asked: tasksOnly(s.asked), packSentAt: undefined, releaseDate: undefined },
    hadSignOffs
      ? [{ kind: "approval", agent: "planner", text: `Cleared the approvals: version ${s.version + 1} needs approving again` }]
      : [],
  ];
}

/** Bump only once this version has been tested or signed; until then a draft just changes. */
function touch(s: BuildState): [BuildState, NewEvent[]] {
  return s.runs.some((r) => r.version === s.version) || Object.keys(s.signedOff).length ? bump(s) : [s, []];
}

/* ----------------------------------------------------------------------- new products -- */

export function createProduct(input: NewProduct, files: Record<string, string>, sourceId?: string): string {
  const build = makeBuild(input);
  set({
    ...state,
    draft: null,
    customBuilds: [...state.customBuilds, build],
    builds: { ...state.builds, [build.id]: freshBuildState(build) },
    events: [
      ...state.events,
      ...stamp(
        [
          me("setup", `${build.name} started from the brief`),
          {
            kind: "setup",
            agent: "planner",
            text: `Drew up the plan: ${build.artefacts.length - 1} documents to gather, then five steps`,
            read: ["Product brief"],
            changed: ["Plan"],
          },
        ],
        build.id,
      ),
    ],
  });
  for (const [docId, file] of Object.entries(files)) addDocument(build.id, docId, file);
  if (sourceId) linkSource(sourceId, build.id);
  return build.id;
}

export function saveDraft(draft: CreateDraft | null) {
  set({ ...state, draft });
}

export function addDocument(buildId: string, docId: string, file: string) {
  return updateBuild(buildId, (s, b) => {
    const doc = b.artefacts.find((a) => a.id === docId);
    if (!doc) return null;
    // Something new to read after testing or an approval means a new version.
    const [next, cleared] = touch(s);
    return [
      {
        ...next,
        artefacts: {
          ...next.artefacts,
          [docId]: { ...s.artefacts[docId], ...doc.onRead, status: "draft", version: 1, file, extra: undefined, askedAt: undefined, signedAt: undefined, evidence: undefined, notNeeded: false },
        },
      },
      [
        me("document", `Added ${doc.name.toLowerCase()}`),
        { kind: "document", agent: "analyst", text: `${doc.name}: ${doc.onRead.note}`, read: [file], changed: ["Completeness score"] },
        ...cleared,
      ],
    ];
  });
}

/** Another file for a document that is already there, such as an endorsement. It's kept with it, not in place of it. */
export function attachFile(buildId: string, docId: string, file: string) {
  return updateBuild(buildId, (s, b) => {
    const doc = b.artefacts.find((a) => a.id === docId);
    const d = s.artefacts[docId];
    if (!doc || !d || d.status === "missing") return null;
    const [next, cleared] = touch(s);
    return [
      {
        ...next,
        artefacts: { ...next.artefacts, [docId]: { ...d, status: "draft", extra: [...(d.extra ?? []), file], askedAt: undefined, signedAt: undefined, evidence: undefined } },
      },
      [
        me("document", `Added another file to ${doc.name.toLowerCase()}`),
        { kind: "document", agent: "analyst", text: `Read ${file} with ${doc.name.toLowerCase()}`, read: [file], changed: [doc.name] },
        ...cleared,
      ],
    ];
  });
}

export function replaceDocument(buildId: string, docId: string, file: string) {
  return updateBuild(buildId, (s, b) => {
    const doc = b.artefacts.find((a) => a.id === docId);
    if (!doc || s.artefacts[docId].status === "missing") return null;
    const previous = s.artefacts[docId];
    // The mock has one set of differences, used the first time a document is replaced.
    const changes = previous.changes ? [] : doc.nextVersion;
    const affected = [...new Set(changes.map((c) => c.affects))].filter((id) => s.parts[id]);
    // Always a new version once tested or approved: people approve the documents along with the product.
    const [next, cleared] = touch(s);
    const parts = { ...next.parts };
    for (const id of affected) {
      parts[id] = {
        status: "drafted",
        history: [...parts[id].history, { version: next.version, at: now(), note: `Rebuilt from ${doc.name.toLowerCase()} v${previous.version + 1}` }],
      };
    }
    const titles = affected.map((id) => b.parts.find((p) => p.id === id)!.title);
    return [
      {
        ...next,
        parts,
        artefacts: {
          ...next.artefacts,
          [docId]: { ...previous, completeness: 100, missing: [], status: "draft", version: previous.version + 1, file, extra: undefined, changes, signedAt: undefined, askedAt: undefined, evidence: undefined },
        },
      },
      [
        me("document", `Replaced ${doc.name.toLowerCase()} with version ${previous.version + 1}`),
        {
          kind: "document",
          agent: "analyst",
          text: changes.length ? `Found ${changes.length} ${changes.length === 1 ? "difference" : "differences"} in ${doc.name.toLowerCase()} v${previous.version + 1}` : `No differences found in ${doc.name.toLowerCase()} v${previous.version + 1}`,
          read: [previous.file ?? doc.name, file],
          changed: ["Document comparison"],
        },
        ...(titles.length
          ? [{ kind: "rebuild" as const, agent: "builder" as const, text: `Rebuilt ${titles.join(" and ")} for you to check`, read: [file], changed: titles }]
          : []),
        ...cleared,
      ],
    ];
  });
}


export function markNotNeeded(buildId: string, docId: string, notNeeded: boolean) {
  return updateBuild(buildId, (s, b) => {
    const doc = b.artefacts.find((a) => a.id === docId);
    // An interview is recommended, but the TPM can decide to carry on without one.
    if (!doc || (doc.need === "always" && doc.id !== "interview")) return null;
    return [
      { ...s, artefacts: { ...s.artefacts, [docId]: { ...s.artefacts[docId], notNeeded } } },
      [me("decision", `${doc.name} ${notNeeded ? "isn't needed" : "is needed after all"}`)],
    ];
  });
}


/** `evidence` is set when the TPM records an approval someone gave outside the app. */
export function signDocument(buildId: string, docId: string, evidence?: string) {
  return updateBuild(buildId, (s, b) => {
    const doc = b.artefacts.find((a) => a.id === docId);
    if (!doc || s.artefacts[docId].status === "missing") return null;
    return [
      { ...s, artefacts: { ...s.artefacts, [docId]: { ...s.artefacts[docId], status: "signed_off", signedAt: now(), askedAt: undefined, evidence } } },
      [me("approval", evidence ? `Recorded ${partyLabel(doc.signsOff)}'s approval of the ${doc.name.toLowerCase()}: ${evidence}` : `Approved the ${doc.name.toLowerCase()}`)],
    ];
  });
}

export function settleIssue(buildId: string, issueId: string, how: "accepted" | "own", decision: string) {
  return updateBuild(buildId, (s, b) => {
    const issue = b.issues.find((i) => i.id === issueId);
    if (!issue) return null;
    const [next, cleared] = touch(s);
    return [
      { ...next, issues: { ...next.issues, [issueId]: { status: "settled", how, decision, at: now() } } },
      [
        me("decision", `${issue.title}: ${decision}`),
        { kind: "rebuild", agent: "builder", text: `Updated the draft: ${issue.title.toLowerCase()}`, read: ["Your decision"], changed: ["Definition draft"] },
        ...cleared,
      ],
    ];
  });
}

export function reopenIssue(buildId: string, issueId: string) {
  return updateBuild(buildId, (s, b) => {
    const issue = b.issues.find((i) => i.id === issueId);
    if (!issue) return null;
    const [next, cleared] = touch(s);
    return [
      { ...next, issues: { ...next.issues, [issueId]: { status: "open" } } },
      [me("decision", `Reopened: ${issue.title}`), ...cleared],
    ];
  });
}

export function addQuestion(buildId: string, to: Party, text: string, issueId?: string) {
  return updateBuild(buildId, (s) => [
    {
      ...s,
      questions: [...s.questions, { id: uid(), to, text, at: now(), issueId }],
      issues: issueId ? { ...s.issues, [issueId]: { status: "asked" } } : s.issues,
    },
    [me("question", `To find out from ${partyLabel(to)}: ${text}`)],
  ]);
}


/** An answer the TPM records closes the gap or clash it was about, as a logged decision. */
export function answerQuestion(buildId: string, questionId: string, answer: string) {
  return updateBuild(buildId, (s) => {
    const q = s.questions.find((x) => x.id === questionId);
    if (!q || q.answeredAt) return null;
    const [next, cleared] = q.issueId ? touch(s) : [s, []];
    return [
      {
        ...next,
        questions: next.questions.map((x) => (x.id === questionId ? { ...x, answer, answeredAt: now() } : x)),
        issues: q.issueId
          ? { ...next.issues, [q.issueId]: { status: "settled", how: "answered", decision: answer, at: now() } }
          : next.issues,
      },
      [me("question", `${partyLabel(q.to)} answered: ${answer}`), ...cleared],
    ];
  });
}

export function setConcept(buildId: string, conceptId: string, verdict: ConceptVerdict) {
  return updateBuild(buildId, (s, b) => {
    const concept = b.concepts.find((c) => c.id === conceptId);
    if (!concept) return null;
    const [next, cleared] = touch(s);
    return [
      { ...next, concepts: { ...next.concepts, [conceptId]: verdict } },
      [me("decision", `${concept.name}: ${verdict === "needed" ? "needed" : "not needed"}`), ...cleared],
    ];
  });
}

export function saveVariants(buildId: string, variants: Variant[]) {
  return updateBuild(buildId, (s) => {
    if (!variants.length) return null;
    const [next, cleared] = touch(s);
    return [
      { ...next, variants },
      [me("decision", `Variants set: ${variants.map((v) => v.name).join(", ")}`), ...cleared],
    ];
  });
}

export function setMapping(buildId: string, fieldId: string, value: string) {
  return updateBuild(buildId, (s, b) => {
    const field = b.mapping.find((m) => m.id === fieldId);
    if (!field) return null;
    const [next, cleared] = touch(s);
    return [
      { ...next, mapping: { ...next.mapping, [fieldId]: value } },
      [me("decision", value ? `Matched '${field.ours}' to ${value}` : `Cleared the match for '${field.ours}'`), ...cleared],
    ];
  });
}

export function approvePart(buildId: string, partId: string) {
  return updateBuild(buildId, (s, b) => {
    const part = b.parts.find((p) => p.id === partId);
    if (!part || partApprovalBlock(b, s, partId)) return null;
    return [
      { ...s, parts: { ...s.parts, [partId]: { ...s.parts[partId], status: "approved" } } },
      [me("approval", `Approved '${part.title}'`)],
    ];
  });
}

export function sendBackPart(buildId: string, partId: string, note: string, teach: boolean) {
  const build = allBuilds(state).find((b) => b.id === buildId);
  const part = build?.parts.find((p) => p.id === partId);
  if (!build || !part) return false;
  updateBuild(buildId, (s) => {
    const [next, cleared] = bump(s);
    return [
      {
        ...next,
        parts: {
          ...next.parts,
          [partId]: {
            status: "drafted",
            history: [...next.parts[partId].history, { version: next.version, at: now(), note: `Sent back: ${note}` }],
          },
        },
      },
      [
        me("decision", `Sent back '${part.title}': ${note}`),
        { kind: "rebuild", agent: part.agent, text: `Rebuilt '${part.title}' as version ${next.version}`, read: ["Your note"], changed: [part.title] },
        ...cleared,
      ],
    ];
  });
  if (teach) {
    set({
      ...state,
      lessons: [{ id: uid(), at: now(), text: note, from: build.name, agent: part.agent, status: "proposed" }, ...state.lessons],
    });
  }
  return true;
}

export function runBuildTests(buildId: string) {
  return updateBuild(buildId, (s, b) => {
    if (testBlock(b, s)) return null;
    const failed = failingNow(b.tests, s.fixed);
    return [
      { ...s, runs: [...s.runs, { version: s.version, at: now(), failed }] },
      [
        {
          kind: "test",
          agent: "test",
          text: failed.length ? `Tests on version ${s.version}: ${failed.length} failing` : `Tests on version ${s.version}: all ${totalCases(b.tests)} passing`,
          read: ["Rating workbook", `Definition v${s.version}`],
          changed: ["Test record"],
        },
      ],
    ];
  });
}

export function fixBuildTest(buildId: string, testId: string) {
  return updateBuild(buildId, (s, b) => {
    const test = b.tests.find((t) => t.id === testId);
    if (!test?.failsFirst || s.fixed.includes(testId)) return null;
    const [next, cleared] = bump(s);
    return [
      { ...next, fixed: [...next.fixed, testId] },
      [
        me("test", `Sent a failing test to the Builder agent: ${test.name}`),
        { kind: "rebuild", agent: "builder", text: test.failsFirst.fix, read: ["Failing test"], changed: [`Definition v${next.version}`] },
        ...cleared,
      ],
    ];
  });
}


export function signBuild(buildId: string, id: string, evidence?: string) {
  return updateBuild(buildId, (s, b) => {
    const item = b.signOffs.find((x) => x.id === id);
    if (!item || s.signedOff[id] || buildSignOffBlock(b, s, id)) return null;
    const at = now();
    // One approval covers the product and that person's documents. One approved earlier keeps its own record.
    const docs = documentsCovered(b, s, id).filter((a) => s.artefacts[a.id].status === "draft");
    const artefacts = { ...s.artefacts };
    for (const a of docs) artefacts[a.id] = { ...artefacts[a.id], status: "signed_off", signedAt: at, askedAt: undefined, evidence };
    const covers = docs.length ? `. Covers ${docs.map((a) => `${a.name.toLowerCase()} v${s.artefacts[a.id].version}`).join(", ")}` : "";
    return [
      { ...s, artefacts, signedOff: { ...s.signedOff, [id]: at }, evidence: evidence ? { ...s.evidence, [id]: evidence } : s.evidence },
      [me("approval", (evidence ? `Recorded ${partyLabel(item.party)}'s approval of version ${s.version}: ${evidence}` : `Approved version ${s.version}: ${item.what.toLowerCase()}`) + covers)],
    ];
  });
}

export function setBuildDate(buildId: string, iso: string) {
  return updateBuild(buildId, (s) => [{ ...s, releaseDate: iso }, [me("release", `Release date set for ${iso.slice(0, 10)}`)]]);
}

export function goLive(buildId: string) {
  return updateBuild(buildId, (s, b) => {
    if (goLiveBlock(b, s) || s.liveAt) return null;
    return [
      { ...s, liveAt: now() },
      [
        me("release", `Released ${b.name}, version ${s.version}`),
        { kind: "document", agent: "writer", text: "Published the product documentation for the live version", read: [`Definition v${s.version}`], changed: ["Product documentation"] },
        { kind: "release", agent: "watch", text: "Added it to the regression pack and started watching", read: ["Test record"], changed: ["Regression pack"] },
      ],
    ];
  });
}

/* ---------------------------------------------------------------------------- changes -- */

export function raiseChange(input: NewChange, suggestionId?: string): string {
  const products = liveProducts(state);
  const open = allChanges(state).filter((c) => !state.changes[c.id].releasedAt);
  const highest = Math.max(...allChanges(state).map((c) => Number(c.ref.slice(3))));
  const change = makeChange(
    input,
    `CH-${highest + 1}`,
    products,
    open.map((c) => ({ ref: c.ref, id: c.id, productIds: Object.keys(c.impact) })),
  );
  set({
    ...state,
    customChanges: [...state.customChanges, change],
    changes: { ...state.changes, [change.id]: freshChangeState() },
    suggestions: suggestionId
      ? { ...state.suggestions, [suggestionId]: { outcome: "raised", note: change.ref } }
      : state.suggestions,
    events: [
      ...state.events,
      ...stamp(
        [
          me("setup", `Raised ${change.ref}: ${change.title}`),
          {
            kind: "decision",
            agent: "analyst",
            text: `Checked ${products.length} live products: ${Object.keys(change.impact).length} affected`,
            read: [`${products.length} product definitions`, "Referral library", "Work in progress"],
            changed: ["Impact check"],
          },
        ],
        change.id,
      ),
    ],
  });
  return change.id;
}

export function decideFinding(changeId: string, findingId: string, decision: "accepted" | "own", note: string) {
  return updateChange(changeId, (s) => [
    { ...s, findings: { ...s.findings, [findingId]: { decision, note } } },
    [me("decision", note)],
  ]);
}

export function undoFinding(changeId: string, findingId: string) {
  return updateChange(changeId, (s) => {
    const findings = { ...s.findings };
    delete findings[findingId];
    const [next, cleared] = s.runs.length ? bump(s) : [s, [] as NewEvent[]];
    return [{ ...next, findings, editsApproved: false }, [me("decision", "Reopened a point in the plan"), ...cleared]];
  });
}

export function completeTask(changeId: string, taskId: string, done: boolean) {
  return updateChange(changeId, (s, c) => {
    const task = c.tasks.find((t) => t.id === taskId);
    if (!task) return null;
    const tasks = { ...s.tasks };
    if (done) tasks[taskId] = now();
    else delete tasks[taskId];
    return [{ ...s, tasks }, [me("decision", `${done ? "Done" : "Reopened"}: ${task.text} (${partyLabel(task.owner)})`)]];
  });
}

export function approveEdits(changeId: string) {
  return updateChange(changeId, (s, c) => {
    if (editsBlock(c, s)) return null;
    // On a platform fix the edits are the fix, so the tests that found the break need re-running.
    const fixes = c.kind === "platform";
    const [next] = fixes ? bump(s) : [s];
    return [
      { ...next, editsApproved: true, fixed: fixes ? failingNow(c.tests, []) : next.fixed },
      [me("approval", `Approved ${c.edits.length} drafted ${c.edits.length === 1 ? "change" : "changes"}`)],
    ];
  });
}

export function sendBackEdit(changeId: string, editId: string, note: string) {
  return updateChange(changeId, (s, c) => {
    const edit = c.edits.find((e) => e.id === editId);
    if (!edit) return null;
    const [next, cleared] = bump(s);
    return [
      { ...next, editsApproved: false },
      [
        me("decision", `Sent back a drafted change to '${edit.part}': ${note}`),
        { kind: "rebuild", agent: edit.agent, text: `Redrafted '${edit.part}' as version ${next.version}`, read: ["Your note"], changed: [edit.part] },
        ...cleared,
      ],
    ];
  });
}

export function runChangeTests(changeId: string) {
  return updateChange(changeId, (s, c) => {
    if (!s.editsApproved) return null;
    const failed = failingNow(c.tests, s.fixed);
    return [
      { ...s, runs: [...s.runs, { version: s.version, at: now(), failed }] },
      [
        {
          kind: "test",
          agent: "test",
          text: failed.length ? `Regression tests on version ${s.version}: ${failed.length} failing` : `Regression tests on version ${s.version}: all ${totalCases(c.tests).toLocaleString("en-GB")} passing`,
          read: ["Regression pack"],
          changed: ["Test record"],
        },
      ],
    ];
  });
}

export function fixChangeTest(changeId: string, testId: string) {
  return updateChange(changeId, (s, c) => {
    const test = c.tests.find((t) => t.id === testId);
    if (!test?.failsFirst || s.fixed.includes(testId)) return null;
    const [next, cleared] = bump(s);
    return [
      { ...next, fixed: [...next.fixed, testId] },
      [
        me("test", `Sent a failing test to the Builder agent: ${test.name}`),
        { kind: "rebuild", agent: "builder", text: test.failsFirst.fix, read: ["Failing test"], changed: [`Change v${next.version}`] },
        ...cleared,
      ],
    ];
  });
}


export function signChange(changeId: string, id: string, evidence?: string) {
  return updateChange(changeId, (s, c) => {
    const item = c.signOffs.find((x) => x.id === id);
    if (!item || s.signedOff[id] || changeSignOffBlock(c, s, id)) return null;
    return [
      { ...s, signedOff: { ...s.signedOff, [id]: now() }, evidence: evidence ? { ...s.evidence, [id]: evidence } : s.evidence },
      [me("approval", evidence ? `Recorded ${partyLabel(item.party)}'s approval: ${evidence}` : `Approved ${c.ref}: ${item.what.toLowerCase()}`)],
    ];
  });
}

export function setChangeDate(changeId: string, iso: string) {
  return updateChange(changeId, (s) => [{ ...s, releaseDate: iso }, [me("release", `Release date set for ${iso.slice(0, 10)}`)]]);
}

export function releaseChange(changeId: string) {
  const change = allChanges(state).find((c) => c.id === changeId);
  if (!change || checksFor(state, change).some((c) => !c.done)) return false;
  return updateChange(changeId, (s, c) => {
    if (s.releasedAt) return null;
    const count = Object.keys(c.impact).length;
    return [
      { ...s, releasedAt: now() },
      [
        me("release", `Released ${c.ref} to ${count} ${count === 1 ? "product" : "products"} together`),
        { kind: "document", agent: "writer", text: "Updated the documentation of every product changed", read: [c.ref], changed: ["Product documentation"] },
        { kind: "release", agent: "watch", text: "Watching the changed products for 14 days", read: [c.ref], changed: ["Watch list"] },
      ],
    ];
  });
}

/* ------------------------------------------------------------ watch, lessons, settings -- */

export function runRegressionPack() {
  const cases = TOTAL_CHECKS;
  // Breaks stay until the change that fixes them is released.
  const fixed = Boolean(state.changes["ch-105"]?.releasedAt);
  const failures = fixed ? [] : (state.runs.find((r) => r.id === "run-12")?.failures ?? []);
  set({
    ...state,
    runs: [{ id: uid(), at: now(), reason: "Run by you", cases, failures }, ...state.runs],
    events: [
      ...state.events,
      ...stamp([
        {
          kind: "test",
          agent: "watch",
          text: failures.length ? `Regression pack on every live product: ${failures.length} failing` : `Regression pack on every live product: all ${cases.toLocaleString("en-GB")} passing`,
          read: ["Regression pack"],
          changed: ["Test record"],
        },
      ]),
    ],
  });
}

export function dismissSuggestion(id: string, note: string) {
  const title = SUGGESTIONS.find((s) => s.id === id)?.title ?? id;
  set({
    ...state,
    suggestions: { ...state.suggestions, [id]: { outcome: "dismissed", note } },
    events: [...state.events, ...stamp([me("decision", `Dismissed a suggestion (${title}): ${note}`)])],
  });
}

export function decideLesson(id: string, status: "learned" | "ignored") {
  const lesson = state.lessons.find((l) => l.id === id);
  if (!lesson) return;
  set({
    ...state,
    lessons: state.lessons.map((l) => (l.id === id ? { ...l, status } : l)),
    events: [
      ...state.events,
      ...stamp([me("decision", `${status === "learned" ? "Taught" : "Didn't teach"} the ${findAgent(lesson.agent).name} agent: ${lesson.text}`)]),
    ],
  });
}

export function saveSettings(settings: Partial<StudioState["settings"]>) {
  set({
    ...state,
    settings: { ...state.settings, ...settings },
    events: [...state.events, ...stamp([me("setup", "Changed a setting")])],
  });
}

export const markSeen = () => set({ ...state, seenAt: now() });
export const setPrefs = (prefs: NonNullable<StudioState["prefs"]>) => set({ ...state, prefs: { ...state.prefs, ...prefs } });

/* ------------------------------------------------------------------------ follow-ups -- */

/** The TPM has sent the message themselves; this notes the date, so nothing is chased too soon. */
export function markAsked(items: FollowUp[]) {
  if (!items.length) return;
  const at = now();
  let next = state;
  for (const i of items) {
    if (i.type === "action") {
      next = { ...next, actions: next.actions.map((a) => (a.id === i.refId ? { ...a, askedAt: at } : a)) };
    } else if (i.work === "change") {
      const s = next.changes[i.workId];
      const key = i.type === "task" ? `task:${i.refId}` : i.refId;
      next = { ...next, changes: { ...next.changes, [i.workId]: { ...s, asked: { ...s.asked, [key]: at } } } };
    } else {
      const s = next.builds[i.workId];
      const edited: BuildState =
        i.type === "document" || i.type === "review"
          ? { ...s, artefacts: { ...s.artefacts, [i.refId]: { ...s.artefacts[i.refId], askedAt: at } } }
          : i.type === "question"
            ? { ...s, questions: s.questions.map((q) => (q.id === i.refId ? { ...q, askedAt: at } : q)) }
            : { ...s, asked: { ...s.asked, [i.refId]: at }, packSentAt: i.pack ? at : s.packSentAt };
      next = { ...next, builds: { ...next.builds, [i.workId]: edited } };
    }
  }
  const events = [...new Set(items.map((i) => i.workId))].flatMap((workId) =>
    stamp([me("question", `Messaged ${partyLabel(items[0].party)}: ${items.filter((i) => i.workId === workId).map((i) => i.text).join("; ")}`)], workId),
  );
  set({ ...next, events: [...next.events, ...events] });
}

/* --------------------------------------------------------------------------- sources -- */

function updateSource(id: string, edit: (i: Source) => Source, events: NewEvent[] = []) {
  const source = state.sources.find((i) => i.id === id);
  if (!source) return false;
  set({
    ...state,
    sources: state.sources.map((i) => (i.id === id ? edit(i) : i)),
    events: [...state.events, ...stamp(events, source.buildId)],
  });
  return true;
}

const newSource = (input: Pick<Source, "type" | "title" | "with" | "at" | "buildId">): Source => ({
  ...input,
  id: `src-${uid()}`,
  status: "planned",
  guide: [],
  notes: "",
  speakers: {},
  transcript: [],
  summary: [],
  findings: [],
});

export function planInterview(input: { title: string; with: Party; at: string; buildId?: string }): string {
  const build = allBuilds(state).find((b) => b.id === input.buildId);
  const source: Source = { ...newSource({ ...input, type: "interview" }), guide: draftGuide(input.with, build, build && state.builds[build.id]) };
  set({
    ...state,
    sources: [source, ...state.sources],
    events: [...state.events, ...stamp([me("question", `Planned an interview with ${partyLabel(input.with)}: ${input.title}`)], input.buildId)],
  });
  return source.id;
}

export const editSource = (id: string, patch: Partial<Pick<Source, "guide" | "notes" | "title" | "buildId" | "speakers">>) =>
  updateSource(id, (i) => ({ ...i, ...patch }));

/** Links it to a product, and works out again where each open item belongs. */
export function linkSource(id: string, buildId: string) {
  const build = allBuilds(state).find((b) => b.id === buildId);
  if (!build) return false;
  return updateSource(id, (i) => ({
    ...i,
    buildId,
    findings: i.findings.map((f) => recheck({ ...f, target: suggestTarget(f.text, f.kind, i.with, build, state.builds[buildId]) }, build, state.builds[buildId])),
  }));
}

/** The change was raised from it, so there is nothing left to check. */
export const linkSourceToChange = (id: string, changeId: string) =>
  updateSource(id, (i) => ({
    ...i,
    changeId,
    status: "filed",
    filedAt: now(),
    findings: i.findings.map((f) => (f.status === "open" ? { ...f, status: "accepted" } : f)),
  }));

export interface Capture {
  method: CaptureMethod;
  file?: string;
  text?: string;
  notes: string;
  told?: string;
}

/** Brings in something that has already happened: an email, a voice note, a recording or notes. */
export function addSource(input: Pick<Source, "type" | "title" | "with" | "at" | "buildId">, capture: Capture): { id?: string; error?: string } {
  const source = newSource(input);
  set({ ...state, sources: [source, ...state.sources] });
  const error = captureSource(source.id, capture);
  if (error) {
    set({ ...state, sources: state.sources.filter((i) => i.id !== source.id) });
    return { error };
  }
  return { id: source.id };
}

/** Brings the words in and has the Analyst agent read them. Returns an error to show, or null. */
export function captureSource(id: string, input: Capture): string | null {
  const source = state.sources.find((i) => i.id === id);
  if (!source) return "This is no longer here.";
  const { type } = source;
  const audio = input.method === "record" || input.method === "upload";
  if (type === "interview" && input.method !== "notes" && !input.told) return "Say how people were told about the recording.";
  if (audio && input.file && !isRecording(input.file)) return "That isn't a recording. Add it as a document, or paste the words as notes.";
  const { lines, speakers } = audio
    ? sampleTranscript(source.with, type)
    : input.method === "transcript"
      ? parseTranscript(input.text ?? "")
      : input.method === "email"
        ? emailLines(input.text ?? "", partyName(source.with))
        : { lines: [], speakers: {} };
  if (input.method === "transcript" && !lines.length) return "We couldn't find any words in that transcript.";
  if (input.method === "email" && !lines.length) return "We couldn't find any words in that email.";
  if (input.method === "notes" && !input.notes.trim()) return "Write at least one note.";
  const build = allBuilds(state).find((b) => b.id === source.buildId);
  const findings = extractFindings({ lines, notes: input.notes }, source.with, build, build && state.builds[build.id]);
  const what = SOURCE_TYPES[type].label.toLowerCase();
  updateSource(
    id,
    (i) => ({
      ...i,
      method: input.method,
      file: input.file,
      told: input.told,
      notes: input.notes,
      status: "review",
      sample: audio,
      at: new Date(i.at) > new Date() ? now() : i.at,
      transcript: lines,
      speakers,
      findings,
      summary: summarise(findings),
      guide: coverGuide(i.guide, { lines, notes: input.notes }, findings),
    }),
    [
      me("document", type === "notes" ? `Added notes: ${source.title}` : `Added ${what} from ${partyLabel(source.with)}: ${source.title}`),
      {
        kind: "document",
        agent: "analyst",
        text: `Read "${source.title}" and found ${findings.length} ${findings.length === 1 ? "item" : "items"} for you to check`,
        read: [input.file ?? SOURCE_TYPES[type].label],
        changed: ["Items to check"],
      },
    ],
  );
  return null;
}

export function updateFinding(sourceId: string, findingId: string, patch: Partial<SourceFinding>) {
  return updateSource(sourceId, (i) => {
    const build = allBuilds(state).find((b) => b.id === i.buildId);
    const check = (f: SourceFinding) => (patch.text === undefined ? f : recheck(f, build, build && state.builds[build.id]));
    return { ...i, findings: i.findings.map((f) => (f.id === findingId ? check({ ...f, ...patch }) : f)) };
  });
}

export function addFinding(sourceId: string, finding: Omit<SourceFinding, "id">) {
  return updateSource(sourceId, (i) => {
    const build = allBuilds(state).find((b) => b.id === i.buildId);
    return { ...i, findings: [...i.findings, recheck({ ...finding, id: uid() }, build, build && state.builds[build.id])] };
  });
}

/** Keeps everything still open, except what doesn't match a document: that needs a decision of its own. */
export function acceptAllFindings(sourceId: string) {
  return updateSource(sourceId, (i) => {
    const build = allBuilds(state).find((b) => b.id === i.buildId);
    return {
      ...i,
      findings: i.findings.map((f) => (f.status === "open" && !conflictOf(f, build, build && state.builds[build.id]) ? { ...f, status: "accepted" } : f)),
    };
  });
}

/** Turns an item that doesn't match a document into a question for whoever can settle it. */
export function askAboutFinding(sourceId: string, findingId: string) {
  return updateSource(sourceId, (i) => {
    const build = allBuilds(state).find((b) => b.id === i.buildId);
    return {
      ...i,
      findings: i.findings.map((f) => {
        const conflict = f.id === findingId && !f.asked ? conflictOf(f, build, build && state.builds[build.id]) : undefined;
        const line = i.transcript.find((l) => l.id === f.lineId);
        const speaker = line && i.speakers[line.speaker];
        return conflict ? askAbout(f, conflict, speaker && !/^Speaker \d+$/.test(speaker) ? speaker : partyName(i.with)) : f;
      }),
    };
  });
}

/** Puts an item back to be decided again, as it was before it became a question. */
export function reopenFinding(sourceId: string, findingId: string) {
  return updateSource(sourceId, (i) => ({
    ...i,
    findings: i.findings.map((f) => {
      if (f.id !== findingId) return f;
      const { asked, ...rest } = f;
      return { ...rest, ...(asked && { kind: asked.kind, text: asked.text, target: asked.target }), status: "open" };
    }),
  }));
}

/** Puts every item the TPM kept where it belongs on the product. Nothing is copied by hand. */
export function applySource(sourceId: string): boolean {
  const source = state.sources.find((i) => i.id === sourceId);
  if (!source || source.status !== "review") return false;
  const buildId = source.buildId!;
  const build = allBuilds(state).find((b) => b.id === buildId);
  if (!build || fileBlock(source, build, state.builds[buildId])) return false;
  const kept = acceptedFindings(source);
  const partNotes: Record<string, string[]> = {};
  const was = state;

  for (const f of kept) {
    if (f.target.type === "issue") {
      const issueId = f.target.id;
      const issue = build.issues.find((x) => x.id === issueId);
      updateBuild(buildId, (s) => {
        const [next, cleared] = touch(s);
        return [
          { ...next, issues: { ...next.issues, [issueId]: { status: "settled", how: "answered", decision: f.text, at: now() } } },
          [me("decision", `${issue?.title ?? "Gap"}: ${f.text} (from "${source.title}")`), ...cleared],
        ];
      });
    } else if (f.target.type === "concept") {
      setConcept(buildId, f.target.id, /\b(no|not|don['’]t|doesn['’]t)\b/i.test(f.text) ? "not_needed" : "needed");
    } else if (f.target.type === "part") {
      (partNotes[f.target.id] ??= []).push(f.text);
    } else if (f.kind === "action") {
      // Already there when it was used before, undone, and kept because someone had been asked.
      if (!state.actions.some((a) => a.buildId === buildId && a.text === f.text))
        set({ ...state, actions: [...state.actions, { id: uid(), text: f.text, owner: f.target.party, buildId, at: now() }] });
    } else if (!state.builds[buildId].questions.some((q) => q.text === f.text)) {
      addQuestion(buildId, f.target.party, f.text);
    }
  }

  updateBuild(buildId, (s, b) => {
    const targets = Object.keys(partNotes).filter((id) => s.parts[id]);
    const [next, cleared] = targets.length ? touch(s) : [s, [] as NewEvent[]];
    const parts = { ...next.parts };
    for (const id of targets) {
      parts[id] = {
        status: "drafted",
        history: [...parts[id].history, ...partNotes[id].map((text) => ({ version: next.version, at: now(), note: `From "${source.title}": ${text}` }))],
      };
    }
    const doc = source.type === "interview" ? next.artefacts.interview : undefined;
    const uncovered = source.guide.filter((g) => !g.covered);
    const completeness = source.guide.length
      ? Math.max(50, Math.round(((source.guide.length - uncovered.length) / source.guide.length) * 100))
      : 90;
    return [
      {
        ...next,
        parts,
        artefacts: doc
          ? {
              ...next.artefacts,
              interview: {
                ...doc,
                notNeeded: false,
                status: "draft",
                version: doc.version + 1,
                completeness: Math.max(doc.completeness, completeness),
                missing: uncovered.map((g) => `Not covered: ${g.text}`),
                note: `${kept.length} items used from "${source.title}"`,
                file: source.file ?? "Interview notes",
                askedAt: undefined,
                evidence: undefined,
                signedAt: undefined,
              },
            }
          : next.artefacts,
      },
      [
        me("decision", `Used ${kept.length} ${kept.length === 1 ? "item" : "items"} from "${source.title}"`),
        ...(targets.length
          ? [{ kind: "rebuild" as const, agent: "builder" as const, text: `Updated ${targets.map((id) => b.parts.find((p) => p.id === id)!.title).join(" and ")} from "${source.title}"`, read: [source.title], changed: targets.map((id) => b.parts.find((p) => p.id === id)!.title) }]
          : []),
        ...cleared,
      ],
    ];
  });
  const use = whatChanged(was, state, source, buildId);
  return updateSource(sourceId, (i) => ({ ...i, status: "filed", filedAt: now(), use }));
}

function whatChanged(was: StudioState, is: StudioState, source: Source, buildId: string): SourceUse {
  const [a, b] = [was.builds[buildId], is.builds[buildId]];
  const targets = acceptedFindings(source).map((f) => f.target);
  const ids = (type: "issue" | "concept") => targets.flatMap((t) => (t.type === type ? [t.id] : []));
  const added = (before: { id: string }[], after: { id: string }[]) => after.filter((x) => !before.some((y) => y.id === x.id)).map((x) => x.id);
  return {
    issues: Object.fromEntries(ids("issue").map((id) => [id, { before: a.issues[id], after: b.issues[id] }])),
    concepts: Object.fromEntries(ids("concept").map((id) => [id, { before: a.concepts[id], after: b.concepts[id] }])),
    interview: a.artefacts.interview !== b.artefacts.interview ? { before: a.artefacts.interview, after: b.artefacts.interview } : undefined,
    questions: added(a.questions, b.questions),
    actions: added(was.actions, is.actions),
  };
}

/** The same record for a source used before these were kept, worked out from its items. */
function guessUse(source: Source, buildId: string): SourceUse {
  const s = state.builds[buildId];
  const use: SourceUse = { issues: {}, concepts: {}, questions: [], actions: [] };
  for (const f of acceptedFindings(source)) {
    const t = f.target;
    if (t.type === "issue") {
      const issue = s.issues[t.id];
      if (issue?.how === "answered" && issue.decision === f.text) use.issues[t.id] = { after: issue };
    } else if (t.type === "concept") use.concepts[t.id] = { after: s.concepts[t.id] };
    else if (t.type === "person" && f.kind === "action") use.actions.push(...state.actions.filter((a) => a.buildId === buildId && a.text === f.text).map((a) => a.id));
    else if (t.type === "person") use.questions.push(...s.questions.filter((q) => q.text === f.text).map((q) => q.id));
  }
  const interview = s.artefacts.interview;
  if (source.type === "interview" && interview?.note?.endsWith(`from "${source.title}"`))
    use.interview = { before: { completeness: 0, status: "missing", version: 0, missing: [] }, after: interview };
  return use;
}

const sameIssue = (a?: IssueState, b?: IssueState) => a?.status === b?.status && a?.decision === b?.decision && a?.at === b?.at;
/** Approving it doesn't make it a different interview. */
const sameInterview = (a?: ArtefactState, b?: ArtefactState) => a?.version === b?.version && a?.note === b?.note;

/** Only something used on a product that isn't live yet. A live product is altered by raising a change. */
export const canUndoSource = (s: StudioState, source: Source) =>
  source.status === "filed" && !source.changeId && Boolean(source.buildId && s.builds[source.buildId] && !s.builds[source.buildId].liveAt);

/**
 * Takes what a source added back off the product, and returns it to be checked again. Anything decided
 * since is left alone, and so is a question or action that someone has already been asked about.
 */
export function undoSource(sourceId: string): boolean {
  const source = state.sources.find((i) => i.id === sourceId);
  if (!source || !canUndoSource(state, source)) return false;
  const buildId = source.buildId!;
  const use = source.use ?? guessUse(source, buildId);
  const partIds = [...new Set(acceptedFindings(source).flatMap((f) => (f.target.type === "part" ? [f.target.id] : [])))];

  const done = updateBuild(buildId, (s, b) => {
    const issues = { ...s.issues };
    for (const [id, { before, after }] of Object.entries(use.issues)) {
      if (!sameIssue(s.issues[id], after)) continue;
      if (before) issues[id] = before;
      else delete issues[id];
    }
    const concepts = { ...s.concepts };
    for (const [id, { before, after }] of Object.entries(use.concepts)) {
      if (s.concepts[id] !== after) continue;
      if (before) concepts[id] = before;
      else delete concepts[id];
    }
    const interview = use.interview && sameInterview(s.artefacts.interview, use.interview.after) ? use.interview.before : undefined;
    const targets = partIds.filter((id) => s.parts[id]);
    const altered = targets.length || interview || Object.keys(use.issues).length || Object.keys(use.concepts).length;
    const [next, cleared] = altered ? touch(s) : [s, [] as NewEvent[]];
    const parts = { ...next.parts };
    for (const id of targets)
      parts[id] = { status: "drafted", history: [...parts[id].history, { version: next.version, at: now(), note: `Took out what came from "${source.title}"` }] };
    const titles = targets.map((id) => b.parts.find((p) => p.id === id)!.title);
    return [
      {
        ...next,
        issues,
        concepts,
        parts,
        questions: next.questions.filter((q) => !use.questions.includes(q.id) || q.askedAt || q.answeredAt),
        artefacts: interview ? { ...next.artefacts, interview } : next.artefacts,
      },
      [
        me("decision", `Undid using "${source.title}"`),
        ...(titles.length ? [{ kind: "rebuild" as const, agent: "builder" as const, text: `Took what came from "${source.title}" out of ${titles.join(" and ")}`, read: [source.title], changed: titles }] : []),
        ...cleared,
      ],
    ];
  });
  if (!done) return false;

  set({
    ...state,
    actions: state.actions.filter((a) => !use.actions.includes(a.id) || a.askedAt || a.doneAt),
    sources: state.sources.map((o) =>
      o.id === sourceId ? { ...o, status: "review", filedAt: undefined, use: undefined } : o.buildId === buildId && o.use && (o.filedAt ?? "") >= (source.filedAt ?? "") ? { ...o, use: skipOver(o.use, use) } : o,
    ),
  });
  return true;
}

/** A later source must not bring back what this one had set, if it's undone too. */
function skipOver(later: SourceUse, undone: SourceUse): SourceUse {
  const issues = { ...later.issues };
  for (const [id, u] of Object.entries(undone.issues)) if (issues[id] && sameIssue(issues[id].before, u.after)) issues[id] = { ...issues[id], before: u.before };
  const concepts = { ...later.concepts };
  for (const [id, u] of Object.entries(undone.concepts)) if (concepts[id] && concepts[id].before === u.after) concepts[id] = { ...concepts[id], before: u.before };
  const interview =
    later.interview && undone.interview && sameInterview(later.interview.before, undone.interview.after) ? { ...later.interview, before: undone.interview.before } : later.interview;
  return { ...later, issues, concepts, interview };
}

export function completeAction(id: string) {
  const action = state.actions.find((a) => a.id === id);
  if (!action) return;
  set({
    ...state,
    actions: state.actions.map((a) => (a.id === id ? { ...a, doneAt: now() } : a)),
    events: [...state.events, ...stamp([me("decision", `Done: ${action.text}`)], action.buildId)],
  });
}

export function deleteSource(id: string) {
  const source = state.sources.find((i) => i.id === id);
  if (!source || source.status === "filed") return;
  set({
    ...state,
    sources: state.sources.filter((i) => i.id !== id),
    events: [...state.events, ...stamp([me("document", `Deleted "${source.title}"`)], source.buildId)],
  });
}

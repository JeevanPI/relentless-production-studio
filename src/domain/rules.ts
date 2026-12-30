import { IMPACT_AREAS } from "@/data/changes";
import { partyName, partyTitle, sameParty } from "@/data/people";
import type {
  Artefact,
  Build,
  BuildState,
  Change,
  ChangeState,
  ConceptVerdict,
  Issue,
  SignOff,
  TestCheck,
  WorkState,
} from "@/data/types";

/**
 * The rules behind every gate. Screens ask these functions; they never decide for themselves.
 * A `...Block` function returns the reason something can't be done yet, or null when it can.
 */

export const BUILD_STEPS = [
  { key: "start", label: "Collect", who: "You, then agents" },
  { key: "check", label: "Read and check", who: "Agents, then you" },
  { key: "build", label: "Draft and build", who: "Agents, then you" },
  { key: "test", label: "Test", who: "Agents" },
  { key: "approve", label: "Approve", who: "You" },
  { key: "live", label: "Go live and watch", who: "You, then agents" },
] as const;
export type BuildStep = (typeof BUILD_STEPS)[number]["key"];

export const CHANGE_STEPS = [
  { key: "assess", label: "Impact check", who: "Agents" },
  { key: "plan", label: "Plan", who: "You" },
  { key: "build", label: "Draft changes", who: "Agents, then you" },
  { key: "test", label: "Regression test", who: "Agents" },
  { key: "approve", label: "Approve", who: "You" },
  { key: "release", label: "Release and watch", who: "You, then agents" },
] as const;
export type ChangeStep = (typeof CHANGE_STEPS)[number]["key"];

/* ------------------------------------------------------------------------ tests -- */

export type TestStatus = "not_run" | "stale" | "failed" | "passed";

export function lastRun(state: WorkState) {
  return state.runs[state.runs.length - 1];
}

export function testStatus(state: WorkState): TestStatus {
  const run = lastRun(state);
  if (!run) return "not_run";
  if (run.version !== state.version) return "stale";
  return run.failed.length ? "failed" : "passed";
}

/** What a run finds: checks that fail first and haven't been fixed. */
export function failingNow(tests: TestCheck[], fixed: string[]): string[] {
  return tests.filter((t) => t.failsFirst && !fixed.includes(t.id)).map((t) => t.id);
}

export function totalCases(tests: TestCheck[]): number {
  return tests.reduce((sum, t) => sum + t.cases, 0);
}

/* ------------------------------------------------------------------- new products -- */

export function documentsInUse(build: Build, state: BuildState) {
  return build.artefacts.filter((a) => !state.artefacts[a.id]?.notNeeded);
}

export function completeness(build: Build, state: BuildState): number {
  const docs = documentsInUse(build, state);
  const total = docs.reduce((sum, a) => sum + (state.artefacts[a.id]?.completeness ?? 0), 0);
  return docs.length ? Math.round(total / docs.length) : 0;
}

export function missingDocuments(build: Build, state: BuildState) {
  return documentsInUse(build, state).filter((a) => state.artefacts[a.id].status === "missing");
}

/** An interview is evidence, not a document someone issues. The TPM checks what was found in it instead. */
export const needsApproval = (doc: Artefact) => doc.id !== "interview";

/**
 * The documents one approval of the product covers: the ones that person is responsible for. Nobody is
 * asked twice, and each document still ends up with a named person against an exact version.
 */
export function documentsCovered(build: Build, state: BuildState, signOffId: string): Artefact[] {
  const item = build.signOffs.find((s) => s.id === signOffId);
  if (!item) return [];
  return documentsInUse(build, state).filter((a) => {
    if (!needsApproval(a) || state.artefacts[a.id].status === "missing") return false;
    const owner = build.signOffs.find((s) => sameParty(s.party, a.signsOff)) ?? build.signOffs[0];
    return owner.id === item.id;
  });
}

/** Issues appear once the document they come from has been read. */
export function visibleIssues(build: Build, state: BuildState): Issue[] {
  return build.issues.filter((i) => !i.foundIn || state.artefacts[i.foundIn]?.status !== "missing");
}

export function openIssues(build: Build, state: BuildState): Issue[] {
  return visibleIssues(build, state).filter((i) => state.issues[i.id]?.status !== "settled");
}

export function verdict(build: Build, state: BuildState, id: string): ConceptVerdict {
  return state.concepts[id] ?? build.concepts.find((c) => c.id === id)?.verdict ?? "to_confirm";
}

export function unsettledConcepts(build: Build, state: BuildState) {
  return build.concepts.filter((c) => verdict(build, state, c.id) === "to_confirm");
}

export function draftedParts(build: Build, state: BuildState) {
  return build.parts.filter((p) => state.parts[p.id]?.status !== "approved");
}

export function unmappedFields(build: Build, state: BuildState) {
  return build.mapping.filter((m) => !state.mapping[m.id]);
}

/** The document a part is mainly built from, if it hasn't been added yet. Until then there is no draft. */
export function partAwaits(build: Build, state: BuildState, partId: string) {
  const main = build.parts.find((p) => p.id === partId)?.builtFrom[0];
  return missingDocuments(build, state).find((d) => d.id === main);
}

export function partApprovalBlock(build: Build, state: BuildState, partId: string): string | null {
  const awaits = partAwaits(build, state, partId);
  if (awaits) return `Add the ${awaits.name.charAt(0).toLowerCase()}${awaits.name.slice(1)} first`;
  if (partId === "aggregator") {
    const left = unmappedFields(build, state).length;
    if (left) return `Match the last ${left === 1 ? "field" : `${left} fields`} first`;
  }
  // Nothing is approved while what it's drafted from is still incomplete or undecided.
  const open = informationBlock(build, state);
  return open && `${open}. Finish that first`;
}

export function buildStepsDone(build: Build, state: BuildState): Set<BuildStep> {
  const done = new Set<BuildStep>();
  const started = missingDocuments(build, state).length === 0;
  if (started) done.add("start");
  if (started && !openIssues(build, state).length && !unsettledConcepts(build, state).length)
    done.add("check");
  if (!draftedParts(build, state).length) done.add("build");
  if (testStatus(state) === "passed") done.add("test");
  if (build.signOffs.every((s) => state.signedOff[s.id])) done.add("approve");
  if (state.liveAt) done.add("live");
  return done;
}

export function currentBuildStep(build: Build, state: BuildState): BuildStep {
  const done = buildStepsDone(build, state);
  return BUILD_STEPS.find((s) => !done.has(s.key))?.key ?? "live";
}

function earlierSignOff(signOffs: SignOff[], signedOff: Record<string, string>, id: string) {
  const index = signOffs.findIndex((s) => s.id === id);
  // Two insurers can approve in either order; everyone else is strictly one after the other.
  return signOffs
    .slice(0, index)
    .find((s) => !signedOff[s.id] && s.party.role !== signOffs[index].party.role);
}

const TESTS_FIRST: Record<Exclude<TestStatus, "passed">, string> = {
  not_run: "The tests haven't been run yet",
  stale: "This version hasn't been tested yet",
  failed: "Some tests are failing",
};

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** What Collect and Read and check still need. */
function informationBlock(build: Build, state: BuildState): string | null {
  const missing = missingDocuments(build, state);
  if (missing.length === 1 && missing[0].id === "interview") return "The interview is still to do, or to skip";
  if (missing.length) return `${plural(missing.length, "document")} still missing`;
  const issues = openIssues(build, state).length;
  if (issues) return `${plural(issues, "gap or clash", "gaps or clashes")} still open`;
  const concepts = unsettledConcepts(build, state).length;
  return concepts ? `${plural(concepts, "concept")} still to confirm` : null;
}

/** The agents only test what the TPM has approved. */
export function testBlock(build: Build, state: BuildState): string | null {
  const open = informationBlock(build, state);
  if (open) return open;
  const parts = draftedParts(build, state).length;
  return parts ? `${plural(parts, "part")} not approved yet` : null;
}

export function buildReadiness(build: Build, state: BuildState): string | null {
  const notYet = testBlock(build, state);
  if (notYet) return notYet;
  const tests = testStatus(state);
  return tests === "passed" ? null : TESTS_FIRST[tests];
}

export function packBlock(build: Build, state: BuildState): string | null {
  const notReady = buildReadiness(build, state);
  if (notReady) return notReady;
  const before = build.signOffs.find((s) => s.party.role !== "insurer" && !state.signedOff[s.id]);
  return before ? `${partyTitle(before.party)} approves first` : null;
}

export function buildSignOffBlock(build: Build, state: BuildState, id: string): string | null {
  const notReady = buildReadiness(build, state);
  if (notReady) return notReady;
  const earlier = earlierSignOff(build.signOffs, state.signedOff, id);
  if (earlier) return `${partyTitle(earlier.party)} approves first`;
  const item = build.signOffs.find((s) => s.id === id);
  if (item?.party.role === "insurer" && !state.packSentAt) return "Email the approval pack first";
  return null;
}

export function goLiveBlock(build: Build, state: BuildState): string | null {
  const notReady = buildReadiness(build, state);
  if (notReady) return notReady;
  const left = build.signOffs.filter((s) => !state.signedOff[s.id]).length;
  if (left) return `${plural(left, "approval")} still needed`;
  return state.releaseDate ? null : "Set a release date first";
}

/* ------------------------------------------------------------------------ changes -- */

export function impactCounts(change: Change) {
  let agent = 0;
  let people = 0;
  for (const areas of Object.values(change.impact)) {
    for (const cell of Object.values(areas)) {
      if (cell === "agent") agent += 1;
      else people += 1;
    }
  }
  const areas = IMPACT_AREAS.filter((area) =>
    Object.values(change.impact).some((row) => row[area.id]),
  );
  return { products: Object.keys(change.impact).length, agent, people, areas };
}

export function openFindings(change: Change, state: ChangeState) {
  return change.findings.filter((f) => !state.findings[f.id]);
}

export function openTasks(change: Change, state: ChangeState) {
  return change.tasks.filter((t) => !state.tasks[t.id]);
}

export function changeStepsDone(change: Change, state: ChangeState): Set<ChangeStep> {
  const done = new Set<ChangeStep>(["assess"]);
  if (!openFindings(change, state).length) done.add("plan");
  if (state.editsApproved) done.add("build");
  if (testStatus(state) === "passed") done.add("test");
  if (change.signOffs.every((s) => state.signedOff[s.id])) done.add("approve");
  if (state.releasedAt) done.add("release");
  return done;
}

export function currentChangeStep(change: Change, state: ChangeState): ChangeStep {
  const done = changeStepsDone(change, state);
  return CHANGE_STEPS.find((s) => !done.has(s.key))?.key ?? "release";
}

export function editsBlock(change: Change, state: ChangeState): string | null {
  const open = openFindings(change, state).length;
  return open ? `Decide ${plural(open, "point")} in the plan first` : null;
}

export function changeSignOffBlock(change: Change, state: ChangeState, id: string): string | null {
  const plan = editsBlock(change, state);
  if (plan) return plan;
  if (!state.editsApproved) return "Approve the drafted changes first";
  const tests = testStatus(state);
  if (tests !== "passed") return TESTS_FIRST[tests];
  const earlier = earlierSignOff(change.signOffs, state.signedOff, id);
  return earlier ? `${partyTitle(earlier.party)} approves first` : null;
}

export interface ReleaseCheck {
  id: string;
  label: string;
  done: boolean;
  detail?: string;
}

/** Everything that holds a change back. It is released to every product in one go, or not at all. */
export function releaseChecks(
  change: Change,
  state: ChangeState,
  releasedChanges: Set<string>,
  refOf: (id: string) => string,
): ReleaseCheck[] {
  const waitsFor = change.findings.filter(
    (f) => f.after && state.findings[f.id]?.decision === "accepted",
  );
  return [
    {
      id: "tests",
      label: "All tests passed on this version",
      done: testStatus(state) === "passed",
    },
    ...change.signOffs.map((s) => ({
      id: `sign-${s.id}`,
      label: s.party.role === "tpm" ? "Your approval" : `${partyTitle(s.party)}'s approval`,
      done: Boolean(state.signedOff[s.id]),
    })),
    ...change.tasks.map((t) => ({
      id: `task-${t.id}`,
      label: t.text,
      detail: `${partyName(t.owner)}, ${partyTitle(t.owner)}`,
      done: Boolean(state.tasks[t.id]),
    })),
    ...waitsFor.map((f) => ({
      id: `after-${f.after}`,
      label: `${refOf(f.after!)} is released first`,
      done: releasedChanges.has(f.after!),
    })),
    { id: "date", label: "Release date", done: Boolean(state.releaseDate) },
  ];
}

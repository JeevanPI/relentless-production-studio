import { partyName } from "@/data/people";
import type { AgentId, Build, BuildState, Change, ChangeState, SignOff, StudioState } from "@/data/types";
import { ago } from "@/lib/dates";
import {
  BUILD_STEPS,
  CHANGE_STEPS,
  buildStepsDone,
  changeStepsDone,
  documentApprovalsDue,
  documentsInUse,
  draftedParts,
  lastRun,
  missingDocuments,
  openFindings,
  openIssues,
  openTasks,
  testStatus,
  unmappedFields,
  unsettledConcepts,
  unsignedDocuments,
  visibleIssues,
  type BuildStep,
  type ChangeStep,
} from "@/domain/rules";
import {
  buildActions,
  buildPath,
  changeActions,
  changePath,
  checksFor,
  waitingOn,
  type InboxItem,
  type FollowUp,
} from "@/domain/studio";

/**
 * What a workspace tells the TPM: which agents work on each step, what needs them, what finishes the
 * step they're on, and where to go next. Worked out from the same actions as the to-do list, so the two always agree.
 */

/** `you` and `waiting` win over `done`: a finished step can still have a loose end. */
export type StepStatus = "you" | "waiting" | "done" | "later";

export interface GuideStep {
  key: string;
  label: string;
  status: StepStatus;
  to: string;
}

export interface StepTask {
  label: string;
  done: boolean;
  note?: string;
}

export interface Guide {
  steps: GuideStep[];
  index: number;
  /** One plain sentence on what this step is for. */
  about: string;
  /** Who does the work on this step. */
  agents: AgentId[];
  tasks: StepTask[];
  status: StepStatus;
  headline: string;
  detail?: string;
  /** Somewhere more useful to be. Never points at the step already open. */
  go?: { label: string; to: string };
  previous?: GuideStep;
  next?: GuideStep;
  finished: boolean;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** The step at the end of `/builds/:id/:step`. */
const stepOf = (to: string) => to.split("/")[3];

const BUILD_ABOUT: Record<BuildStep, string> = {
  start: "Add everything you've been given. The agents read it and find what's missing or doesn't match. You only collect here: decisions and approvals come in later steps.",
  check: "The agents compare everything you add. Resolve anything that's missing or doesn't match.",
  build: "The agents draft the product from what you gathered. Read each part, then approve it or send it back.",
  test: "The agents check every price, rule, form and document. It can't be approved until everything passes.",
  approve: "First the source documents, then the product: you, the lead underwriter and the insurer. Get their approval by email or phone, and record it here.",
  live: "Choose the date and release it. The agents keep watching it afterwards.",
};

const CHANGE_ABOUT: Record<ChangeStep, string> = {
  assess: "The agents worked out which live products this touches, and what you need to arrange with people.",
  plan: "Resolve anything that conflicts with other work, and ask people to do what the agents can't.",
  build: "The agents draft the change on a development copy, so nothing live is touched. Compare before and after, then approve.",
  test: "Affected products are tested again, to prove nothing else has changed by accident.",
  approve: "You approve first. Then get the other approvals by email or phone, and record them here.",
  release: "It goes to every affected product together, or not at all.",
};

export const BUILD_AGENTS: Record<BuildStep, AgentId[]> = {
  start: ["planner", "analyst"],
  check: ["analyst"],
  build: ["journey", "builder"],
  test: ["test"],
  approve: ["planner", "writer"],
  live: ["writer", "watch"],
};

const CHANGE_AGENTS: Record<ChangeStep, AgentId[]> = {
  assess: ["analyst"],
  plan: ["planner", "analyst"],
  build: ["journey", "builder"],
  test: ["test"],
  approve: ["planner"],
  release: ["writer", "watch"],
};

function signTasks(signOffs: SignOff[], state: BuildState | ChangeState): StepTask[] {
  return signOffs.map((s) => ({
    label: s.party.role === "tpm" ? "Approve it yourself" : `Record ${partyName(s.party)}'s approval`,
    done: Boolean(state.signedOff[s.id]),
    note: !state.signedOff[s.id] && state.asked[s.id] ? `Asked ${ago(state.asked[s.id]).toLowerCase()}` : undefined,
  }));
}

function testTasks(state: BuildState | ChangeState): StepTask[] {
  const status = testStatus(state);
  const failed = status === "failed" ? lastRun(state)!.failed.length : 0;
  return [
    { label: `Test version ${state.version}`, done: status === "passed" || status === "failed" },
    { label: "Fix anything that fails", done: status === "passed", note: failed ? `${failed} failing` : undefined },
  ];
}

function buildTasks(build: Build, state: BuildState, step: BuildStep): StepTask[] {
  const left = (n: number) => (n ? `${n} left` : undefined);
  switch (step) {
    case "start": {
      const missing = missingDocuments(build, state);
      const interview = missing.some((d) => d.id === "interview");
      const documents = missing.length - (interview ? 1 : 0);
      return [
        { label: "Add the documents", done: !documents, note: left(documents) },
        { label: "Add the interview, or carry on without it", done: !interview },
      ];
    }
    case "check": {
      const issues = openIssues(build, state).length;
      const concepts = unsettledConcepts(build, state).length;
      // Nothing to compare isn't the same as nothing wrong.
      const read = visibleIssues(build, state).length > 0 || !missingDocuments(build, state).length;
      return [
        { label: "Resolve every gap and clash", done: read && !issues, note: left(issues) },
        { label: "Confirm the insurance concepts", done: !concepts, note: left(concepts) },
      ];
    }
    case "build": {
      const parts = draftedParts(build, state).length;
      const fields = unmappedFields(build, state).length;
      return [
        ...(build.mapping.length ? [{ label: "Match the aggregator's fields", done: !fields, note: left(fields) }] : []),
        { label: "Approve each part", done: !parts, note: parts ? `${parts} of ${build.parts.length} left` : undefined },
      ];
    }
    case "test":
      return testTasks(state);
    case "approve": {
      const unsigned = unsignedDocuments(build, state).length;
      const tasks = signTasks(build.signOffs, state);
      const insurer = build.signOffs.findIndex((s) => s.party.role === "insurer");
      if (insurer >= 0) tasks.splice(insurer, 0, { label: "Email the approval pack", done: Boolean(state.packSentAt) });
      return [{ label: "Get the source documents approved", done: !unsigned, note: unsigned ? `${unsigned} of ${documentsInUse(build, state).length} left` : undefined }, ...tasks];
    }
    case "live":
      return [
        { label: "Set a release date", done: Boolean(state.releaseDate || state.liveAt) },
        { label: "Release it", done: Boolean(state.liveAt) },
      ];
  }
}

function changeTasks(s: StudioState, change: Change, state: ChangeState, step: ChangeStep): StepTask[] {
  switch (step) {
    case "assess":
      return [{ label: "Impact worked out by the agents", done: true }];
    case "plan": {
      const points = openFindings(change, state).length;
      const tasks = openTasks(change, state).length;
      return [
        { label: "Resolve every point", done: !points, note: points ? `${points} left` : undefined },
        ...(change.tasks.length ? [{ label: "People have done their tasks", done: !tasks, note: tasks ? `${tasks} left` : undefined }] : []),
      ];
    }
    case "build":
      return [{ label: `Approve ${plural(change.edits.length, "drafted change")}`, done: state.editsApproved }];
    case "test":
      return testTasks(state);
    case "approve":
      return signTasks(change.signOffs, state);
    case "release": {
      const left = checksFor(s, change).filter((c) => !c.done && c.id !== "date").length;
      return [
        { label: "Clear everything holding it back", done: !left, note: left ? `${left} left` : undefined },
        { label: "Set a release date", done: Boolean(state.releaseDate || state.releasedAt) },
        { label: "Release it", done: Boolean(state.releasedAt) },
      ];
    }
  }
}

function statuses(
  steps: readonly { key: string; label: string }[],
  done: Set<string>,
  actions: InboxItem[],
  waiting: FollowUp[],
  path: (step: string) => string,
): GuideStep[] {
  return steps.map(({ key, label }) => ({
    key,
    label,
    to: path(key),
    status: actions.some((a) => stepOf(a.to) === key)
      ? "you"
      : waiting.some((w) => stepOf(w.to) === key)
        ? "waiting"
        : done.has(key)
          ? "done"
          : "later",
  }));
}

function describe(
  steps: GuideStep[],
  viewing: string,
  actions: InboxItem[],
  waiting: FollowUp[],
  about: string,
  agents: AgentId[],
  tasks: StepTask[],
  finished: string | undefined,
): Guide {
  const index = Math.max(0, steps.findIndex((s) => s.key === viewing));
  const status = steps[index].status;
  const base = { steps, index, about, agents, tasks, status, previous: steps[index - 1], next: steps[index + 1], finished: Boolean(finished) };
  if (finished) return { ...base, status: "done", headline: finished };

  const elsewhere = actions.find((a) => stepOf(a.to) !== viewing);
  const go = elsewhere && { label: elsewhere.title, to: elsewhere.to };
  const here = actions.find((a) => stepOf(a.to) === viewing);
  if (here) return { ...base, headline: here.title, detail: here.why };

  const others = waiting.filter((w) => stepOf(w.to) === viewing);
  if (others.length) {
    const [first] = others;
    return {
      ...base,
      go,
      headline: `Waiting to hear from ${partyName(first.party)}`,
      detail: `${first.text}${others.length > 1 ? `, and ${plural(others.length - 1, "other thing")}` : ""}. Asked ${ago(first.askedAt!).toLowerCase()}. Record it here when they reply.`,
    };
  }
  if (status === "done") {
    const next = steps.slice(index + 1).find((s) => s.status !== "done");
    return { ...base, go: go ?? (next && { label: `Continue to ${next.label}`, to: next.to }), headline: "This step is done" };
  }
  const waitingAt = steps.find((s) => s.status === "waiting");
  return {
    ...base,
    go: go ?? (waitingAt && { label: `Go to ${waitingAt.label}`, to: waitingAt.to }),
    headline: "Nothing to do here yet",
    detail: "You can look ahead. This step opens up once the earlier ones are finished.",
  };
}

const waitingFor = (s: StudioState, id: string) => waitingOn(s).filter((w) => w.workId === id);

/** Document approvals only count as the thing being waited for once the Approve step is reached. */
function buildWaiting(s: StudioState, build: Build): FollowUp[] {
  const due = documentApprovalsDue(build, s.builds[build.id]);
  return waitingFor(s, build.id).filter((w) => w.type !== "review" || due);
}

export function buildSteps(s: StudioState, build: Build): GuideStep[] {
  const state = s.builds[build.id];
  const done = buildStepsDone(build, state);
  return statuses(BUILD_STEPS, done, buildActions(build, state), buildWaiting(s, build), (step) => buildPath(build.id, step));
}

export function changeSteps(s: StudioState, change: Change): GuideStep[] {
  const state = s.changes[change.id];
  return statuses(CHANGE_STEPS, changeStepsDone(change, state), changeActions(s, change), waitingFor(s, change.id), (step) => changePath(change.id, step));
}

export function buildGuide(s: StudioState, build: Build, viewing: BuildStep): Guide {
  const state = s.builds[build.id];
  const guide = describe(
    buildSteps(s, build),
    viewing,
    buildActions(build, state),
    buildWaiting(s, build),
    BUILD_ABOUT[viewing],
    BUILD_AGENTS[viewing],
    buildTasks(build, state, viewing),
    state.liveAt ? "Live, and being watched" : undefined,
  );
  // Looking ahead while still collecting: say what the agents have found so far.
  if (viewing === "check" && guide.status === "later" && visibleIssues(build, state).length) {
    const open = openIssues(build, state).length;
    return {
      ...guide,
      headline: open ? `${plural(open, "gap or clash", "gaps and clashes")} found so far` : "Nothing more to resolve for now",
      detail: open
        ? "You can start on these now, or finish collecting first. The agents check again as you add more."
        : "The agents check again when the last items are added, then this step is done.",
    };
  }
  return guide;
}

export function changeGuide(s: StudioState, change: Change, viewing: ChangeStep): Guide {
  const state = s.changes[change.id];
  return describe(
    changeSteps(s, change),
    viewing,
    changeActions(s, change),
    waitingFor(s, change.id),
    CHANGE_ABOUT[viewing],
    CHANGE_AGENTS[viewing],
    changeTasks(s, change, state, viewing),
    state.releasedAt ? "Released, and being watched" : undefined,
  );
}

/** The step to open first: one with something to do, else one awaiting a reply, else the first unfinished one. */
export function landingStep(steps: GuideStep[], actions: InboxItem[]): string {
  const mine = actions[0] && stepOf(actions[0].to);
  return (
    mine ??
    steps.find((s) => s.status === "waiting")?.key ??
    steps.find((s) => s.status !== "done")?.key ??
    steps[steps.length - 1].key
  );
}

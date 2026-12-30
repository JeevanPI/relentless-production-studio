import { CLASSES } from "@/data/buildTemplate";
import { BUILDS } from "@/data/builds";
import { CHANGES } from "@/data/changes";
import { partyName, sameParty } from "@/data/people";
import { LIVE_PRODUCTS, SUGGESTIONS } from "@/data/products";
import type {
  AgentId,
  Build,
  BuildState,
  Change,
  ChangeState,
  InsuranceClass,
  LiveProduct,
  Party,
  StudioState,
} from "@/data/types";
import type { StatusTone } from "@/components/StatusPill";
import { addDays, daysSince, daysUntil, shortDate } from "@/lib/dates";
import {
  BUILD_STEPS,
  CHANGE_STEPS,
  buildReadiness,
  changeSignOffBlock,
  currentBuildStep,
  currentChangeStep,
  documentsCovered,
  draftedParts,
  lastRun,
  missingDocuments,
  needsApproval,
  openFindings,
  openIssues,
  openTasks,
  packBlock,
  releaseChecks,
  testStatus,
  unsettledConcepts,
  visibleIssues,
  type BuildStep,
  type ChangeStep,
} from "@/domain/rules";

/** Everything worked out from the whole studio: lists, the inbox, what to follow up. */

export const allBuilds = (s: StudioState): Build[] => [...BUILDS, ...s.customBuilds];
export const allChanges = (s: StudioState): Change[] => [...CHANGES, ...s.customChanges];

export const buildPath = (id: string, step?: string) => `/builds/${id}${step ? `/${step}` : ""}`;
export const changePath = (id: string, step?: string) => `/changes/${id}${step ? `/${step}` : ""}`;
export const productPath = (id: string) => `/products/${id}`;

export function releasedSet(s: StudioState): Set<string> {
  return new Set(
    Object.entries(s.changes)
      .filter(([, state]) => state.releasedAt)
      .map(([id]) => id),
  );
}

export function checksFor(s: StudioState, change: Change) {
  const all = allChanges(s);
  return releaseChecks(
    change,
    s.changes[change.id],
    releasedSet(s),
    (id) => all.find((c) => c.id === id)?.ref ?? id,
  );
}

/** Live products as they stand: released changes add a version, launched builds join the list. */
export function liveProducts(s: StudioState): LiveProduct[] {
  const released = allChanges(s).filter((c) => s.changes[c.id]?.releasedAt);
  const seeded = LIVE_PRODUCTS.map((product) => {
    const mine = released.filter((c) => c.impact[product.id]);
    const swap = mine.find((c) => c.id === "ch-103" && product.id !== "mlp-charities");
    return {
      ...product,
      version: product.version + mine.length,
      questions: product.questions + mine.filter((c) => c.kind === "question").length,
      ratingVersion: swap ? "MLP workbook v5" : product.ratingVersion,
      hiddenFields: mine.some((c) => c.id === "ch-103")
        ? [...product.hiddenFields, "claims_loading"]
        : product.hiddenFields,
    };
  });
  const launched = allBuilds(s)
    .filter((b) => s.builds[b.id]?.liveAt)
    .map((b): LiveProduct => {
      const state = s.builds[b.id];
      const auto = b.trading === "automatic";
      return {
        id: b.id,
        name: b.name,
        short: b.name.split("·").pop()!.trim(),
        line: b.line,
        customClass: b.customClass,
        trading: b.trading,
        carrier: b.carrier,
        wording: "Insurer's wording",
        liveSince: state.liveAt!,
        version: state.version,
        questions: auto ? 10 : 35,
        declineRules: 9,
        referralRules: auto ? 0 : b.parts.find((p) => p.id === "rules")!.rows.filter((r) => r[2] === "Refer").length,
        ratingVersion: "Workbook v1",
        documents: b.parts.find((p) => p.id === "documents")?.rows.map((r) => r[0]) ?? [],
        hiddenFields: b.parts.find((p) => p.id === "mi")?.rows.map((r) => r[0]) ?? [],
        pdfForm: false,
        checks: b.tests.reduce((sum, t) => sum + t.cases, 0),
        usage: { quotes: 0, bound: 0, referred: 0 },
        fromBuild: b.id,
      };
    });
  return [...seeded, ...launched];
}

/** The class as people know it: the TPM's own name for it, if they added one. */
export const classOf = (p: { line: InsuranceClass | ""; customClass?: string }) => p.customClass?.trim() || p.line;

/** Classes the TPM has added, on any product so far. */
export const addedClasses = (s: StudioState) =>
  [...new Set(allBuilds(s).flatMap((b) => (b.customClass ? [b.customClass] : [])))].sort((a, b) => a.localeCompare(b));

/** A typed class that's already there is that class, however it was typed. */
export function matchClass(typed: string, added: string[]): { line: InsuranceClass; customClass?: string } {
  const name = typed.trim().replace(/\s+/g, " ");
  const same = (c: string) => c.toLowerCase() === name.toLowerCase();
  const listed = CLASSES.find((c) => c !== "Other" && same(c));
  return listed ? { line: listed, customClass: undefined } : { line: "Other", customClass: added.find(same) ?? name };
}

export function openChangesFor(s: StudioState, productId: string): Change[] {
  return allChanges(s).filter((c) => c.impact[productId] && !s.changes[c.id].releasedAt);
}

/* ---------------------------------------------------------------------- status pills -- */

export interface Pill {
  label: string;
  tone: StatusTone;
}

/** Before the TPM has approved it's theirs to do; after that it's about getting the others. */
const approvalPill = (state: BuildState | ChangeState): Pill =>
  Object.values(state.signedOff).some(Boolean)
    ? { label: "Getting approvals", tone: "waiting" }
    : { label: "Ready for your approval", tone: "approved" };

/** The step to show in lists: where the next thing to do is, so the step and the task always match. */
export function shownBuildStep(build: Build, state: BuildState): BuildStep {
  const next = buildActions(build, state)[0];
  return (next?.to.split("/")[3] as BuildStep | undefined) ?? currentBuildStep(build, state);
}

export function buildPill(build: Build, state: BuildState): Pill {
  if (state.liveAt) return { label: "Live", tone: "success" };
  const step = shownBuildStep(build, state);
  if (step === "test" && testStatus(state) === "failed") return { label: "Tests failing", tone: "danger" };
  if (step === "approve") return approvalPill(state);
  if (step === "live") return { label: "Ready to release", tone: "approved" };
  return { label: BUILD_STEPS.find((x) => x.key === step)!.label, tone: step === "start" ? "neutral" : "review" };
}

export function changePill(s: StudioState, change: Change): Pill {
  const state = s.changes[change.id];
  if (state.releasedAt) return { label: "Released", tone: "success" };
  const step = currentChangeStep(change, state);
  if (step === "test" && testStatus(state) === "failed") return { label: "Tests failing", tone: "danger" };
  if (step === "approve") return approvalPill(state);
  if (step === "release") {
    const held = checksFor(s, change).some((c) => !c.done && c.id !== "date");
    return held ? { label: "Held", tone: "waiting" } : { label: "Ready to release", tone: "approved" };
  }
  return { label: CHANGE_STEPS.find((x) => x.key === step)!.label, tone: "review" };
}

/** Day of the two-week target. */
export function buildDay(build: Build, state: BuildState): number {
  if (state.liveAt) {
    return Math.max(1, Math.round((+new Date(state.liveAt) - +new Date(build.startedAt)) / 86_400_000));
  }
  return daysSince(build.startedAt) + 1;
}

export function targetDate(build: Build): string {
  return addDays(build.startedAt, build.targetDays);
}

export function expectedLive(build: Build, state: BuildState): string {
  return state.liveAt ?? state.releaseDate ?? targetDate(build);
}

/* ------------------------------------------------------------------------- follow-ups -- */

/**
 * Something the TPM has to get from a person outside Product Studio: a document, an answer, an
 * approval or a task. The TPM asks in their own way, then records what came back here.
 */
export interface FollowUp {
  id: string;
  type: "document" | "review" | "question" | "signoff" | "task" | "action";
  party: Party;
  /** What is needed, as a short label. */
  text: string;
  /** The same thing as a request, for the drafted message. */
  ask: string;
  workName: string;
  workId: string;
  /** The document, question, sign-off, task or action it is about. */
  refId: string;
  work: "build" | "change";
  /** When the TPM last asked. Not set means nobody has been asked yet. */
  askedAt?: string;
  due?: string;
  /** Can be recorded early, but nothing waits for it, so it isn't listed as something to chase. */
  optional?: boolean;
  /** The insurer's approval pack goes with it. */
  pack?: boolean;
  to: string;
}

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** Names each document and version in the request, so one reply approves them all. */
function coveredText(build: Build, state: BuildState, signOffId: string): string {
  const docs = documentsCovered(build, state, signOffId).filter((a) => state.artefacts[a.id].status === "draft");
  if (!docs.length) return "";
  const lines = docs.map((a) => {
    const d = state.artefacts[a.id];
    const files = [d.file, ...(d.extra ?? [])].filter(Boolean).join(", ");
    return `- ${a.name}, version ${d.version}${files ? ` (${files})` : ""}`;
  });
  return `\nIt was built from these. Please confirm they are the right versions:\n${lines.join("\n")}`;
}

export function followUps(s: StudioState): FollowUp[] {
  const list: FollowUp[] = [];
  for (const build of allBuilds(s)) {
    const state = s.builds[build.id];
    if (!state || state.liveAt) continue;
    const base = { workName: build.name, workId: build.id, work: "build" as const };
    const ready = !buildReadiness(build, state);
    for (const doc of build.artefacts) {
      const d = state.artefacts[doc.id];
      const name = lower(doc.name);
      // The interview is arranged from Sources, not asked for in a message.
      if (d.notNeeded || (doc.id === "interview" && d.status === "missing")) continue;
      if (d.status === "missing" && doc.from.role !== "tpm")
        list.push({ ...base, id: `${build.id}-d-${doc.id}`, type: "document", party: doc.from, refId: doc.id, text: doc.name, ask: `Please send me the ${name}.`, askedAt: d.askedAt, to: buildPath(build.id, "start") });
      // Approving the finished product covers its documents, so this is only for one that is approved early.
      if (d.status === "draft" && doc.signsOff.role !== "tpm" && needsApproval(doc) && !ready)
        list.push({
          ...base, id: `${build.id}-r-${doc.id}`, type: "review", party: doc.signsOff, refId: doc.id, text: `Approval of the ${name}`,
          ask: `Please confirm you approve version ${d.version} of the ${name}${d.file ? ` (${d.file})` : ""}.`,
          askedAt: d.askedAt, optional: !d.askedAt, to: buildPath(build.id, "start"),
        });
    }
    for (const q of state.questions) {
      if (!q.answeredAt) list.push({ ...base, id: q.id, type: "question", party: q.to, refId: q.id, text: q.text, ask: q.text, askedAt: q.askedAt, to: buildPath(build.id, "check") });
    }
    // Only whoever is next in the order, and only once there is something to approve.
    const next = build.signOffs.find((x) => !state.signedOff[x.id]);
    if (next && next.party.role !== "tpm" && ready)
      list.push({ ...base, id: `${build.id}-s-${next.id}`, type: "signoff", party: next.party, refId: next.id, text: `Approval of the product: ${lower(next.what)}`, ask: `Please approve version ${state.version}: ${lower(next.what)}.${coveredText(build, state, next.id)}`, askedAt: state.asked[next.id], pack: next.party.role === "insurer", to: buildPath(build.id, "approve") });
  }
  for (const action of s.actions) {
    if (action.doneAt || action.owner.role === "tpm") continue;
    list.push({ id: action.id, type: "action", party: action.owner, refId: action.id, text: action.text, ask: `You kindly agreed to this: "${action.text}" Has it been done?`, askedAt: action.askedAt, workId: action.buildId, workName: allBuilds(s).find((b) => b.id === action.buildId)?.name ?? "", work: "build", to: buildPath(action.buildId, "check") });
  }
  for (const change of allChanges(s)) {
    const state = s.changes[change.id];
    if (!state || state.releasedAt) continue;
    const base = { workName: `${change.ref} · ${change.title}`, workId: change.id, work: "change" as const };
    for (const sign of change.signOffs) {
      if (sign.party.role !== "tpm" && !state.signedOff[sign.id] && !changeSignOffBlock(change, state, sign.id))
        list.push({ ...base, id: `${change.id}-s-${sign.id}`, type: "signoff", party: sign.party, refId: sign.id, text: `Approval: ${lower(sign.what)}`, ask: `Please approve this change: ${lower(sign.what)}.`, askedAt: state.asked[sign.id], to: changePath(change.id, "approve") });
    }
    for (const task of openTasks(change, state)) {
      const due = addDays(change.raisedAt, task.dueInDays);
      list.push({ ...base, id: `${change.id}-t-${task.id}`, type: "task", party: task.owner, refId: task.id, text: task.text, ask: `${task.text}, by ${shortDate(due)}.`, askedAt: state.asked[`task:${task.id}`], due, to: changePath(change.id, "plan") });
    }
  }
  return list;
}

/** What the TPM needs from people: everything but the approvals that can simply wait for the finished product. */
export const toChase = (s: StudioState) => followUps(s).filter((f) => !f.optional);

/** Asked, and no reply recorded yet. Longest wait first. */
export function waitingOn(s: StudioState): FollowUp[] {
  return followUps(s)
    .filter((f) => f.askedAt)
    .sort((a, b) => a.askedAt!.localeCompare(b.askedAt!));
}

/** Three days without a reply, or past its date, is worth chasing. */
export const isLate = (f: FollowUp) =>
  Boolean(f.due && daysUntil(f.due) < 0) || Boolean(f.askedAt && !f.due && daysSince(f.askedAt) >= 3);

export interface PersonFollowUps {
  party: Party;
  items: FollowUp[];
}

/** One entry per person, so the TPM can send one message for everything they need from them. */
export function followUpsByPerson(s: StudioState): PersonFollowUps[] {
  const people: PersonFollowUps[] = [];
  for (const item of toChase(s)) {
    const known = people.find((p) => sameParty(p.party, item.party));
    if (known) known.items.push(item);
    else people.push({ party: item.party, items: [item] });
  }
  const late = (p: PersonFollowUps) => p.items.filter(isLate).length;
  const fresh = (p: PersonFollowUps) => p.items.filter((i) => !i.askedAt).length;
  return people.sort((a, b) => late(b) - late(a) || fresh(b) - fresh(a));
}

/* -------------------------------------------------------------------------- the inbox -- */

export type InboxKind = "decision" | "approval" | "test" | "document" | "release" | "suggestion" | "chase";

export interface InboxItem {
  id: string;
  kind: InboxKind;
  /** The agent that did the work behind it. */
  agent: AgentId;
  /** 0 is most urgent. */
  priority: number;
  title: string;
  why: string;
  action: string;
  workId: string;
  workName: string;
  to: string;
}

const n = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/**
 * What the TPM can do on a build right now. It only ever moves forwards: collect, then resolve, then
 * approve the drafts. Later steps wait until everything has been added or asked for.
 */
export function buildActions(build: Build, state: BuildState): InboxItem[] {
  if (state.liveAt) return [];
  const items: InboxItem[] = [];
  const add = (key: string, step: BuildStep, item: Omit<InboxItem, "id" | "workId" | "workName" | "to">) =>
    items.push({ ...item, id: `${build.id}-${key}`, workId: build.id, workName: build.name, to: buildPath(build.id, step) });

  const status = testStatus(state);
  if (status === "failed") {
    const count = lastRun(state)!.failed.length;
    add("failing", "test", { kind: "test", agent: "test", priority: 1, title: `Fix ${n(count, "failing test")}`, why: "It can't be approved until every test passes.", action: "Review failures" });
  }
  const missing = missingDocuments(build, state).filter((d) => !state.artefacts[d.id].askedAt);
  if (missing.length === 1 && missing[0].id === "interview")
    add("missing", "start", { kind: "document", agent: "analyst", priority: 3, title: "Interview the lead underwriter", why: "The last thing to collect. You can also carry on without it.", action: "Prepare" });
  else if (missing.length)
    add("missing", "start", { kind: "document", agent: "planner", priority: 3, title: `Collect ${n(missing.length, "document")}`, why: missing.map((d) => d.name).slice(0, 2).join(", ") + (missing.length > 2 ? ` and ${missing.length - 2} more` : ""), action: "Collect" });
  const collecting = missing.length > 0;
  const issues = openIssues(build, state).filter((i) => state.issues[i.id]?.status !== "asked");
  if (issues.length && !collecting)
    add("issues", "check", { kind: "decision", agent: "analyst", priority: 2, title: `Resolve ${n(issues.length, "gap or clash", "gaps and clashes")}`, why: issues[0].title, action: "Resolve" });
  const concepts = unsettledConcepts(build, state);
  // Once the agents have read something, there is enough to answer these.
  if (concepts.length && !collecting && (visibleIssues(build, state).length || !missingDocuments(build, state).length))
    add("concepts", "check", { kind: "decision", agent: "analyst", priority: 3, title: `Confirm ${n(concepts.length, "insurance concept")}`, why: concepts.map((c) => c.name).join(", "), action: "Confirm" });
  const drafts = draftedParts(build, state);
  if (drafts.length && !missingDocuments(build, state).length && !openIssues(build, state).length && !concepts.length)
    add("parts", "build", { kind: "approval", agent: "builder", priority: 2, title: `Approve ${n(drafts.length, "drafted part")} of the product`, why: drafts.map((p) => p.title).slice(0, 3).join(", "), action: "Review drafts" });
  if (!drafts.length && (status === "not_run" || status === "stale"))
    add("run", "test", { kind: "test", agent: "test", priority: 2, title: status === "stale" ? "Re-test the new version" : "Run the tests", why: `Version ${state.version} hasn't been tested.`, action: "Run tests" });
  if (!buildReadiness(build, state)) {
    const next = build.signOffs.find((x) => !state.signedOff[x.id]);
    if (next?.party.role === "tpm")
      add("sign", "approve", { kind: "approval", agent: "planner", priority: 1, title: "Approve the product", why: "Every test passes. You approve first, then the lead underwriter.", action: "Review" });
    else if (next && next.party.role === "insurer" && !state.packSentAt && !packBlock(build, state))
      add("pack", "approve", { kind: "approval", agent: "planner", priority: 1, title: `Send ${build.carrier} the approval pack`, why: "It's ready to download, with a message to go with it.", action: "Get the pack" });
    else if (next && !state.asked[next.id])
      add("ask", "approve", { kind: "approval", agent: "planner", priority: 1, title: `Get ${partyName(next.party)}'s approval`, why: "They are next in the order. The message is drafted for you.", action: "Get approval" });
    else if (!next)
      add("release", "live", { kind: "release", agent: "planner", priority: 1, title: state.releaseDate ? "Release the product" : "Set the release date", why: "Tested, and every approval is in.", action: "Plan release" });
  }
  return items.sort((a, b) => a.priority - b.priority);
}

export function changeActions(s: StudioState, change: Change): InboxItem[] {
  const state: ChangeState = s.changes[change.id];
  if (state.releasedAt) return [];
  const items: InboxItem[] = [];
  const add = (key: string, step: ChangeStep, item: Omit<InboxItem, "id" | "workId" | "workName" | "to">) =>
    items.push({ ...item, id: `${change.id}-${key}`, workId: change.id, workName: `${change.ref} · ${change.title}`, to: changePath(change.id, step) });
  // A break on live products comes before anything else.
  const urgent = change.kind === "platform" ? 0 : undefined;
  const findings = openFindings(change, state);
  if (findings.length) {
    add("plan", "plan", { kind: "decision", agent: "analyst", priority: urgent ?? 2, title: `Resolve ${n(findings.length, "point")} so drafting can start`, why: urgent === 0 ? "Live products are affected until this is released." : findings[0].text, action: "Resolve" });
    return items;
  }
  if (!state.editsApproved) {
    add("edits", "build", { kind: "approval", agent: "builder", priority: urgent ?? 2, title: `Approve ${n(change.edits.length, "drafted change")}`, why: `Across ${n(Object.keys(change.impact).length, "product")}.`, action: "Review changes" });
    return items;
  }
  const status = testStatus(state);
  if (status === "failed")
    add("failing", "test", { kind: "test", agent: "test", priority: urgent ?? 1, title: `Fix ${n(lastRun(state)!.failed.length, "failing test")}`, why: "It can't be approved until every test passes.", action: "Review failures" });
  else if (status !== "passed")
    add("run", "test", { kind: "test", agent: "test", priority: urgent ?? 2, title: "Run the regression tests", why: `Version ${state.version} hasn't been tested.`, action: "Run tests" });
  else {
    const next = change.signOffs.find((x) => !state.signedOff[x.id] && !state.asked[x.id] && !changeSignOffBlock(change, state, x.id));
    if (next)
      add("sign", "approve", { kind: "approval", agent: "planner", priority: urgent ?? 1, title: next.party.role === "tpm" ? "Approve the change" : `Get ${partyName(next.party)}'s approval`, why: "Every test passes.", action: next.party.role === "tpm" ? "Review" : "Get approval" });
    const left = checksFor(s, change).filter((c) => !c.done);
    if (!left.length || (left.length === 1 && left[0].id === "date"))
      add("release", "release", { kind: "release", agent: "planner", priority: urgent ?? 1, title: left.length ? "Set the release date" : "Release the change", why: "Nothing is holding it back.", action: "Plan release" });
  }
  const unasked = openTasks(change, state).filter((t) => !state.asked[`task:${t.id}`]);
  if (unasked.length)
    add("tasks", "plan", { kind: "chase", agent: "planner", priority: 3, title: `Ask people to do ${n(unasked.length, "task")}`, why: unasked[0].text, action: "See tasks" });
  return items;
}

export function inbox(s: StudioState): InboxItem[] {
  const items = [
    ...allBuilds(s).flatMap((b) => (s.builds[b.id] ? buildActions(b, s.builds[b.id]) : [])),
    ...allChanges(s).flatMap((c) => (s.changes[c.id] ? changeActions(s, c) : [])),
  ];
  for (const i of s.sources) {
    const workName = allBuilds(s).find((b) => b.id === i.buildId)?.name ?? "Not linked to a product yet";
    const base = { workId: i.buildId ?? i.id, workName, to: `/sources/${i.id}` };
    if (i.status === "review")
      items.push({ ...base, id: `${i.id}-review`, kind: "decision", agent: "analyst", priority: 2, title: `Check what was found in "${i.title}"`, why: i.with.role === "tpm" ? "Your own notes" : `From ${partyName(i.with)}`, action: "Check" });
    if (i.status === "planned" && daysUntil(i.at) <= 1)
      items.push({ ...base, id: `${i.id}-plan`, kind: "document", agent: "analyst", priority: 3, title: `Interview ${partyName(i.with)} ${daysUntil(i.at) === 1 ? "tomorrow" : daysUntil(i.at) === 0 ? "today" : "(add the recording)"}`, why: `${n(i.guide.length, "question")} ready to ask`, action: "Open interview" });
  }
  for (const a of s.actions) {
    if (!a.doneAt && a.owner.role === "tpm")
      items.push({ id: a.id, kind: "decision", agent: "analyst", priority: 3, title: a.text, why: "You agreed to do this.", action: "Open", workId: a.buildId, workName: allBuilds(s).find((b) => b.id === a.buildId)?.name ?? "", to: "/sources" });
  }
  for (const p of followUpsByPerson(s)) {
    const late = p.items.filter(isLate);
    if (late.length)
      items.push({ id: `chase-${p.party.role}-${p.party.carrier ?? ""}`, kind: "chase", agent: "planner", priority: 2, title: `Chase ${partyName(p.party)}`, why: late[0].text, action: "Send a reminder", workId: late[0].workId, workName: `${n(late.length, "reply", "replies")} overdue`, to: "/inbox?tab=follow-ups" });
  }
  if (s.draft && (s.draft.name.trim() || s.draft.brief.trim()))
    items.push({ id: "draft", kind: "document", agent: "planner", priority: 3, title: `Finish creating ${s.draft.name.trim() || "your new product"}`, why: "Saved where you left it.", action: "Carry on", workId: "draft", workName: "New product, not created yet", to: "/create" });
  const open = SUGGESTIONS.filter((x) => !s.suggestions[x.id]);
  if (open.length)
    items.push({ id: "suggestions", kind: "suggestion", agent: "watch", priority: 5, title: `Look at ${n(open.length, "suggestion")} from the Watch agent`, why: open[0].title, action: "Look", workId: "watch", workName: "Live products", to: "/watch?tab=suggestions" });
  const lessons = s.lessons.filter((l) => l.status === "proposed");
  if (lessons.length)
    items.push({ id: "lessons", kind: "suggestion", agent: lessons[0].agent, priority: 5, title: `Choose whether the agents learn ${n(lessons.length, "lesson")}`, why: lessons[0].text, action: "Check", workId: "lessons", workName: "Knowledge base", to: "/knowledge?tab=lessons" });
  return items.sort((a, b) => a.priority - b.priority);
}

/** One line on where a piece of work stands: the next step, or whose reply it needs. */
export function nextStep(
  s: StudioState,
  work: { build: Build } | { change: Change },
): { mine?: InboxItem; waiting: FollowUp[] } {
  const id = "build" in work ? work.build.id : work.change.id;
  const mine =
    "build" in work ? buildActions(work.build, s.builds[id])[0] : changeActions(s, work.change)[0];
  return { mine, waiting: waitingOn(s).filter((w) => w.workId === id) };
}

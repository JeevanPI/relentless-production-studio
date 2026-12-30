import { useState } from "react";
import { Bot, Check, CircleCheck, Download, History, Mail, UserRound } from "lucide-react";
import { Link, Navigate, useParams } from "react-router-dom";
import { Button } from "@/components/Button";
import { Avatar } from "@/components/Content";
import { EmptyState } from "@/components/EmptyState";
import { EventRow } from "@/components/EventRow";
import { Modal } from "@/components/Modal";
import { DecisionList, Finished } from "@/components/DecisionList";
import { GuideCard, StepFooter } from "@/components/GuideCard";
import { Inspector } from "@/components/Overlay";
import { AgentTag, Facts, GatedButton, Page, Section, SimpleTable, Working } from "@/components/Parts";
import { ReleaseCard } from "@/components/Release";
import { StatusPill } from "@/components/StatusPill";
import { TestResults } from "@/components/TestResults";
import { TextArea } from "@/components/TextArea";
import { useToast } from "@/components/toastContext";
import { IMPACT_AREAS } from "@/data/changes";
import { TPM_NAME, partyLabel, partyName, partyTitle } from "@/data/people";
import type { Change, ChangeState, Edit, Finding } from "@/data/types";
import {
  CHANGE_STEPS,
  changeSignOffBlock,
  editsBlock,
  impactCounts,
  openFindings,
  type ChangeStep,
} from "@/domain/rules";
import { changeGuide, changeSteps, landingStep } from "@/domain/guide";
import { allChanges, changeActions, changePath, changePill, checksFor, liveProducts, productPath } from "@/domain/studio";
import { addDays, ago, daysUntil, longDate, shortDate } from "@/lib/dates";
import { csv, download } from "@/lib/download";
import { plural } from "@/lib/format";
import { useWorking } from "@/lib/useWorking";
import {
  approveEdits,
  completeTask,
  decideFinding,
  fixChangeTest,
  releaseChange,
  runChangeTests,
  sendBackEdit,
  setChangeDate,
  signChange,
  undoFinding,
  useStudio,
} from "@/store/studio";
import { NotFoundPage } from "@/features/NotFoundPage";
import { SignOffList } from "@/features/follow-ups/SignOffList";
import { useFollowUp } from "@/features/follow-ups/useFollowUp";

interface StepProps {
  change: Change;
  state: ChangeState;
}

const VIEWS: Record<ChangeStep, (props: StepProps) => JSX.Element> = {
  assess: ImpactStep,
  plan: PlanStep,
  build: EditsStep,
  test: TestsStep,
  approve: ApproveStep,
  release: ReleaseStep,
};

export function ChangeWorkspacePage() {
  const { id = "", step } = useParams();
  const studio = useStudio();
  const [history, setHistory] = useState(false);
  const change = allChanges(studio).find((c) => c.id === id);
  const state = studio.changes[id];
  if (!change || !state) return <NotFoundPage what="change" />;
  const viewing = CHANGE_STEPS.find((s) => s.key === step)?.key;
  // The step goes in the address, so the page never moves on by itself while someone is working.
  if (!viewing) return <Navigate replace to={changePath(id, landingStep(changeSteps(studio, change), changeActions(studio, change)))} />;
  const guide = changeGuide(studio, change, viewing);
  const View = VIEWS[viewing];
  const pill = changePill(studio, change);

  return (
    <Page
      back={{ to: "/changes", label: "Changes" }}
      title={
        <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {change.ref} · {change.title} {["danger", "success", "waiting"].includes(pill.tone) ? <StatusPill status={pill.label} tone={pill.tone} label={pill.label} /> : null}
        </span>
      }
      intro={
        <span className="flex flex-col gap-1">
          {change.summary ? <span>{change.summary}</span> : null}
          <span>{change.source}, {[TPM_NAME, "Watch agent"].includes(change.raisedBy) ? "raised by" : "asked for by"} {change.raisedBy} on {longDate(change.raisedAt)}</span>
        </span>
      }
      actions={
        <Button variant="secondary" leadingIcon={<History aria-hidden />} onClick={() => setHistory(true)}>History</Button>
      }
    >
      <GuideCard guide={guide} />
      <View change={change} state={state} key={`${id}-${viewing}`} />
      <StepFooter guide={guide} />
      <Inspector open={history} onOpenChange={setHistory} title="History">
        <ul className="-mx-5 -my-4">
          {studio.events.filter((e) => e.workId === id).reverse().map((e) => <EventRow key={e.id} event={e} />)}
        </ul>
      </Inspector>
    </Page>
  );
}

function ImpactStep({ change }: StepProps) {
  const products = liveProducts(useStudio());
  const counts = impactCounts(change);
  const affected = products.filter((p) => change.impact[p.id]);
  const exportCsv = () =>
    download(
      `${change.ref}-impact.csv`,
      csv([
        ["Product", ...IMPACT_AREAS.map((a) => a.label)],
        ...affected.map((p) => [p.name, ...IMPACT_AREAS.map((a) => {
          const cell = change.impact[p.id][a.id];
          return cell ? (cell === "agent" ? "Agents" : "Person") : "";
        })]),
      ]),
      "text/csv",
    );
  return (
    <Section
      title={`Affects ${counts.products} of ${products.length} live products`}
      hint={`${plural(counts.agent, "change")} the agents can make, ${counts.people} to arrange with people.`}
      flush
      action={<Button size="sm" variant="secondary" leadingIcon={<Download aria-hidden />} onClick={exportCsv}>Download</Button>}
    >
      <SimpleTable
        label="Impact by product"
        minWidth={280 + counts.areas.length * 96}
        head={["Product", ...counts.areas.map((a) => a.label)]}
        rows={affected.map((p) => [
          <Link key="p" to={productPath(p.id)} className="font-medium text-accent-text hover:underline">{p.short}</Link>,
          ...counts.areas.map((a) => {
            const cell = change.impact[p.id][a.id];
            if (!cell) return <span key={a.id} className="text-label-tertiary" aria-label="Not affected">–</span>;
            const Icon = cell === "agent" ? Bot : UserRound;
            return (
              <span key={a.id} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-footnote font-medium ${cell === "agent" ? "bg-tint-indigo text-indigo-text" : "bg-tint-orange text-orange-text"}`}>
                <Icon className="size-3.5" aria-hidden /> {cell === "agent" ? "Agents" : "Person"}
              </span>
            );
          }),
        ])}
      />
      {affected.length < products.length ? (
        <p className="border-t border-separator px-4 py-3 text-callout text-label-secondary md:px-5">
          Not affected: {products.filter((p) => !change.impact[p.id]).map((p) => p.short).join(", ")}.
        </p>
      ) : null}
    </Section>
  );
}

function PlanStep({ change, state }: StepProps) {
  const showToast = useToast();
  const { all, ask, dialogs } = useFollowUp();
  const [own, setOwn] = useState<Finding | null>(null);
  const [note, setNote] = useState("");
  const locked = Boolean(state.releasedAt);
  const undecided = openFindings(change, state);
  const open = undecided.length;
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <Section title="Points to resolve" hint={open ? "Accept the suggestion, or decide something else." : change.findings.length ? "All decided" : undefined} flush>
        {change.findings.length ? (
          <>
            <DecisionList
              items={undecided.map((f) => ({
                id: f.id,
                title: f.text,
                tag: <StatusPill status={f.kind} tone={f.kind === "reuse" ? "info" : "warning"} label={f.kind === "reuse" ? "Could reuse" : "Conflict"} />,
                body: (
                  <>
                    <p className="text-body text-label"><span className="font-semibold">Suggested: </span>{f.suggestion}</p>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" onClick={() => { decideFinding(change.id, f.id, "accepted", f.suggestion); showToast("Suggestion accepted"); }}>Accept suggestion</Button>
                      <Button size="sm" variant="secondary" onClick={() => { setNote(""); setOwn(f); }}>Decide something else</Button>
                    </div>
                  </>
                ),
              }))}
            />
            {undecided.length < change.findings.length ? (
              <Finished label={`${change.findings.length - undecided.length} decided`}>
                <ul>
                  {change.findings.filter((f) => state.findings[f.id]).map((f) => (
                    <li key={f.id} className="flex flex-wrap items-start gap-x-4 gap-y-2 border-b border-separator px-4 py-3 last:border-0 md:px-5">
                      <Check className="mt-0.5 size-4 shrink-0 text-green-text" aria-hidden />
                      <span className="flex min-w-0 flex-1 basis-60 flex-col">
                        <span className="text-body font-medium text-label">{f.text}</span>
                        <span className="text-callout text-label-secondary">{state.findings[f.id].note}</span>
                      </span>
                      {locked ? null : <Button size="sm" variant="plain" onClick={() => undoFinding(change.id, f.id)}>Reopen</Button>}
                    </li>
                  ))}
                </ul>
              </Finished>
            ) : null}
          </>
        ) : (
          <p className="px-4 py-4 text-body text-label-secondary md:px-5">No conflicts with other work, and nothing to reuse.</p>
        )}
      </Section>

      <Section title="To arrange with people" hint="The agents can't do these. The release is held until you've marked them done." flush>
        {change.tasks.length ? (
          <ul>
            {change.tasks.map((t) => {
              const done = state.tasks[t.id];
              const followUp = all.find((f) => f.type === "task" && f.workId === change.id && f.refId === t.id);
              const due = addDays(change.raisedAt, t.dueInDays);
              const late = !done && daysUntil(due) < 0;
              return (
                <li key={t.id} className="flex flex-wrap items-start gap-3 border-b border-separator px-4 py-3 last:border-0 md:px-5">
                  <Avatar name={partyName(t.owner)} />
                  <div className="flex min-w-0 flex-1 basis-48 flex-col">
                    <span className="text-body text-label">{t.text}</span>
                    <span className="text-footnote text-label-secondary">{partyLabel(t.owner)}</span>
                    <span className={`text-footnote ${done ? "text-green-text" : late ? "font-semibold text-red-text" : "text-label-secondary"}`}>
                      {done ? `Done ${shortDate(done)}` : `${followUp?.askedAt ? `Asked ${ago(followUp.askedAt).toLowerCase()}` : "Not asked yet"} · ${late ? "was due" : "due"} ${shortDate(due)}`}
                    </span>
                  </div>
                  {locked || !followUp ? null : (
                    <Button size="sm" variant="ghost" leadingIcon={<Mail aria-hidden />} onClick={() => ask([followUp])}>{followUp.askedAt ? "Remind" : "Ask"}</Button>
                  )}
                  {locked ? null : (
                    <Button size="sm" variant={done ? "ghost" : "secondary"} onClick={() => completeTask(change.id, t.id, !done)}>
                      {done ? "Reopen" : "Mark done"}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="px-4 py-4 text-body text-label-secondary md:px-5">Nothing to arrange. The agents can do all of it.</p>
        )}
      </Section>

      {dialogs}
      <Modal
        open={own !== null}
        onClose={() => setOwn(null)}
        title="Record your own decision"
        description={own?.text}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOwn(null)}>Cancel</Button>
            <Button disabled={!note.trim()} onClick={() => { decideFinding(change.id, own!.id, "own", note.trim()); setOwn(null); showToast("Decision recorded"); }}>Record decision</Button>
          </>
        }
      >
        <TextArea label="Decision" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
      </Modal>
    </div>
  );
}

function EditsStep({ change, state }: StepProps) {
  const showToast = useToast();
  const products = liveProducts(useStudio());
  const { working, run } = useWorking();
  const [back, setBack] = useState<Edit | null>(null);
  const [note, setNote] = useState("");
  const open = openFindings(change, state).length;
  if (open && !state.editsApproved)
    return (
      <Section title="Drafted changes">
        <EmptyState
          title="Not drafted yet"
          description={`The agents draft ${plural(change.edits.length, "change")} once you've resolved ${plural(open, "point")} in the plan.`}
          action={
            <Button asChild variant="secondary">
              <Link to={changePath(change.id, "plan")}>Go to Plan</Link>
            </Button>
          }
        />
      </Section>
    );
  return (
    <Section
      title={state.editsApproved ? "Drafted changes, approved" : "Drafted changes to review"}
      hint="Drafted on the development platform. Nothing live has changed."
      flush
    >
      <ul>
        {change.edits.map((e) => (
          <li key={e.id} className="flex flex-col gap-2 border-b border-separator px-4 py-4 last:border-0 md:px-5">
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
              <div>
                <h3 className="text-headline text-label">{products.find((p) => p.id === e.productId)?.short}: {e.part}</h3>
                <p className="text-callout text-label-secondary">{e.text}</p>
              </div>
              <AgentTag id={e.agent} />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <p className="rounded-control bg-tint-red px-3 py-2 text-callout text-label"><span className="text-footnote font-medium text-red-text">Before</span><br />{e.before}</p>
              <p className="rounded-control bg-tint-green px-3 py-2 text-callout text-label"><span className="text-footnote font-medium text-green-text">After</span><br />{e.after}</p>
            </div>
            {state.releasedAt ? null : working === e.id ? (
              <Working>Redrafting it</Working>
            ) : (
              <Button size="sm" variant="ghost" className="self-start" onClick={() => { setNote(""); setBack(e); }}>Send back with a note</Button>
            )}
          </li>
        ))}
      </ul>
      {state.editsApproved ? null : (
        <div className="border-t border-separator px-4 py-4 md:px-5">
          <GatedButton reason={editsBlock(change, state)} onClick={() => { approveEdits(change.id); showToast("Changes approved"); }}>
            Approve {change.edits.length === 1 ? "this change" : `all ${change.edits.length} changes`}
          </GatedButton>
        </div>
      )}
      <Modal
        open={back !== null}
        onClose={() => setBack(null)}
        title={`Send back: ${back?.part ?? ""}`}
        description="It's redrafted as a new version, so tests and approvals start again."
        footer={
          <>
            <Button variant="secondary" onClick={() => setBack(null)}>Cancel</Button>
            <Button disabled={!note.trim()} onClick={() => { const e = back!; setBack(null); run(e.id, () => { sendBackEdit(change.id, e.id, note.trim()); showToast("Redrafted as a new version"); }); }}>Send back</Button>
          </>
        }
      >
        <TextArea label="What should change?" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
      </Modal>
    </Section>
  );
}

function TestsStep({ change, state }: StepProps) {
  const showToast = useToast();
  const { working, run } = useWorking(1700);
  return (
    <div className="flex flex-col gap-4">
      {change.tests.some((t) => t.phase) ? (
        <p className="rounded-control bg-bg-elevated-2 px-4 py-3 text-callout text-label-secondary">
          Run in this order: old prices are proved unchanged, the workbook is swapped in, then new prices are checked
          against it. If the first check fails, the swap doesn't happen.
        </p>
      ) : null}
      <TestResults
        name={`${change.ref} ${change.title}`}
        tests={change.tests}
        state={state}
        working={working}
        locked={Boolean(state.releasedAt)}
        runBlock={state.editsApproved ? null : "Approve the drafted changes first"}
        onRun={() => run("run", () => { runChangeTests(change.id); showToast("Tests finished"); })}
        onFix={(id) => run(id, () => { fixChangeTest(change.id, id); runChangeTests(change.id); showToast("Fixed and tested again as a new version"); })}
      />
    </div>
  );
}

function ApproveStep({ change, state }: StepProps) {
  const counts = impactCounts(change);
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <Section title="Approvals" hint={`For version ${state.version}. Any change afterwards clears them all.`} flush>
        <SignOffList
          workId={change.id}
          items={change.signOffs}
          state={state}
          blockFor={(id) => changeSignOffBlock(change, state, id)}
          onApprove={(id) => signChange(change.id, id)}
        />
      </Section>
      <Section title="What's being approved">
        <Facts
          className="lg:grid-cols-2"
          items={[
            ["Products", counts.products],
            ["Drafted changes", change.edits.length],
            ["Checks run", change.tests.reduce((n, t) => n + t.cases, 0).toLocaleString("en-GB")],
            ["Version", state.version],
          ]}
        />
      </Section>
    </div>
  );
}

function ReleaseStep({ change, state }: StepProps) {
  const studio = useStudio();
  const showToast = useToast();
  const products = liveProducts(studio).filter((p) => change.impact[p.id]);
  const training = change.tasks.filter((t) => t.kind === "training");
  if (state.releasedAt)
    return (
      <Section title={`Live on ${plural(products.length, "product")}`} hint="Released together. Watched for 14 days." flush>
        <ul>
          {products.map((p) => (
            <li key={p.id} className="border-b border-separator last:border-0">
              <Link to={productPath(p.id)} className="flex items-center gap-3 px-4 py-3 text-body hover:bg-fill md:px-5">
                <CircleCheck className="size-4 text-green-text" aria-hidden />
                <span className="flex-1 text-label">{p.name}</span>
                <span className="text-callout text-label-secondary">Now version {p.version}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Section>
    );
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <ReleaseCard
        title="Release"
        checks={checksFor(studio, change)}
        date={state.releaseDate}
        onDate={(iso) => setChangeDate(change.id, iso)}
        onRelease={() => { if (releaseChange(change.id)) showToast(`${change.ref} released`); }}
        confirm={`It goes to ${plural(products.length, "product")} together, so they stay consistent.`}
      />
      <Section title="Goes out together">
        <ul className="flex flex-col gap-2 text-body text-label">
          {products.map((p) => <li key={p.id}>{p.name}</li>)}
        </ul>
        {training.length ? (
          <p className="mt-4 border-t border-separator pt-4 text-callout text-label-secondary">
            People need to be ready too: {training.map((t) => `${t.text} (${partyTitle(t.owner)})`).join("; ")}.
          </p>
        ) : null}
      </Section>
    </div>
  );
}

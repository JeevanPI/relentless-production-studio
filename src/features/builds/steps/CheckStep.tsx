import { useState } from "react";
import { CircleCheck, Mail, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/Button";
import { SegmentedControl } from "@/components/Choice";
import { DecisionList, Finished } from "@/components/DecisionList";
import { EmptyState } from "@/components/EmptyState";
import { Modal } from "@/components/Modal";
import { Section, SimpleTable } from "@/components/Parts";
import { StatusPill } from "@/components/StatusPill";
import { TextArea } from "@/components/TextArea";
import { VariantEditor } from "@/components/VariantEditor";
import { useToast } from "@/components/toastContext";
import { Select } from "@/components/Select";
import { P, partyLabel, partyName } from "@/data/people";
import { ROUTES } from "@/data/products";
import type { Build, Issue, Variant } from "@/data/types";
import { missingDocuments, openIssues, unsettledConcepts, verdict, visibleIssues } from "@/domain/rules";
import { usedFrom } from "@/domain/sources";
import { ago } from "@/lib/dates";
import { plural } from "@/lib/format";
import {
  addQuestion,
  reopenIssue,
  saveVariants,
  setConcept,
  settleIssue,
  useStudio,
} from "@/store/studio";
import type { StepProps } from "@/features/builds/BuildWorkspacePage";
import { CameFrom } from "@/features/sources/CameFrom";
import { useFollowUp } from "@/features/follow-ups/useFollowUp";

type Dialog = { type: "own" | "ask"; issue: Issue } | { type: "new" } | null;

const HOW = { accepted: "Suggestion accepted", own: "Your decision", answered: "Answered" };

export function CheckStep({ build, state }: StepProps) {
  const showToast = useToast();
  const { sources } = useStudio();
  const { all, ask, record, dialogs } = useFollowUp();
  const followUp = (questionId: string) => all.find((f) => f.type === "question" && f.refId === questionId);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [text, setText] = useState("");
  const [to, setTo] = useState("underwriter");
  const [variants, setVariants] = useState<Variant[] | null>(null);
  const live = Boolean(state.liveAt);
  const issues = visibleIssues(build, state);
  const undecided = openIssues(build, state);
  const open = undecided.length;
  const asking = unsettledConcepts(build, state);
  const toConfirm = asking.length;
  const missing = missingDocuments(build, state);

  const start = (next: Dialog, value = "") => {
    setText(value);
    setDialog(next);
  };
  const close = () => setDialog(null);
  const people = { underwriter: P.underwriter, insurer: P.insurer(build.carrier), actuary: P.actuary };

  const save = () => {
    const value = text.trim();
    if (!dialog || !value) return;
    if (dialog.type === "own") {
      settleIssue(build.id, dialog.issue.id, "own", value);
      showToast("Decision recorded");
    } else if (dialog.type === "ask") {
      addQuestion(build.id, dialog.issue.ask, value, dialog.issue.id);
      showToast(`Added to your follow-ups with ${partyName(dialog.issue.ask)}`);
    } else {
      const party = people[to as keyof typeof people];
      addQuestion(build.id, party, value);
      showToast(`Added to your follow-ups with ${partyName(party)}`);
    }
    close();
  };

  const copy = !dialog
    ? { title: "", hint: "", label: "", action: "" }
    : dialog.type === "own"
      ? { title: "Record your own decision", hint: dialog.issue.title, label: "Decision", action: "Record decision" }
      : dialog.type === "ask"
        ? { title: `Find out from ${partyLabel(dialog.issue.ask)}`, hint: "It joins your follow-ups, ready to go in one message with anything else you need from them.", label: "Question", action: "Add question" }
        : { title: "Add a question", hint: "It joins your follow-ups, so it isn't forgotten.", label: "Question", action: "Add question" };

  const conceptRow = (c: Build["concepts"][number]) => (
    <li key={c.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-separator px-4 py-3 last:border-0 md:px-5">
      <div className="flex min-w-0 flex-1 basis-72 flex-col">
        <h3 className="text-body font-medium text-label">{c.name}</h3>
        <p className="text-callout text-label-secondary">{c.explain}</p>
        <p className="text-footnote text-label-secondary">Why we ask: {c.evidence}</p>
      </div>
      <SegmentedControl
        label={`Is ${c.name} needed?`}
        value={verdict(build, state, c.id)}
        onValueChange={(next) => { setConcept(build.id, c.id, next); if (asking.includes(c)) showToast(`${c.name}: ${next === "needed" ? "needed" : "not needed"}`); }}
        options={[
          { value: "needed", label: "Needed", disabled: live },
          { value: "not_needed", label: "Not needed", disabled: live },
        ]}
      />
    </li>
  );

  return (
    <div className="flex flex-col gap-6">
      <Section
        title="Gaps and clashes"
        hint={
          issues.length
            ? open
              ? `${plural(open, "point")} to resolve. Accept the suggestion, decide yourself, or find out from someone.`
              : "Every point is decided."
            : "The Analyst agent looks for these as you add information."
        }
        flush
      >
        {issues.length ? (
          <>
            <DecisionList
              items={undecided.map((issue) => {
                const question = state.questions.find((q) => q.issueId === issue.id && !q.answeredAt);
                return {
                  id: issue.id,
                  title: issue.title,
                  parked: Boolean(question),
                  tag: (
                    <StatusPill
                      status={issue.kind}
                      tone={question ? "waiting" : "warning"}
                      label={question ? `${question.askedAt ? "Asked" : "To ask"} ${partyName(question.to)}` : issue.kind === "clash" ? "Clash" : "Gap"}
                    />
                  ),
                  body: (
                    <>
                      <p className="text-callout text-label-secondary">{issue.detail}</p>
                      <div className="grid gap-3 md:grid-cols-2">
                        {issue.sides.map((side) => (
                          <blockquote key={side.source} className="rounded-control border border-separator p-3">
                            <p className="text-footnote font-medium text-label-secondary">{side.source}</p>
                            <p className="text-body text-label">{side.says}</p>
                          </blockquote>
                        ))}
                      </div>
                      <p className="text-body text-label">
                        <span className="font-semibold">Suggested: </span>
                        {issue.suggestion}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" onClick={() => { settleIssue(build.id, issue.id, "accepted", issue.suggestion); showToast("Suggestion accepted"); }}>
                          Accept suggestion
                        </Button>
                        {question ? (
                          <Button size="sm" variant="secondary" onClick={() => { const f = followUp(question.id); if (f) record(f); }}>
                            Record {partyName(question.to)}'s answer
                          </Button>
                        ) : (
                          <Button size="sm" variant="secondary" onClick={() => start({ type: "ask", issue }, `${issue.title}. ${issue.suggestion} Is that right?`)}>
                            Find out from {partyName(issue.ask)}
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" onClick={() => start({ type: "own", issue })}>
                          Decide something else
                        </Button>
                      </div>
                    </>
                  ),
                };
              })}
            />
            {open < issues.length ? (
              <Finished label={`${issues.length - open} decided`}>
                <ul>
                  {issues.filter((i) => !undecided.includes(i)).map((issue) => {
                    const s = state.issues[issue.id];
                    return (
                      <li key={issue.id} className="flex flex-wrap items-start gap-x-4 gap-y-2 border-b border-separator px-4 py-3 last:border-0 md:px-5">
                        <CircleCheck className="mt-0.5 size-5 shrink-0 text-green-text" aria-hidden />
                        <div className="flex min-w-0 flex-1 basis-60 flex-col">
                          <span className="text-body font-medium text-label">{issue.title}</span>
                          <span className="text-callout text-label-secondary">
                            {HOW[s?.how ?? "accepted"]}: {s?.decision}
                          </span>
                          {s?.how === "answered" ? <CameFrom sources={usedFrom(sources, build.id, { type: "issue", id: issue.id }, s.decision)} /> : null}
                        </div>
                        {live ? null : (
                          <Button size="sm" variant="plain" onClick={() => reopenIssue(build.id, issue.id)}>
                            Reopen
                          </Button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </Finished>
            ) : null}
          </>
        ) : (
          <EmptyState
            title="Nothing to compare yet"
            description={missing.length ? `Add the ${missing.slice(0, 2).map((d) => d.name.toLowerCase()).join(" and ")} first.` : "No gaps or clashes found."}
            action={
              missing.length ? (
                <Button variant="secondary" asChild>
                  <Link to={`/builds/${build.id}/start`}>Go to documents</Link>
                </Button>
              ) : undefined
            }
          />
        )}
      </Section>

      <Section
        title="Insurance concepts"
        hint={toConfirm ? `${plural(toConfirm, "concept needs", "concepts need")} your answer.` : "All confirmed."}
        flush
      >
        {asking.length ? <ul>{asking.map(conceptRow)}</ul> : null}
        {asking.length < build.concepts.length ? (
          <Finished label={`${build.concepts.length - asking.length} confirmed`}>
            <ul>{build.concepts.filter((c) => !asking.includes(c)).map(conceptRow)}</ul>
          </Finished>
        ) : null}
      </Section>

      <Section
        title="Variants"
        hint="What differs between them"
        flush
        action={
          live ? null : (
            <Button size="sm" variant="secondary" onClick={() => setVariants(state.variants)}>
              Change variants
            </Button>
          )
        }
      >
        <SimpleTable
          label="Variants compared"
          head={["Variant", "Customers", "Trading route", "Questions"]}
          rows={state.variants.map((v) => [
            <span key="n" className="font-medium">{v.name}</span>,
            v.audience || "Not described yet",
            ROUTES[v.route].label,
            v.questions,
          ])}
        />
      </Section>

      <Section
        title="Questions for people"
        hint="Kept here until you record an answer"
        flush
        action={
          live ? null : (
            <Button size="sm" variant="secondary" leadingIcon={<Plus aria-hidden />} onClick={() => start({ type: "new" })}>
              Add a question
            </Button>
          )
        }
      >
        {state.questions.length ? (
          <ul>
            {[...state.questions].reverse().map((q) => (
              <li key={q.id} className="flex flex-wrap items-start gap-x-4 gap-y-2 border-b border-separator px-4 py-3 last:border-0 md:px-5">
                <div className="flex min-w-0 flex-1 basis-64 flex-col">
                  <span className="text-body text-label">{q.text}</span>
                  {q.answer ? <span className="text-body font-medium text-green-text">{q.answer}</span> : null}
                  <span className="text-footnote text-label-secondary">
                    {partyLabel(q.to)} · {q.answeredAt ? `answered ${ago(q.answeredAt).toLowerCase()}` : q.askedAt ? `asked ${ago(q.askedAt).toLowerCase()}` : "not asked yet"}
                  </span>
                </div>
                {q.answeredAt || live ? null : (
                  <div className="flex gap-2">
                    <Button size="sm" variant="ghost" leadingIcon={<Mail aria-hidden />} onClick={() => { const f = followUp(q.id); if (f) ask([f]); }}>
                      {q.askedAt ? "Send a reminder" : "Get the message"}
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => { const f = followUp(q.id); if (f) record(f); }}>
                      Record answer
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No questions" description="Add anything you need to find out from the underwriter, insurer or actuary." />
        )}
      </Section>

      {dialogs}
      <Modal
        open={dialog !== null}
        onClose={close}
        title={copy.title}
        description={copy.hint}
        footer={
          <>
            <Button variant="secondary" onClick={close}>Cancel</Button>
            <Button disabled={!text.trim()} onClick={save}>{copy.action}</Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {dialog?.type === "new" ? (
            <Select
              label="Who knows the answer?"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              options={Object.entries(people).map(([value, party]) => ({ value, label: partyLabel(party) }))}
            />
          ) : null}
          <TextArea label={copy.label} rows={4} value={text} onChange={(e) => setText(e.target.value)} />
        </div>
      </Modal>

      <Modal
        open={variants !== null}
        onClose={() => setVariants(null)}
        size="lg"
        title="Change variants"
        description={state.runs.length ? "Saving makes a new version, so the tests and approvals start again." : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setVariants(null)}>Cancel</Button>
            <Button
              disabled={!variants?.every((v) => v.name.trim())}
              onClick={() => {
                if (variants) saveVariants(build.id, variants);
                setVariants(null);
                showToast("Variants saved");
              }}
            >
              Save variants
            </Button>
          </>
        }
      >
        {variants ? <VariantEditor variants={variants} onChange={setVariants} defaultRoute={build.trading} /> : null}
      </Modal>
    </div>
  );
}

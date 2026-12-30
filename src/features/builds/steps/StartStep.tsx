import { useState } from "react";
import { FileText, Mic, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/Button";
import { Disclosure, ProgressBar } from "@/components/Content";
import { Finished } from "@/components/DecisionList";
import { EmptyState } from "@/components/EmptyState";
import { FilePick } from "@/components/FilePick";
import { Menu } from "@/components/Overlay";
import { Chip, Section, Working } from "@/components/Parts";
import { StatusPill, type StatusTone } from "@/components/StatusPill";
import { useToast } from "@/components/toastContext";
import { partyLabel, partyName } from "@/data/people";
import { ROUTES } from "@/data/products";
import type { Artefact, ArtefactStatus } from "@/data/types";
import { completeness, documentsInUse, needsApproval } from "@/domain/rules";
import { ago, shortDate } from "@/lib/dates";
import { plural } from "@/lib/format";
import { useWorking } from "@/lib/useWorking";
import { addDocument, markNotNeeded, replaceDocument, signDocument, useStudio } from "@/store/studio";
import type { StepProps } from "@/features/builds/BuildWorkspacePage";
import { InterviewCard } from "@/features/builds/InterviewCard";
import { useFollowUp } from "@/features/follow-ups/useFollowUp";
import { DocumentViewer } from "@/features/documents/DocumentViewer";
import { keepFile } from "@/features/documents/files";
import { SourceRow } from "@/features/sources/SourceRow";

const STATUS: Record<ArtefactStatus, { label: string; tone: StatusTone }> = {
  missing: { label: "Missing", tone: "neutral" },
  draft: { label: "Read", tone: "neutral" },
  signed_off: { label: "Approved", tone: "success" },
};

export function StartStep({ build, state }: StepProps) {
  const studio = useStudio();
  const showToast = useToast();
  const { working, run } = useWorking();
  const { all, ask, record, dialogs } = useFollowUp();
  const [open, setOpen] = useState<Artefact | null>(null);
  const live = Boolean(state.liveAt);
  const total = completeness(build, state);
  // The interview isn't a document someone sends, so it has a place of its own above them.
  const inUse = documentsInUse(build, state).filter((a) => a.id !== "interview");
  const interview = build.artefacts.find((a) => a.id === "interview");
  const sources = studio.sources.filter((i) => i.buildId === build.id);
  const interviews = sources.filter((i) => i.type === "interview");

  const linked = interviews.find((i) => i.status !== "filed") ?? interviews[0];
  const interviewState = interview && state.artefacts.interview;
  const interviewToDo = !live && interviewState?.status === "missing" && !interviewState.notNeeded;

  const row = (a: Artefact) => {
    const d = state.artefacts[a.id];
    const isInterview = a.id === "interview";
    if (d.notNeeded)
      return (
        <li key={a.id} className="flex flex-wrap items-center gap-3 border-b border-separator px-4 py-3 last:border-0 md:px-5">
          <span className="min-w-0 flex-1 text-body text-label-secondary">{a.name}: not needed</span>
          <Button size="sm" variant="plain" disabled={live} onClick={() => markNotNeeded(build.id, a.id, false)}>
            Needed after all
          </Button>
        </li>
      );
    const mine = a.signsOff.role === "tpm";
    const missing = d.status === "missing";
    const Icon = isInterview ? Mic : FileText;
    const followUp = all.find((f) => f.workId === build.id && f.refId === a.id && (f.type === "document" || f.type === "review"));
    const menu = [
      ...(followUp
        ? [{ key: "ask", label: d.askedAt ? `Send ${partyName(followUp.party)} a reminder` : missing ? `Ask ${partyName(followUp.party)} for it` : `Ask ${partyName(followUp.party)} to approve it`, description: "Opens a message drafted for you", onSelect: () => ask([followUp]) }]
        : []),
      ...(d.status === "draft" && needsApproval(a) && (mine || followUp)
        ? [{ key: "early", label: mine ? "Approve it early" : "Record an early approval", description: "Optional. Otherwise it's covered in step 5", onSelect: () => { if (followUp) record(followUp); else { signDocument(build.id, a.id); showToast(`${a.name} approved`); } } }]
        : []),
      ...(a.need === "depends" && missing
        ? [{ key: "skip", label: "Mark as not needed", onSelect: () => { markNotNeeded(build.id, a.id, true); } }]
        : []),
    ];
    return (
      <li key={a.id} className="flex flex-col gap-3 border-b border-separator px-4 py-4 last:border-0 md:px-5">
        <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
          <Icon className="mt-0.5 size-5 shrink-0 text-label-tertiary" strokeWidth={1.5} aria-hidden />
          <div className="flex min-w-0 flex-1 basis-64 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h4 className="text-headline text-label">{a.name}</h4>
              {d.version > 1 ? <Chip>Version {d.version}</Chip> : null}
              {a.need === "depends" ? <Chip>Only if needed</Chip> : null}
              {d.askedAt ? <StatusPill status="asked" tone="waiting" label={`Asked ${partyName(missing ? a.from : a.signsOff)} ${ago(d.askedAt).toLowerCase()}`} /> : null}
            </div>
            <p className="text-callout text-label-secondary">{missing ? a.why : (d.note ?? a.why)}</p>
            {d.missing.length && !missing ? (
              <ul className="flex flex-col text-callout text-orange-text">
                {d.missing.map((m) => (
                  <li key={m}>The agent found: {m.charAt(0).toLowerCase() + m.slice(1)}</li>
                ))}
              </ul>
            ) : null}
            <p className="text-footnote text-label-secondary">
              {[
                missing ? null : `${d.completeness}% complete`,
                missing
                  ? `Usually from ${partyLabel(a.from)}`
                  : d.status === "signed_off"
                    ? `${mine ? "Approved by you" : `${partyName(a.signsOff)} approved it`}${d.evidence ? `: ${d.evidence}` : d.signedAt ? ` on ${shortDate(d.signedAt)}` : ""}`
                    : !needsApproval(a) ? "You check what was found, so it doesn't need approving" : `${mine ? "You approve" : `${partyLabel(a.signsOff)} approves`} it with the finished product`,
                d.file,
                d.extra?.length ? `and ${plural(d.extra.length, "more file")}` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          {missing || isInterview ? null : (
            <Button size="sm" variant="ghost" aria-label={`Open ${a.name}`} onClick={() => setOpen(a)}>Open</Button>
          )}
          {live ? <StatusPill status={d.status} tone={STATUS[d.status].tone} label={STATUS[d.status].label} /> : working === a.id ? (
            <Working>Reading it</Working>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {isInterview ? (
                <Button size="sm" variant="ghost" asChild>
                  <Link to={linked ? `/sources/${linked.id}` : `/sources?new=1&build=${build.id}`}>
                    {linked?.status === "review" ? "Check what was found" : linked ? "Open interview" : "Plan another"}
                  </Link>
                </Button>
              ) : null}
              {isInterview ? null : missing ? (
                <FilePick label={`Add ${a.name}`} onPick={(f) => run(a.id, () => { keepFile(build.id, a.id, f); addDocument(build.id, a.id, f.name); showToast(`${a.name} read and scored`); })}>
                  Add file
                </FilePick>
              ) : (
                <FilePick label={`Replace ${a.name}`} variant="ghost" onPick={(f) => run(a.id, () => { keepFile(build.id, a.id, f); replaceDocument(build.id, a.id, f.name); showToast("Compared with the last version"); })}>
                  Replace
                </FilePick>
              )}
              {menu.length ? (
                <Menu trigger={<Button size="sm" variant="ghost" aria-label={`More for ${a.name}`}>More</Button>} items={menu} />
              ) : null}
            </div>
          )}
        </div>
        {d.changes?.length ? (
          <div className="rounded-control bg-bg-elevated-2 p-3 md:ml-9">
            <p className="mb-2 text-callout font-semibold text-label">What changed in version {d.version}</p>
            <ul className="flex flex-col gap-2 text-callout">
              {d.changes.map((c) => (
                <li key={c.what} className="flex flex-col gap-0.5">
                  <span className="text-label">
                    {c.what}: <del className="text-red-text">{c.before}</del> <ins className="font-medium text-green-text no-underline">{c.after}</ins>
                  </span>
                  <span className="text-footnote text-label-secondary">
                    Rebuilt: {build.parts.find((p) => p.id === c.affects)?.title ?? "nothing drafted yet"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </li>
    );
  };

  const at = (status: ArtefactStatus) => inUse.filter((a) => state.artefacts[a.id].status === status);
  const missing = at("missing");
  const drafts = at("draft");
  const done = build.artefacts.filter((a) => a !== interview && !missing.includes(a) && !drafts.includes(a));
  const heading = "bg-bg-elevated-2 px-4 py-2 text-callout font-semibold text-label md:px-5";
  const add = (
    // One main button at a time: once the documents are in, it's the interview's.
    <Button variant={interviewToDo && !missing.length ? "secondary" : "primary"} asChild>
      <Link to={`/add?build=${build.id}`}><Plus aria-hidden /> Add information</Link>
    </Button>
  );

  return (
    <div className="flex flex-col gap-6">
      {live ? null : (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-card border border-card-edge bg-bg-elevated p-4 shadow-card md:px-5">
          <p className="min-w-0 flex-1 basis-72 text-body text-label">
            <span className="font-semibold">Got several things at once?</span> Add documents, emails and recordings together. The Analyst agent works out what each one is.
          </p>
          {add}
        </div>
      )}
      {interviewToDo ? (
        <InterviewCard build={build} state={state} linked={linked} />
      ) : interview ? (
        <Section title="Interview" flush>
          <ul>{row(interview)}</ul>
        </Section>
      ) : null}
      <Section
        title="Documents"
        hint={`${inUse.length - missing.length} of ${inUse.length} added. They are approved with the finished product in step 5, so there is nothing to approve here.`}
        action={<ProgressBar className="w-44" label="Information complete" value={total} valueText={`${total}% complete`} tone={total >= 90 ? "green" : "accent"} />}
        flush
      >
        {missing.length ? (
          <section>
            <h3 className={heading}>Still to collect ({missing.length})</h3>
            <ul>{missing.map(row)}</ul>
          </section>
        ) : null}
        {drafts.length ? (
          <section className="border-t border-separator first:border-0">
            <h3 className={heading}>Added and read by the agents ({drafts.length})</h3>
            <ul>{drafts.map(row)}</ul>
          </section>
        ) : null}
        {done.length ? (
          <Finished label={`${done.length} already approved or not needed`}>
            <ul>{done.map(row)}</ul>
          </Finished>
        ) : null}
      </Section>

      <Section title="Emails, interviews and notes" hint="Everything else you've gathered for this product" flush>
        {sources.length ? (
          <ul>{sources.map((x) => <SourceRow key={x.id} source={x} />)}</ul>
        ) : (
          <EmptyState title="Nothing yet" description="Paste an email, add a recording or voice note, or write notes. The agents pull out what matters." />
        )}
      </Section>

      <Disclosure summary="The brief" className="[&_button]:md:px-5">
        <p className="whitespace-pre-line text-body text-label md:px-1">{build.brief}</p>
        <p className="mt-3 text-callout text-label-secondary md:px-1">
          {ROUTES[build.trading].label}. Variants: {state.variants.map((v) => v.name).join(", ")}.
        </p>
      </Disclosure>

      {dialogs}
      {open ? <DocumentViewer build={build} state={state} doc={open} onClose={() => setOpen(null)} /> : null}
    </div>
  );
}

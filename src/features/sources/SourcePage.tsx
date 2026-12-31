import { useRef, useState } from "react";
import { ArrowRight, Check, CircleAlert, CircleCheck, Copy, Pencil, Plus, Quote, Trash2, Undo2, X } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button, IconButton } from "@/components/Button";
import { Card } from "@/components/Card";
import { Modal } from "@/components/Modal";
import { Chip, GatedButton, Page, Section } from "@/components/Parts";
import { Select } from "@/components/Select";
import { StatusPill } from "@/components/StatusPill";
import { Stepper } from "@/components/Stepper";
import { TextField } from "@/components/TextField";
import { useToast } from "@/components/toastContext";
import { P, TPM_NAME, partyLabel, partyName } from "@/data/people";
import { SOURCE_TYPES } from "@/data/sourceTypes";
import type { Build, FindingTarget, Source, SourceFinding, SourceFindingKind, Party } from "@/data/types";
import { acceptedFindings, clock, conflictOf, fileBlock, placeOf, suggestTarget } from "@/domain/sources";
import { buildSteps } from "@/domain/guide";
import { openIssues, unsettledConcepts } from "@/domain/rules";
import { allBuilds, buildPath, changePath } from "@/domain/studio";
import { cn } from "@/lib/cn";
import { longDate } from "@/lib/dates";
import { plural } from "@/lib/format";
import {
  acceptAllFindings,
  addFinding,
  deleteSource,
  editSource,
  applySource,
  askAboutFinding,
  reopenFinding,
  canUndoSource,
  linkSource,
  undoSource,
  updateFinding,
  useStudio,
} from "@/store/studio";
import { NotFoundPage } from "@/features/NotFoundPage";
import { CapturePanel } from "@/features/sources/CapturePanel";
import { recordingFor } from "@/features/sources/recordings";

const KINDS: { kind: SourceFindingKind; title: string }[] = [
  { kind: "requirement", title: "Requirements" },
  { kind: "decision", title: "Decisions" },
  { kind: "question", title: "Open questions" },
  { kind: "action", title: "Actions" },
];

function targetKey(t: FindingTarget): string {
  return t.type === "person" ? `person:${t.party.role}` : `${t.type}:${t.id}`;
}

export function SourcePage() {
  const { id = "" } = useParams();
  const studio = useStudio();
  const navigate = useNavigate();
  const showToast = useToast();
  const [deleting, setDeleting] = useState(false);
  const source = studio.sources.find((i) => i.id === id);
  if (!source) return <NotFoundPage what="source" />;
  const build = allBuilds(studio).find((b) => b.id === source.buildId);

  return (
    <Page
      back={build ? { to: buildPath(build.id, "start"), label: `Back to ${build.name}` } : { to: "/sources", label: "Sources" }}
      title={source.title}
      intro={
        <span className="flex flex-wrap gap-x-4 gap-y-1">
          <span>{SOURCE_TYPES[source.type].label}{source.with.role === "tpm" ? "" : ` ${source.type === "interview" ? "with" : "from"} ${partyLabel(source.with)}`}</span>
          <span>{longDate(source.at)}</span>
          {build ? (
            <Link to={buildPath(build.id)} className="font-medium text-accent-text hover:underline">{build.name}</Link>
          ) : (
            <span>Not linked to a product yet</span>
          )}
        </span>
      }
      actions={
        source.status === "filed" ? (
          <StatusPill status="filed" tone="success" label="Used" />
        ) : (
          <Button variant="ghost" leadingIcon={<Trash2 aria-hidden />} onClick={() => setDeleting(true)}>
            Delete
          </Button>
        )
      }
    >
      {build && !studio.builds[build.id].liveAt ? <ProductSteps source={source} build={build} /> : null}
      {source.status === "planned" ? (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <CapturePanel source={source} />
          <Guide source={source} linked={Boolean(build)} />
        </div>
      ) : (
        <Review source={source} build={build} />
      )}
      <Modal
        open={deleting}
        onClose={() => setDeleting(false)}
        title="Delete this?"
        description="The original and everything found in it will be removed. This can't be undone."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleting(false)}>Keep it</Button>
            <Button
              variant="destructive"
              onClick={() => {
                deleteSource(source.id);
                showToast("Deleted");
                navigate("/sources");
              }}
            >
              Delete
            </Button>
          </>
        }
      >
        <p className="text-callout text-label-secondary">Nothing from it has been used on a product.</p>
      </Modal>
    </Page>
  );
}

/** The product's own steps, so gathering something never looks like a separate job. */
function ProductSteps({ source, build }: { source: Source; build: Build }) {
  const steps = buildSteps(useStudio(), build);
  const what = source.type === "interview" ? "interview" : SOURCE_TYPES[source.type].label.toLowerCase();
  const next = {
    planned: `Add the ${what} below. The Analyst agent reads it, you check what it found, and then you carry on with the product.`,
    review: "Keep or discard each item below. Then use what you kept, and you carry on with the product.",
    filed: "Finished here. What you kept is on the product.",
  }[source.status];
  return (
    <Card padded={false}>
      <div className="px-2 pt-2 md:px-3 md:pt-3">
        <Stepper label={`Steps for ${build.name}`} steps={steps} viewing="start" />
      </div>
      <div className="flex flex-col gap-1 px-4 pb-4 pt-3 md:px-5">
        <p className="text-headline text-label">Part of step 1, {steps[0].label}, for {build.name}</p>
        <p className="text-body text-label-secondary">{next}</p>
      </div>
    </Card>
  );
}

/** Something to have open on the call. Which ones were covered is worked out afterwards, not ticked off here. */
function Guide({ source, linked }: { source: Source; linked: boolean }) {
  const showToast = useToast();
  const [text, setText] = useState("");
  const set = (guide: Source["guide"]) => editSource(source.id, { guide });
  const copy = () =>
    void navigator.clipboard.writeText(source.guide.map((g) => `- ${g.text}`).join("\n")).then(
      () => showToast("Copied"),
      () => showToast("Couldn't copy. Select the text instead."),
    );
  return (
    <Section
      title="Questions to ask on the call"
      hint={`Optional.${linked ? " Suggested from what's still open on the product." : ""} The Analyst agent checks afterwards which ones were covered.`}
      action={
        source.guide.length ? (
          <Button size="sm" variant="secondary" leadingIcon={<Copy aria-hidden />} onClick={copy}>Copy all</Button>
        ) : null
      }
    >
      <ul className="flex flex-col gap-2">
        {source.guide.map((g) => (
          <li key={g.id} className="flex items-start gap-2 text-body text-label">
            <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-separator" />
            <span className="min-w-0 flex-1">{g.text}</span>
            <IconButton size="sm" label={`Remove: ${g.text}`} icon={<X aria-hidden />} onClick={() => set(source.guide.filter((x) => x.id !== g.id))} />
          </li>
        ))}
      </ul>
      <form
        className="mt-4 flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          set([...source.guide, { id: Math.random().toString(36).slice(2), text: text.trim() }]);
          setText("");
        }}
      >
        <TextField containerClassName="flex-1" label="Add a question" value={text} onChange={(e) => setText(e.target.value)} />
        <Button type="submit" variant="secondary" className="h-10" disabled={!text.trim()}>Add</Button>
      </form>
    </Section>
  );
}

function Review({ source, build }: { source: Source; build?: Build }) {
  const studio = useStudio();
  const showToast = useToast();
  const navigate = useNavigate();
  const [lit, setLit] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [undoing, setUndoing] = useState(false);
  const player = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  const filed = source.status === "filed";
  const media = recordingFor(source.id);
  const kept = acceptedFindings(source).length;
  const conflicts = filed ? [] : source.findings.filter((f) => conflictOf(f, build, build && studio.builds[build.id]));
  const plain = source.findings.filter((f) => !conflicts.includes(f));
  const plainOpen = plain.filter((f) => f.status === "open").length;
  const unnamed = Object.entries(source.speakers).filter(([, name]) => /^Speaker \d+$/.test(name));
  const builds = allBuilds(studio).filter((b) => !studio.builds[b.id].liveAt);
  const covered = source.guide.filter((g) => g.covered).length;
  const words = source.type === "email" ? "The email" : "Transcript";
  const lines = source.transcript.filter((l) => l.text.toLowerCase().includes(query.trim().toLowerCase()));

  /** Shows the exact words an item came from, and plays from there if there's a recording. */
  const jump = (lineId: string) => {
    setQuery("");
    setLit(lineId);
    const line = source.transcript.find((l) => l.id === lineId);
    requestAnimationFrame(() => document.getElementById(`line-${lineId}`)?.scrollIntoView({ block: "center", behavior: "smooth" }));
    if (player.current && line?.at != null && !source.sample) player.current.currentTime = line.at;
  };

  return (
    <div className="flex flex-col gap-6">
      {source.sample ? (
        <p className="rounded-control bg-tint-orange px-4 py-3 text-callout text-orange-text">
          <span className="font-semibold">Sample transcript.</span> Speech-to-text isn't connected in this demo, so these
          aren't the words from your recording. Emails, transcripts and notes are really read.
        </p>
      ) : null}
      {filed && build ? (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-control bg-tint-green px-4 py-3 text-body text-green-text">
          <CircleCheck className="size-5 shrink-0" aria-hidden />
          <span className="flex-1">{plural(kept, "item")} used on {build.name}. Nothing to retype.</span>
          {canUndoSource(studio, source) ? (
            <Button variant="secondary" leadingIcon={<Undo2 aria-hidden />} onClick={() => setUndoing(true)}>Undo</Button>
          ) : null}
          <Button asChild>
            <Link to={buildPath(build.id)}>Carry on with the product <ArrowRight aria-hidden /></Link>
          </Button>
        </p>
      ) : null}

      <Section
        title="Summary"
        hint={source.guide.length ? `${covered} of ${source.guide.length} planned questions covered` : undefined}
      >
        {source.summary.length ? (
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-body text-label">
            {source.summary.map((s) => <li key={s}>{s}</li>)}
          </ul>
        ) : (
          <p className="text-body text-label-secondary">Nothing stood out. Pick out lines yourself with "Keep this".</p>
        )}
        {source.guide.some((g) => !g.covered) ? (
          <div className="mt-4 text-callout text-label-secondary">
            <p className="font-medium text-label">Not covered yet</p>
            <ul className="list-disc pl-5">
              {source.guide.filter((g) => !g.covered).map((g) => <li key={g.id}>{g.text}</li>)}
            </ul>
          </div>
        ) : null}
      </Section>

      {build ? (
        <Modal
          open={undoing}
          onClose={() => setUndoing(false)}
          title="Undo using this?"
          description={`What it added is taken off ${build.name}. You can then check the items again, or delete it.`}
          footer={
            <>
              <Button variant="secondary" onClick={() => setUndoing(false)}>Keep it</Button>
              <Button
                variant="destructive"
                onClick={() => {
                  setUndoing(false);
                  if (undoSource(source.id)) showToast(`Taken off ${build.name}`);
                }}
              >
                Undo
              </Button>
            </>
          }
        >
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-callout text-label-secondary">
            <li>Gaps and concepts it settled go back to how they were. Any you've decided again since are left alone.</li>
            <li>Questions and actions it added are removed, unless you've already asked someone or finished them.</li>
            <li>Parts of the draft it changed need your approval again.</li>
            <li>If this version has been tested or approved, that has to be done again.</li>
          </ul>
        </Modal>
      ) : null}

      {filed && source.changeId ? (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-control bg-tint-green px-4 py-3 text-body text-green-text">
          <CircleCheck className="size-5 shrink-0" aria-hidden />
          <span className="flex-1">Used to raise {source.changeId.toUpperCase()}.</span>
          <Link className="font-semibold hover:underline" to={changePath(source.changeId)}>Open the change</Link>
        </p>
      ) : null}

      {build || filed ? null : (
        <Section title="What is this for?">
          <div className="flex flex-wrap items-end gap-3">
            <Select
              label="Link to a product"
              containerClassName="min-w-64 flex-1 max-w-md"
              value=""
              placeholder="Choose a product"
              onChange={(e) => {
                linkSource(source.id, e.target.value);
                showToast("Linked. Check where each item goes.");
              }}
              options={builds.map((b) => ({ value: b.id, label: b.name }))}
            />
            <span className="pb-2.5 text-callout text-label-secondary">or</span>
            <Button variant="secondary" className="h-10" onClick={() => navigate(`/create?source=${source.id}`)}>
              Start a new product from it
            </Button>
            <Button variant="ghost" className="h-10" onClick={() => navigate(`/changes/new?source=${source.id}`)}>
              Raise a change from it
            </Button>
          </div>
        </Section>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Section
          title="What the Analyst agent found"
          hint={filed ? undefined : "Nothing is used until you keep it."}
          flush
          action={
            plainOpen > 1 ? (
              <Button size="sm" variant="secondary" onClick={() => acceptAllFindings(source.id)}>{conflicts.length ? `Keep the other ${plainOpen}` : `Keep all ${plainOpen}`}</Button>
            ) : null
          }
        >
          {conflicts.length ? (
            <div className="border-b border-separator">
              <div className="bg-tint-orange px-4 py-2 text-orange-text md:px-5">
                <h3 className="flex items-center gap-2 text-callout font-semibold">
                  <CircleAlert className="size-4 shrink-0" aria-hidden /> Doesn't match your documents ({conflicts.length})
                </h3>
                <p className="text-callout">Decide each of these before you use anything.</p>
              </div>
              <ul>
                {conflicts.map((f) => (
                  <FindingRow key={f.id} finding={f} source={source} build={build} locked={filed} onJump={jump} />
                ))}
              </ul>
            </div>
          ) : null}
          {KINDS.map(({ kind, title }) => {
            const items = plain.filter((f) => f.kind === kind);
            return items.length ? (
              <div key={kind} className="border-b border-separator last:border-0">
                <h3 className="bg-bg-elevated-2 px-4 py-2 text-callout font-semibold text-label md:px-5">{title} ({items.length})</h3>
                <ul>
                  {items.map((f) => (
                    <FindingRow key={f.id} finding={f} source={source} build={build} locked={filed} onJump={jump} />
                  ))}
                </ul>
              </div>
            ) : null;
          })}
          {source.findings.length ? null : (
            <p className="px-5 py-6 text-body text-label-secondary">No items found.</p>
          )}
          {filed ? null : (
            <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 rounded-b-card border-t border-separator bg-bg-elevated px-4 py-3 md:px-5">
              <GatedButton
                reason={fileBlock(source, build, build && studio.builds[build.id])}
                onClick={() => {
                  if (!build || !applySource(source.id)) return;
                  showToast(`${plural(kept, "item")} added to ${build.name}`);
                  navigate(buildPath(build.id));
                }}
              >
                {kept ? `Use ${plural(kept, "item")}` : "Use kept items"}{build ? " and carry on with the product" : " on a product"}
              </GatedButton>
            </div>
          )}
        </Section>

        <div className="flex flex-col gap-6 xl:sticky xl:top-20">
          {source.transcript.length ? (
            <Section title={words} hint={[source.file, source.told].filter(Boolean).join(" · ")}>
              <div className="flex flex-col gap-4">
                {media ? (
                  media.video ? (
                    <video ref={player} src={media.url} controls className="w-full rounded-control" aria-label="Recording" />
                  ) : (
                    <audio ref={player} src={media.url} controls className="w-full" aria-label="Recording" />
                  )
                ) : null}
                {unnamed.map(([key, name]) => (
                  <Select
                    key={key}
                    id={`speaker-${key}`}
                    label={`Who is ${name}?`}
                    value=""
                    placeholder="Choose a name"
                    onChange={(e) => editSource(source.id, { speakers: { ...source.speakers, [key]: e.target.value } })}
                    options={[partyName(source.with), TPM_NAME].map((n) => ({ value: n, label: n }))}
                  />
                ))}
                <TextField label="Search it" hideLabel placeholder="Search it" value={query} onChange={(e) => setQuery(e.target.value)} />
                <ol className="flex max-h-[28rem] flex-col gap-1 overflow-y-auto" tabIndex={0} aria-label={`${words}, line by line`}>
                  {lines.map((l) => (
                    <li
                      key={l.id}
                      id={`line-${l.id}`}
                      className={cn("group rounded-control px-2.5 py-2", lit === l.id && "bg-tint-orange")}
                    >
                      <p className="flex items-center gap-2 text-footnote text-label-secondary">
                        <span className="font-semibold text-label">{source.speakers[l.speaker]}</span>
                        {l.at !== null ? <span className="tabular">{clock(l.at)}</span> : null}
                        {filed ? null : (
                          <button
                            type="button"
                            className="ml-auto inline-flex items-center gap-1 font-medium text-accent-text opacity-0 focus:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
                            onClick={() => {
                              addFinding(source.id, {
                                kind: "requirement",
                                text: l.text,
                                lineId: l.id,
                                status: "accepted",
                                target: suggestTarget(l.text, "requirement", source.with, build, build && studio.builds[build.id]),
                              });
                              showToast("Added to requirements");
                            }}
                          >
                            <Plus className="size-3.5" aria-hidden /> Keep this
                          </button>
                        )}
                      </p>
                      <p className="text-body text-label">{l.text}</p>
                    </li>
                  ))}
                  {lines.length ? null : <li className="px-2.5 py-2 text-callout text-label-secondary">No match.</li>}
                </ol>
              </div>
            </Section>
          ) : null}
          {source.notes.trim() ? (
            <Section title="Your notes" hint="As you wrote them">
              <p className="whitespace-pre-line text-body text-label">{source.notes}</p>
            </Section>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function FindingRow({
  finding: f,
  source,
  build,
  locked,
  onJump,
}: {
  finding: SourceFinding;
  source: Source;
  build?: Build;
  locked: boolean;
  onJump: (lineId: string) => void;
}) {
  const studio = useStudio();
  const [editing, setEditing] = useState<string | null>(null);
  const line = source.transcript.find((l) => l.id === f.lineId);
  const state = build && studio.builds[build.id];
  const people: Party[] = [P.tpm, P.underwriter, P.insurer(build?.carrier ?? "AXA"), P.actuary];
  const toPerson = f.kind === "question" || f.kind === "action";

  const targets: { key: string; label: string; target: FindingTarget }[] = toPerson
    ? people
        .filter((p) => f.kind === "action" || p.role !== "tpm")
        .map((party) => ({ key: `person:${party.role}`, label: `${f.kind === "question" ? "To ask" : "To do:"} ${party.role === "tpm" ? "you" : partyName(party)}`, target: { type: "person", party } }))
    : build && state
      ? [
          ...openIssues(build, state).map((i) => ({ key: `issue:${i.id}`, label: `Resolves: ${i.title}`, target: { type: "issue" as const, id: i.id } })),
          ...unsettledConcepts(build, state).map((c) => ({ key: `concept:${c.id}`, label: `Confirms: ${c.name}`, target: { type: "concept" as const, id: c.id } })),
          ...build.parts.map((p) => ({ key: `part:${p.id}`, label: `Goes to: ${p.title}`, target: { type: "part" as const, id: p.id } })),
        ]
      : [];
  const key = targetKey(f.target);
  const conflict = locked ? undefined : conflictOf(f, build, state);
  const place = locked && build && f.status === "accepted" ? placeOf(f, build) : null;
  const set = (patch: Partial<SourceFinding>) => updateFinding(source.id, f.id, patch);

  return (
    <li className={cn("flex flex-col gap-2 border-t border-separator px-4 py-3 first:border-0 md:px-5", f.status === "discarded" && "opacity-60")}>
      {editing !== null ? (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (editing.trim()) set({ text: editing.trim(), edited: true });
            setEditing(null);
          }}
        >
          <TextField id={`edit-${f.id}`} containerClassName="min-w-52 flex-1" label="Edit" hideLabel autoFocus value={editing} onChange={(e) => setEditing(e.target.value)} />
          <Button type="submit" className="h-10">Save</Button>
        </form>
      ) : (
        <div className="flex items-start gap-3">
          <p className={cn("min-w-0 flex-1 text-body text-label", f.status === "discarded" && "line-through")}>{f.text}</p>
          {locked ? null : (
            <IconButton size="sm" label="Edit" icon={<Pencil aria-hidden />} onClick={() => setEditing(f.text)} />
          )}
        </div>
      )}
      {conflict ? (
        <blockquote className="rounded-control border border-separator bg-bg-elevated-2 px-3 py-2">
          <p className="text-footnote font-medium text-label-secondary">{conflict.source}</p>
          <p className="text-body text-label">{conflict.says}</p>
          {conflict.final ? <p className="mt-1 text-callout text-label-secondary">The insurer's authority always wins, so this can't be used unless {partyName(conflict.ask)} agrees.</p> : null}
        </blockquote>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {line ? (
          <button
            type="button"
            onClick={() => onJump(line.id)}
            className="inline-flex items-center gap-1 text-footnote font-medium text-accent-text hover:underline"
          >
            <Quote className="size-3.5" aria-hidden />
            {source.speakers[line.speaker]}{line.at !== null ? ` at ${clock(line.at)}` : ""}
          </button>
        ) : null}
        {f.fromNotes ? <Chip>From your notes</Chip> : null}
        {f.edited ? <Chip>Edited by you</Chip> : null}
        {targets.length && !locked && !f.asked && f.status !== "discarded" && !(conflict?.final && f.status === "open") ? (
          <Select
            id={`target-${f.id}`}
            hideLabel
            label="Where it goes"
            containerClassName="min-w-0 flex-1 basis-52"
            value={targets.some((t) => t.key === key) ? key : ""}
            placeholder="Choose where it goes"
            onChange={(e) => {
              const next = targets.find((t) => t.key === e.target.value);
              if (next) set({ target: next.target });
            }}
            options={targets.map((t) => ({ value: t.key, label: t.label }))}
          />
        ) : null}
        <span className="ml-auto flex flex-wrap justify-end gap-1.5">
          {locked ? (
            <span className="text-footnote text-label-secondary">
              {place ? <>Used in: <Link to={place.to} className="font-medium text-accent-text hover:underline">{place.label}</Link></> : f.status === "accepted" ? "Used" : "Not used"}
            </span>
          ) : f.status === "open" && conflict ? (
            <>
              {conflict.final ? null : <Button size="sm" variant="ghost" onClick={() => set({ status: "accepted" })}>Use what was said</Button>}
              <Button size="sm" variant="secondary" onClick={() => askAboutFinding(source.id, f.id)}>Ask {partyName(conflict.ask)}</Button>
              <Button size="sm" variant="tinted" onClick={() => set({ status: "discarded" })}>Keep the document</Button>
            </>
          ) : f.status === "open" ? (
            <>
              <Button size="sm" variant="ghost" onClick={() => set({ status: "discarded" })}>Discard</Button>
              <Button size="sm" variant="tinted" onClick={() => set({ status: "accepted" })}>Keep</Button>
            </>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => reopenFinding(source.id, f.id)}>
              {f.status === "accepted" ? <><Check className="text-green-text" aria-hidden /> {f.asked ? "Question ready. Undo" : "Kept. Undo"}</> : conflict ? "Document kept. Undo" : "Undo"}
            </Button>
          )}
        </span>
      </div>
    </li>
  );
}

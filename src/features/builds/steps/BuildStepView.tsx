import { useState } from "react";
import { Play } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/Button";
import { Checkbox, SegmentedControl } from "@/components/Choice";
import { EmptyState } from "@/components/EmptyState";
import { Modal } from "@/components/Modal";
import { AgentTag, CodeBlock, GatedButton, Section, SimpleTable, Working } from "@/components/Parts";
import { Select } from "@/components/Select";
import { StatusPill } from "@/components/StatusPill";
import { TextArea } from "@/components/TextArea";
import { useToast } from "@/components/toastContext";
import { agent } from "@/data/people";
import type { DefinitionPart } from "@/data/types";
import { draftedParts, partApprovalBlock, partAwaits } from "@/domain/rules";
import { buildPath } from "@/domain/studio";
import { shortDate } from "@/lib/dates";
import { cn } from "@/lib/cn";
import { useWorking } from "@/lib/useWorking";
import { approvePart, sendBackPart, setMapping } from "@/store/studio";
import type { StepProps } from "@/features/builds/BuildWorkspacePage";
import { DocumentTable } from "@/features/products/DocumentTable";
import { JourneyPreview } from "@/features/builds/JourneyPreview";

export function BuildStepView({ build, state }: StepProps) {
  const showToast = useToast();
  const { working, run } = useWorking(1300);
  const firstDraft = draftedParts(build, state)[0]?.id ?? build.parts[0].id;
  const [selected, setSelected] = useState(firstDraft);
  const [view, setView] = useState<"plain" | "code">("plain");
  const [sending, setSending] = useState<DefinitionPart | null>(null);
  const [note, setNote] = useState("");
  const [teach, setTeach] = useState(true);
  const [preview, setPreview] = useState(false);
  const live = Boolean(state.liveAt);
  const part = build.parts.find((p) => p.id === selected) ?? build.parts[0];
  const ps = state.parts[part.id];
  const unsigned = part.builtFrom
    .map((id) => build.artefacts.find((a) => a.id === id))
    .filter((a) => a && state.artefacts[a.id].status !== "signed_off" && !state.artefacts[a.id].notNeeded);
  const history = [...ps.history].reverse();
  const awaits = partAwaits(build, state, part.id);
  const canPreview = !partAwaits(build, state, "questions");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-body text-label-secondary">
          The agents draft these from your documents, emails, interviews and decisions. Approve each part, or send it back
          with a note and it's rebuilt straight away.
        </p>
        {canPreview ? (
          <Button variant="secondary" leadingIcon={<Play aria-hidden />} onClick={() => setPreview(true)}>
            Try the broker journey
          </Button>
        ) : null}
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        <ul className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:pb-0" aria-label="Parts of the definition">
          {build.parts.map((p) => {
            const approved = state.parts[p.id].status === "approved";
            const notYet = !approved && partAwaits(build, state, p.id);
            return (
              <li key={p.id} className="shrink-0 lg:shrink">
                <button
                  type="button"
                  aria-current={p.id === part.id}
                  onClick={() => setSelected(p.id)}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-control border px-3 py-2.5 text-left text-body",
                    p.id === part.id ? "border-accent bg-tint-accent font-semibold" : "border-card-edge hover:bg-fill",
                  )}
                >
                  <span className="whitespace-nowrap lg:whitespace-normal">{p.title}</span>
                  <span className={cn("shrink-0 text-footnote font-medium", approved ? "text-green-text" : notYet ? "text-label-secondary" : "text-orange-text")}>
                    {approved ? "Approved" : notYet ? "Not drafted" : "To review"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {awaits && ps.status !== "approved" ? (
          <Section title={part.title}>
            <EmptyState
              title="Not drafted yet"
              description={`The ${agent(part.agent).name} agent drafts this once the ${awaits.name.charAt(0).toLowerCase()}${awaits.name.slice(1)} is added.`}
              action={
                <Button asChild variant="secondary">
                  <Link to={buildPath(build.id, "start")}>Go to Collect</Link>
                </Button>
              }
            />
          </Section>
        ) : (
        <Section
          title={part.title}
          hint={part.summary}
          action={
            <StatusPill
              status={ps.status}
              tone={ps.status === "approved" ? "success" : "warning"}
              label={ps.status === "approved" ? "Approved" : "To review"}
            />
          }
        >
          <div className="flex flex-col gap-4">
            {history.length > 1 && ps.status === "drafted" ? (
              <p className="rounded-control bg-tint-indigo px-3 py-2 text-callout text-indigo-text">
                Changed in version {history[0].version}. {history[0].note}
              </p>
            ) : null}
            {unsigned.length ? (
              <p className="rounded-control bg-tint-orange px-3 py-2 text-callout text-orange-text">
                Built from: {unsigned.map((a) => a!.name.toLowerCase()).join(", ")}. Not every one is approved yet, so this may change.
              </p>
            ) : null}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SegmentedControl
                label="Show as"
                value={view}
                onValueChange={setView}
                options={[
                  { value: "plain", label: "Plain view" },
                  { value: "code", label: "Code" },
                ]}
              />
              <AgentTag id={part.agent} />
            </div>

            {view === "code" ? (
              <CodeBlock code={part.code} />
            ) : part.id === "aggregator" ? (
              <div className="-mx-4 border-y border-separator md:-mx-5">
                <SimpleTable
                  label="Our fields matched to the aggregator's"
                  head={["Our field", "Their field", "Note"]}
                  rows={build.mapping.map((m) => [
                    <span key="o" className="font-medium">{m.ours}</span>,
                    <Select
                      key="s"
                      id={`map-${m.id}`}
                      hideLabel
                      label={`Their field for ${m.ours}`}
                      placeholder="Choose a match"
                      disabled={live}
                      value={state.mapping[m.id] ?? ""}
                      onChange={(e) => setMapping(build.id, m.id, e.target.value)}
                      options={m.options.map((o) => ({ value: o, label: o }))}
                    />,
                    <span key="n" className={cn(!state.mapping[m.id] ? "font-medium text-orange-text" : "text-label-secondary")}>
                      {m.note ?? "Same meaning on both sides"}
                    </span>,
                  ])}
                />
              </div>
            ) : (
              <div className="-mx-4 border-y border-separator md:-mx-5">
                {part.id === "documents" ? (
                  <DocumentTable columns={part.columns} rows={part.rows} subject={{ ...build, version: state.version }} />
                ) : (
                  <SimpleTable label={part.title} head={part.columns} rows={part.rows} />
                )}
              </div>
            )}

            {history.length > 1 ? (
              <details className="text-callout">
                <summary className="cursor-pointer font-medium text-accent-text">Earlier versions ({history.length})</summary>
                <ul className="mt-2 flex flex-col gap-1.5 text-label-secondary">
                  {history.map((h, i) => (
                    <li key={i}>
                      <span className="font-medium text-label">Version {h.version}</span>, {shortDate(h.at)}: {h.note}
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}

            {live ? null : working === part.id ? (
              <Working>The {agent(part.agent).name} agent is rebuilding it</Working>
            ) : (
              <div className="flex flex-wrap items-center gap-2 border-t border-separator pt-4">
                {ps.status === "drafted" ? (
                  <GatedButton
                    reason={partApprovalBlock(build, state, part.id)}
                    onClick={() => {
                      approvePart(build.id, part.id);
                      showToast(`${part.title} approved`);
                      const next = draftedParts(build, state).find((p) => p.id !== part.id);
                      if (next) setSelected(next.id);
                    }}
                  >
                    Approve this part
                  </GatedButton>
                ) : null}
                <Button variant="secondary" onClick={() => { setNote(""); setTeach(true); setSending(part); }}>
                  Send back with a note
                </Button>
              </div>
            )}
          </div>
        </Section>
        )}
      </div>

      <Modal
        open={sending !== null}
        onClose={() => setSending(null)}
        title={`Send back: ${sending?.title ?? ""}`}
        description={
          Object.keys(state.signedOff).length
            ? "This makes a new version, so the approvals so far will be cleared."
            : "The agent rebuilds it as a new version. You'll check it again here."
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setSending(null)}>Cancel</Button>
            <Button
              disabled={!note.trim()}
              onClick={() => {
                const target = sending!;
                setSending(null);
                run(target.id, () => {
                  sendBackPart(build.id, target.id, note.trim(), teach);
                  showToast("Rebuilt as a new version");
                });
              }}
            >
              Send back
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <TextArea label="What should change?" rows={4} value={note} placeholder="For example: refer 1 claim, not 2, for firms under 3 years old" onChange={(e) => setNote(e.target.value)} />
          <Checkbox
            label="Suggest this as a lesson for next time"
            description="You'll confirm it in the knowledge base before the agents learn it."
            checked={teach}
            onCheckedChange={setTeach}
          />
        </div>
      </Modal>
      <JourneyPreview build={build} version={state.version} open={preview} onClose={() => setPreview(false)} />
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import { CircleCheck, CircleX, RotateCcw, UserRoundSearch, WandSparkles } from "lucide-react";
import { Button } from "@/components/Button";
import { Modal } from "@/components/Modal";
import { TextField } from "@/components/TextField";
import type { Build } from "@/data/types";
import { exampleAnswer, formPages, outcomeOf, type Answers, type FormField, type Outcome } from "@/domain/journey";
import { cn } from "@/lib/cn";
import { longDate } from "@/lib/dates";
import { money, plural } from "@/lib/format";

/** The drafted form, filled in as a broker would, from the first question to binding the policy. */
export function JourneyPreview({ build, version, open, onClose }: { build: Build; version: number; open: boolean; onClose: () => void }) {
  const pages = useMemo(() => formPages(build), [build]);
  const [page, setPage] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [bound, setBound] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const current = pages[page];
  const total = pages.reduce((sum, p) => sum + p.fields.length, 0);
  const left = current?.fields.filter((f) => !answers[f.id]?.trim()).length ?? 0;
  const outcome = current ? null : outcomeOf(build, answers);

  // Each page starts at its first question, not where the last one was scrolled to.
  useEffect(() => {
    // In braces: newer browsers return a promise here, which React would take for a clean-up function.
    void top.current?.scrollIntoView({ block: "start" });
  }, [page]);

  const restart = () => {
    setPage(0);
    setAnswers({});
    setBound(false);
  };
  const go = (to: number) => {
    setBound(false);
    setPage(to);
  };
  const fill = () =>
    setAnswers({ ...Object.fromEntries(current.fields.map((f) => [f.id, exampleAnswer(build, f)])), ...Object.fromEntries(Object.entries(answers).filter(([, v]) => v.trim())) });

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Preview as a broker"
      description={`All ${total} questions from the draft of ${build.name}, version ${version}. Nothing is saved or sent.`}
      footer={
        <>
          <Button variant="secondary" leadingIcon={<RotateCcw aria-hidden />} onClick={restart}>Start again</Button>
          {page > 0 && !bound ? <Button variant="secondary" onClick={() => go(page - 1)}>Back</Button> : null}
          {current ? (
            <Button disabled={left > 0} onClick={() => go(page + 1)}>{page === pages.length - 1 ? "See the result" : "Continue"}</Button>
          ) : outcome?.result === "quote" && !bound ? (
            <Button onClick={() => setBound(true)}>Bind the policy</Button>
          ) : null}
        </>
      }
    >
      <div ref={top} className="rounded-card border border-separator">
        <div className="flex items-center justify-between gap-3 border-b border-separator bg-bg-elevated-2 px-4 py-2.5 text-callout">
          <span className="font-semibold text-label">{current ? current.title : bound ? "Policy bound" : "The result"}</span>
          <span className="text-label-secondary">{current ? `Page ${page + 1} of ${pages.length}` : build.carrier}</span>
        </div>
        <div className="flex min-h-64 flex-col gap-5 p-4 md:p-5">
          {current ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-callout text-label-secondary" aria-live="polite">{left ? `${plural(left, "question")} left on this page` : "This page is complete"}</span>
                {left ? <Button size="sm" variant="secondary" leadingIcon={<WandSparkles aria-hidden />} onClick={fill}>Fill in example answers</Button> : null}
              </div>
              {current.fields.map((f) => (
                <Field key={f.id} field={f} value={answers[f.id] ?? ""} onChange={(v) => setAnswers({ ...answers, [f.id]: v })} />
              ))}
            </>
          ) : outcome ? (
            <Result outcome={outcome} bound={bound} />
          ) : null}
        </div>
      </div>
    </Modal>
  );
}

function Field({ field, value, onChange }: { field: FormField; value: string; onChange: (value: string) => void }) {
  if (field.kind !== "choice")
    return (
      <TextField
        id={`preview-${field.id}`}
        label={field.text}
        type={field.kind}
        min={field.kind === "number" ? 0 : undefined}
        helperText={field.hint}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  return (
    <fieldset>
      <legend className="mb-2 text-callout font-medium text-label">{field.text}</legend>
      <div className="flex flex-wrap gap-2">
        {field.options.map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={value === o}
            onClick={() => onChange(o)}
            className={cn(
              "min-h-10 rounded-control border px-4 text-body",
              value === o ? "border-accent bg-tint-accent font-medium text-accent-text" : "border-separator text-label hover:bg-fill",
            )}
          >
            {o}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

const SAID = {
  decline: { icon: CircleX, tone: "text-red-text", title: "We can't offer a quote" },
  refer: { icon: UserRoundSearch, tone: "text-orange-text", title: "An underwriter will take a look" },
};

function Result({ outcome, bound }: { outcome: Outcome; bound: boolean }) {
  const { result, rules, premium } = outcome;
  const said = result === "quote" ? null : SAID[result];
  return (
    <div className="m-auto flex max-w-md flex-col items-center gap-2 text-center">
      {said ? (
        <>
          <said.icon className={cn("size-9", said.tone)} strokeWidth={1.5} aria-hidden />
          <p className="text-title-3">{said.title}</p>
          <p className="text-body text-label-secondary">
            {result === "refer" ? "The broker gets a referred quote with a reference. " : ""}Decided by {rules.length === 1 ? "this rule" : "these rules"}:
          </p>
          <ul className="flex flex-col gap-1 text-body text-label">
            {rules.map((r) => <li key={r.id}>{r.when} <span className="text-callout text-label-secondary">({r.id})</span></li>)}
          </ul>
        </>
      ) : bound ? (
        <>
          <CircleCheck className="size-9 text-green-text" strokeWidth={1.5} aria-hidden />
          <p className="text-title-3">Policy bound</p>
          <p className="text-body text-label-secondary">On {longDate(new Date().toISOString())}. The schedule and wording go to the broker as PDFs.</p>
        </>
      ) : (
        <>
          <p className="text-body text-label-secondary">Yearly premium, before tax</p>
          <p className="text-large-title tabular">{money(premium)}</p>
          <p className="text-body text-label-secondary">No rule stopped it, so the broker can bind it straight away.</p>
        </>
      )}
      <p className="mt-3 text-footnote text-label-secondary">Example only. Checks that need outside data, such as sanctions lists, aren't run here.</p>
    </div>
  );
}

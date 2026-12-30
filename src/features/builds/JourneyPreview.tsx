import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Check, CircleCheck, CircleX, Download, Eye, FileText, RotateCcw, UserRoundSearch, WandSparkles } from "lucide-react";
import { Button } from "@/components/Button";
import { Modal } from "@/components/Modal";
import { TextField } from "@/components/TextField";
import type { Build } from "@/data/types";
import { documentsSent, exampleAnswer, filledFrom, formPages, outcomeOf, type Answers, type FormField, type FormPage, type Outcome } from "@/domain/journey";
import { documentHtml, downloadDocument } from "@/features/products/documents";
import { cn } from "@/lib/cn";
import { longDate } from "@/lib/dates";
import { money, plural } from "@/lib/format";

/** The drafted form, filled in as a broker would, from the first question to binding the policy. */
export function JourneyPreview({ build, version, open, onClose }: { build: Build; version: number; open: boolean; onClose: () => void }) {
  const pages = useMemo(() => formPages(build), [build]);
  const [page, setPage] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [bound, setBound] = useState(false);
  const [reading, setReading] = useState<string | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const current = pages[page];
  const total = pages.reduce((sum, p) => sum + p.fields.length, 0);
  const leftOn = (p: FormPage) => p.fields.filter((f) => !answers[f.id]?.trim()).length;
  const left = current ? leftOn(current) : 0;
  const leftInAll = pages.reduce((sum, p) => sum + leftOn(p), 0);
  const outcome = current ? null : outcomeOf(build, answers);

  // Each page starts at its first question, not where the last one was scrolled to.
  useEffect(() => {
    // In braces: newer browsers return a promise here, which React would take for a clean-up function.
    void top.current?.scrollIntoView({ block: "start" });
  }, [page]);

  const documents = outcome ? documentsSent(build, bound ? "bound" : outcome.result) : [];
  const subject = { ...build, version };

  const restart = () => {
    setReading(null);
    setPage(0);
    setAnswers({});
    setBound(false);
  };
  const go = (to: number) => {
    setReading(null);
    setBound(false);
    setPage(to);
  };
  /** Keeps anything already answered. */
  const fill = (fields: FormField[]) =>
    setAnswers({ ...Object.fromEntries(fields.map((f) => [f.id, exampleAnswer(build, f)])), ...Object.fromEntries(Object.entries(answers).filter(([, v]) => v.trim())) });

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
            page === pages.length - 1 ? (
              <Button disabled={leftInAll > 0} onClick={() => go(pages.length)}>See the result</Button>
            ) : (
              <Button onClick={() => go(page + 1)}>Continue</Button>
            )
          ) : outcome?.result === "quote" && !bound ? (
            <Button onClick={() => { setReading(null); setBound(true); }}>Bind the policy</Button>
          ) : null}
        </>
      }
    >
      <div ref={top} className="flex flex-col gap-4">
        <nav aria-label="Pages of the form">
          <ol className="flex flex-wrap gap-2">
            {pages.map((p, i) => {
              const n = leftOn(p);
              return (
                <li key={p.title}>
                  <PageButton on={i === page} onClick={() => go(i)} label={`Page ${i + 1}, ${p.title}, ${n ? `${plural(n, "question")} left` : "complete"}`}>
                    {n ? <span className="tabular text-label-secondary">{i + 1}</span> : <Check className="size-4 text-green-text" aria-hidden />} {p.title}
                  </PageButton>
                </li>
              );
            })}
            <li>
              <PageButton on={!current} disabled={leftInAll > 0} onClick={() => go(pages.length)} label={leftInAll ? `Result, ${plural(leftInAll, "question")} left first` : "Result"}>Result</PageButton>
            </li>
          </ol>
        </nav>
        <div className="rounded-card border border-separator">
          <div className="flex items-center justify-between gap-3 border-b border-separator bg-bg-elevated-2 px-4 py-2.5 text-callout">
            <span className="font-semibold text-label">{current ? current.title : reading ?? (bound ? "Policy bound" : "The result")}</span>
            <span className="text-label-secondary">{current ? `Page ${page + 1} of ${pages.length}` : build.carrier}</span>
          </div>
          <div className="flex min-h-64 flex-col gap-5 p-4 md:p-5">
            {current ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-callout text-label-secondary" aria-live="polite">{left ? `${plural(left, "question")} left on this page` : leftInAll ? `This page is complete. ${plural(leftInAll, "question")} left on other pages` : "Every page is complete"}</span>
                  <span className="flex flex-wrap gap-2">
                    {left ? <Button size="sm" variant="secondary" leadingIcon={<WandSparkles aria-hidden />} onClick={() => fill(current.fields)}>Fill in this page</Button> : null}
                    {leftInAll > left ? <Button size="sm" variant="ghost" onClick={() => fill(pages.flatMap((p) => p.fields))}>Fill in every page</Button> : null}
                  </span>
                </div>
                {current.fields.map((f) => (
                  <Field key={f.id} field={f} value={answers[f.id] ?? ""} onChange={(v) => setAnswers({ ...answers, [f.id]: v })} />
                ))}
              </>
            ) : reading ? (
              <>
                <div className="flex flex-wrap justify-between gap-2">
                  <Button size="sm" variant="secondary" leadingIcon={<ArrowLeft aria-hidden />} onClick={() => setReading(null)}>Back to the result</Button>
                  <Button size="sm" variant="ghost" leadingIcon={<Download aria-hidden />} onClick={() => downloadDocument(reading, subject, filledFrom(build, answers))}>Download example</Button>
                </div>
                <iframe title={reading} sandbox="" srcDoc={documentHtml(reading, subject, filledFrom(build, answers))} className="h-[50vh] w-full rounded-control border border-separator bg-white" />
              </>
            ) : outcome ? (
              <>
                <Result outcome={outcome} bound={bound} />
                {documents.length ? (
                  <section className="rounded-control bg-bg-elevated-2 px-3 py-2">
                    <h3 className="py-1 text-callout font-medium text-label">What the broker receives</h3>
                    <ul>
                      {documents.map((name) => (
                        <li key={name} className="flex items-center gap-3 border-t border-separator py-1.5">
                          <FileText className="size-4 shrink-0 text-label-tertiary" strokeWidth={1.5} aria-hidden />
                          <span className="min-w-0 flex-1 text-body text-label">{name}</span>
                          <Button size="sm" variant="ghost" leadingIcon={<Eye aria-hidden />} aria-label={`Open ${name}`} onClick={() => setReading(name)}>Open</Button>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}
              </>
            ) : null}
          </div>
        </div>
      </div>
    </Modal>
  );
}

function PageButton({ on, label, children, ...rest }: { on: boolean; label: string; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-current={on ? "step" : undefined}
      className={cn(
        "inline-flex min-h-9 items-center gap-1.5 rounded-control border px-3 text-callout disabled:cursor-not-allowed disabled:opacity-50",
        on ? "border-accent bg-tint-accent font-medium text-accent-text" : "border-separator text-label enabled:hover:bg-fill",
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

function Field({ field, value, onChange }: { field: FormField; value: string; onChange: (value: string) => void }) {
  if (field.kind !== "choice")
    return (
      <TextField
        id={`preview-${field.id}`}
        label={field.text}
        type={field.kind}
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
          <p className="text-body text-label-secondary">On {longDate(new Date().toISOString())}. On the live product, the broker gets these as PDFs.</p>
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

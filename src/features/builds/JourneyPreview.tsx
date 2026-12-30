import { useState } from "react";
import { CircleCheck, CircleX, RotateCcw, UserRoundSearch } from "lucide-react";
import { Button } from "@/components/Button";
import { Modal } from "@/components/Modal";
import { cn } from "@/lib/cn";
import { longDate } from "@/lib/dates";
import { money } from "@/lib/format";
import type { Build, JourneyOption } from "@/data/types";

/** The broker's journey, drafted from the current definition and clickable from quote to bind. */
export function JourneyPreview({ build, version, open, onClose }: { build: Build; version: number; open: boolean; onClose: () => void }) {
  const { pages, basePremium } = build.journey;
  const [page, setPage] = useState(0);
  const [answers, setAnswers] = useState<Record<string, JourneyOption>>({});
  const [bound, setBound] = useState(false);
  const restart = () => {
    setPage(0);
    setAnswers({});
    setBound(false);
  };
  const given = Object.values(answers);
  const stop = given.find((a) => a.outcome === "decline") ?? given.find((a) => a.outcome === "refer");
  const premium = given.reduce((sum, a) => sum * (a.factor ?? 1), basePremium);
  const current = pages[page];
  const complete = current?.questions.every((q) => answers[q.id]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Broker journey prototype"
      description={`${build.name}, version ${version}. Click through it as a broker would. Prices are examples.`}
      footer={
        <>
          <Button variant="secondary" leadingIcon={<RotateCcw aria-hidden />} onClick={restart}>
            Start again
          </Button>
          {current ? (
            <>
              {page > 0 ? <Button variant="secondary" onClick={() => setPage(page - 1)}>Back</Button> : null}
              <Button disabled={!complete} onClick={() => setPage(page + 1)}>
                {page === pages.length - 1 ? "Get a quote" : "Continue"}
              </Button>
            </>
          ) : !stop && !bound ? (
            <Button onClick={() => setBound(true)}>Bind the policy</Button>
          ) : null}
        </>
      }
    >
      <div className="rounded-card border border-separator">
        <div className="flex items-center justify-between gap-3 border-b border-separator bg-bg-elevated-2 px-4 py-2.5 text-callout">
          <span className="font-semibold text-label">{current ? current.title : bound ? "Policy bound" : "Your quote"}</span>
          <span className="text-label-secondary">{current ? `Page ${page + 1} of ${pages.length}` : build.carrier}</span>
        </div>
        <div className="flex min-h-64 flex-col gap-5 p-4 md:p-5">
          {current ? (
            current.questions.map((q) => (
              <fieldset key={q.id}>
                <legend className="mb-2 text-headline text-label">{q.text}</legend>
                <div className="flex flex-wrap gap-2">
                  {q.options.map((o) => {
                    const on = answers[q.id]?.label === o.label;
                    return (
                      <button
                        key={o.label}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setAnswers({ ...answers, [q.id]: o })}
                        className={cn(
                          "min-h-10 rounded-control border px-4 text-body",
                          on ? "border-accent bg-tint-accent font-medium text-accent-text" : "border-separator text-label hover:bg-fill",
                        )}
                      >
                        {o.label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            ))
          ) : (
            <div className="m-auto flex max-w-sm flex-col items-center gap-2 text-center">
              {stop?.outcome === "decline" ? (
                <>
                  <CircleX className="size-9 text-red-text" strokeWidth={1.5} aria-hidden />
                  <p className="text-title-3">We can't offer a quote</p>
                  <p className="text-body text-label-secondary">{stop.reason}</p>
                </>
              ) : stop ? (
                <>
                  <UserRoundSearch className="size-9 text-orange-text" strokeWidth={1.5} aria-hidden />
                  <p className="text-title-3">An underwriter will take a look</p>
                  <p className="text-body text-label-secondary">{stop.reason} The broker gets a referred quote with a reference.</p>
                </>
              ) : bound ? (
                <>
                  <CircleCheck className="size-9 text-green-text" strokeWidth={1.5} aria-hidden />
                  <p className="text-title-3">Cover starts today</p>
                  <p className="text-body text-label-secondary">
                    From {longDate(new Date().toISOString())}. The schedule and wording go to the broker as PDFs.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-body text-label-secondary">Yearly premium</p>
                  <p className="text-large-title tabular">{money(premium)}</p>
                  <p className="text-callout text-label-secondary">
                    {given.map((a) => a.label).join(" · ")}
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

import { ArrowLeft, ArrowRight, CircleCheck, CircleDashed, Clock, Hand, Lock } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { AgentTag } from "@/components/Parts";
import { Stepper } from "@/components/Stepper";
import type { Guide } from "@/domain/guide";
import { cn } from "@/lib/cn";

/** The top of every workspace: where it is, what this step is for, what finishes it, where to go. */
export function GuideCard({ guide }: { guide: Guide }) {
  const { steps, index, status, go, finished } = guide;
  const step = steps[index];
  const Icon = status === "you" ? Hand : status === "waiting" ? Clock : status === "done" ? CircleCheck : CircleDashed;
  return (
    <Card padded={false} className="overflow-hidden">
      <div className="px-2 pt-2 md:px-3 md:pt-3">
        <Stepper steps={steps} viewing={step.key} />
      </div>
      <div className="flex flex-col gap-1 px-4 pb-4 pt-3 md:px-5">
        <h2 className="text-title-3 text-label">
          <span className="font-medium text-label-secondary">Step {index + 1} of {steps.length}: </span>
          {step.label}
        </h2>
        <p className="max-w-3xl text-body text-label-secondary">{guide.about}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-footnote text-label-secondary">
          <span>Working on this step:</span>
          {guide.agents.map((id) => <AgentTag key={id} id={id} />)}
        </p>
      </div>
      <div
        className={cn(
          "flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-separator px-4 py-4 md:px-5",
          status === "you" && "bg-tint-accent",
          status === "done" && "bg-tint-green",
        )}
      >
        <div className="flex min-w-0 flex-1 basis-72 items-start gap-3">
          <Icon
            className={cn("mt-0.5 size-5 shrink-0", status === "you" ? "text-accent-text" : status === "done" ? "text-green-text" : "text-waiting-text")}
            aria-hidden
          />
          <div className="flex min-w-0 flex-col">
            {status === "you" ? <span className="text-footnote font-semibold text-accent-text">Needs you</span> : null}
            <span className="text-headline text-label">{guide.headline}</span>
            {guide.detail ? <span className="text-callout text-label-secondary">{guide.detail}</span> : null}
          </div>
        </div>
        {finished ? null : (
          <ul className="flex flex-col gap-1" aria-label="What finishes this step">
            {guide.tasks.map((t) => (
              <li key={t.label} className="flex items-center gap-2 text-callout">
                {t.done ? (
                  <CircleCheck className="size-4 shrink-0 text-green-text" aria-label="Done" />
                ) : (
                  <CircleDashed className="size-4 shrink-0 text-label-secondary" aria-label="To do" />
                )}
                <span className={t.done ? "text-label-secondary" : "font-medium text-label"}>{t.label}</span>
                {t.note ? <span className="text-label-secondary">{t.note}</span> : null}
              </li>
            ))}
          </ul>
        )}
        {go ? (
          <Button asChild className="max-w-full">
            <Link to={go.to}>
              <span className="truncate">{go.label}</span> <ArrowRight aria-hidden />
            </Link>
          </Button>
        ) : null}
      </div>
    </Card>
  );
}

/** The bottom of every step, so nobody has to scroll back up to carry on. */
export function StepFooter({ guide }: { guide: Guide }) {
  const { previous, next, status } = guide;
  if (guide.finished) return null;
  // Collecting and checking overlap, so looking ahead from the first step is useful. After that, each step
  // needs the one before it finished. The steps at the top can still be opened to look.
  const left = guide.index > 0 && status !== "done" ? guide.tasks.find((t) => !t.done) : undefined;
  // Once the step is done, this and the button at the top go to the same place.
  const onward = status === "done" ? guide.go : next && { label: `Look ahead to ${next.label}`, to: next.to };
  return (
    <nav aria-label="Previous and next step" className="flex flex-wrap items-center justify-between gap-3 border-t border-separator pt-5">
      {previous ? (
        <Button variant="ghost" asChild>
          <Link to={previous.to}>
            <ArrowLeft aria-hidden /> Back to {previous.label}
          </Link>
        </Button>
      ) : (
        <span />
      )}
      {left && next ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="inline-flex items-center gap-1.5 text-footnote text-label-secondary">
            <Lock className="size-3.5 shrink-0" aria-hidden /> To finish first: {left.label.charAt(0).toLowerCase() + left.label.slice(1)}{left.note ? ` (${left.note})` : ""}
          </span>
          <Button disabled>Continue to {next.label} <ArrowRight aria-hidden /></Button>
        </div>
      ) : onward ? (
        <Button variant={status === "done" ? "primary" : "secondary"} className="max-w-full" asChild>
          <Link to={onward.to}>
            <span className="truncate">{onward.label}</span> <ArrowRight aria-hidden />
          </Link>
        </Button>
      ) : null}
    </nav>
  );
}

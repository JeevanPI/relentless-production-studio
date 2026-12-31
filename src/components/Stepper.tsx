import { Check, Clock } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { StepStatus } from "@/domain/guide";
import { cn } from "@/lib/cn";

export interface StepItem {
  key: string;
  label: string;
  status: StepStatus;
  /** Replaces the words under the label. */
  note?: string;
  to?: string;
  onClick?: () => void;
}

const WORDS: Record<StepStatus, string> = { you: "Needs you", waiting: "Awaiting reply", done: "Done", later: "Not yet" };

const CIRCLE: Record<StepStatus, string> = {
  you: "bg-accent-fill text-on-accent",
  waiting: "bg-bg-elevated text-waiting-text ring-1 ring-inset ring-waiting",
  done: "bg-green text-white",
  later: "bg-bg-elevated text-label-secondary ring-1 ring-inset ring-control-border",
};

/**
 * The one step tracker, used wherever something happens in order: a new product, a change, an
 * interview, creating a product. Labels are hidden on phones, where the heading below says which
 * step is open.
 */
export function Stepper({ steps, viewing, label = "Steps" }: { steps: StepItem[]; viewing: string; label?: string }) {
  return (
    <nav aria-label={label}>
      <ol className="flex">
        {steps.map((step, i) => {
          const open = step.key === viewing;
          // Three names fit on a phone; five or six don't.
          const hide = steps.length > 3 && "sr-only md:not-sr-only";
          const words = step.note ?? WORDS[step.status];
          const classes = cn(
            "group flex w-full flex-col items-center gap-1.5 rounded-control px-1 py-2 text-center",
            (step.to || step.onClick) && "hover:bg-fill",
            open && "bg-tint-accent hover:bg-tint-accent",
          );
          const body: ReactNode = (
            <>
              <span
                aria-hidden
                className={cn("relative z-10 flex size-7 items-center justify-center rounded-full text-callout font-semibold tabular", CIRCLE[step.status])}
              >
                {step.status === "done" ? <Check className="size-4" strokeWidth={3} /> : step.status === "waiting" ? <Clock className="size-4" /> : i + 1}
              </span>
              <span className="sr-only">{i + 1}. </span>
              <span className={cn("text-callout text-label", hide, open ? "font-semibold" : "font-medium")}>{step.label}</span>
              <span className={cn("text-footnote", hide, step.status === "you" ? "font-semibold text-accent-text" : "text-label-secondary")}>{words}</span>
            </>
          );
          return (
            <li key={step.key} className="relative min-w-0 flex-1">
              {i ? (
                <span
                  aria-hidden
                  className={cn("absolute right-1/2 top-[1.3125rem] mr-4 h-0.5 w-[calc(100%-2rem)]", steps[i - 1].status === "done" ? "bg-green" : "bg-separator")}
                />
              ) : null}
              {step.to ? (
                <Link to={step.to} aria-current={open ? "step" : undefined} className={classes}>
                  {body}
                </Link>
              ) : step.onClick ? (
                <button type="button" onClick={step.onClick} aria-current={open ? "step" : undefined} className={classes}>
                  {body}
                </button>
              ) : (
                <span aria-current={open ? "step" : undefined} className={classes}>
                  {body}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

const BAR: Record<StepStatus, string> = { done: "bg-green", you: "bg-accent", waiting: "bg-waiting", later: "bg-separator" };

/** The same steps as small bars, for lists. */
export function StepBars({ steps }: { steps: { key: string; status: StepStatus }[] }) {
  const done = steps.filter((s) => s.status === "done").length;
  return (
    <span className="flex gap-1" role="img" aria-label={`${done} of ${steps.length} steps done`}>
      {steps.map((s) => (
        <span key={s.key} className={cn("h-1.5 flex-1 rounded-full", BAR[s.status])} />
      ))}
    </span>
  );
}

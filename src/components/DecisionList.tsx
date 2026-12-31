import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

export interface Decision {
  id: string;
  title: ReactNode;
  /** A pill on the right of the title. */
  tag?: ReactNode;
  body: ReactNode;
  /** With someone else, so it isn't opened first. */
  parked?: boolean;
}

/** Open decisions, one at a time: the first is open, and settling it opens the next. */
export function DecisionList({ items }: { items: Decision[] }) {
  // `undefined` follows the first one that needs an answer; `null` is everything closed.
  const [chosen, setChosen] = useState<string | null | undefined>(undefined);
  const first = items.find((i) => !i.parked)?.id;
  const open = chosen === null ? null : items.some((i) => i.id === chosen) ? chosen : first;
  return (
    <ul>
      {items.map((item, i) => {
        const isOpen = item.id === open;
        return (
          <li key={item.id} className={cn("border-b border-separator last:border-0", isOpen && "shadow-turn")}>
            <h3>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setChosen(isOpen ? null : item.id)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-fill md:px-5"
              >
                <span className="w-5 shrink-0 text-callout text-label-secondary tabular">{i + 1}.</span>
                <span className="flex min-w-0 flex-1 flex-col items-start gap-1.5 sm:flex-row sm:items-center sm:gap-3">
                  <span className={cn("min-w-0 flex-1 text-body text-label", isOpen ? "font-semibold" : "font-medium")}>{item.title}</span>
                  {item.tag}
                </span>
                <ChevronDown className={cn("size-4 shrink-0 text-label-secondary transition-transform", isOpen && "rotate-180")} aria-hidden />
              </button>
            </h3>
            {isOpen ? <div className="flex flex-col gap-3 px-4 pb-5 md:pl-[3.25rem] md:pr-5">{item.body}</div> : null}
          </li>
        );
      })}
    </ul>
  );
}

/** Finished things, folded away under a count. */
export function Finished({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="group border-t border-separator first:border-0">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-callout font-medium text-label-secondary hover:bg-fill md:px-5 [&::-webkit-details-marker]:hidden">
        <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden /> {label}
      </summary>
      <div className="border-t border-separator">{children}</div>
    </details>
  );
}

import { ArrowRight, CircleHelp, FileText, FlaskConical, Lightbulb, Mail, Rocket, Stamp, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { AgentTag } from "@/components/Parts";
import type { InboxItem, InboxKind } from "@/domain/studio";
import { cn } from "@/lib/cn";

const ICONS: Record<InboxKind, LucideIcon> = {
  decision: CircleHelp,
  approval: Stamp,
  test: FlaskConical,
  document: FileText,
  release: Rocket,
  suggestion: Lightbulb,
  chase: Mail,
};

export function InboxRow({ item }: { item: InboxItem }) {
  const Icon = ICONS[item.kind];
  const urgent = item.priority <= 0;
  return (
    <li className="border-b border-separator last:border-0">
      <Link to={item.to} className="group flex items-center gap-3 px-4 py-3 hover:bg-fill md:px-5">
        <span
          aria-hidden
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-full",
            urgent || item.kind === "test" ? "bg-tint-red text-red-text" : "bg-tint-accent text-accent-text",
          )}
        >
          <Icon className="size-4" strokeWidth={1.75} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-body font-medium text-label">
            {item.title}
            {urgent ? <span className="ml-2 text-footnote font-semibold text-red-text">Affects live products</span> : null}
          </span>
          <span className="truncate text-callout text-label-secondary">{item.workName}</span>
          <AgentTag id={item.agent} />
        </span>
        <span className="hidden shrink-0 items-center gap-1 text-callout font-medium text-accent-text sm:inline-flex">
          {item.action}
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </span>
      </Link>
    </li>
  );
}

import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Binoculars,
  ClipboardList,
  FileText,
  FlaskConical,
  Hammer,
  LoaderCircle,
  Lock,
  Route,
  ScanSearch,
  type LucideIcon,
} from "lucide-react";
import { Button, type ButtonProps } from "@/components/Button";
import { Card } from "@/components/Card";
import { agent } from "@/data/people";
import type { AgentId } from "@/data/types";
import { cn } from "@/lib/cn";

/** Pieces shared by every Product Studio screen. */

export function Page({
  title,
  intro,
  actions,
  back,
  children,
  narrow,
}: {
  title: ReactNode;
  intro?: ReactNode;
  actions?: ReactNode;
  back?: { to: string; label: string };
  children: ReactNode;
  narrow?: boolean;
}) {
  return (
    <div className={cn("mx-auto flex w-full flex-col gap-6", narrow ? "max-w-[880px]" : "max-w-[1320px]")}>
      <header className="flex flex-col gap-3">
        {back ? (
          <Link
            to={back.to}
            className="inline-flex w-fit items-center gap-1.5 text-callout font-medium text-label-secondary hover:text-label"
          >
            <ArrowLeft className="size-4" aria-hidden /> {back.label}
          </Link>
        ) : null}
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-title-1 text-label">{title}</h1>
            {intro ? <div className="max-w-2xl text-body text-label-secondary">{intro}</div> : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      </header>
      {children}
    </div>
  );
}

export function Section({
  title,
  hint,
  action,
  children,
  className,
  flush,
  id,
}: {
  title: ReactNode;
  hint?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Rows run edge to edge, with their own padding. */
  flush?: boolean;
  id?: string;
}) {
  return (
    <Card padded={false} className={cn("flex min-w-0 flex-col", className)} id={id}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 pb-3 pt-4 md:px-5">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="text-title-3 text-label">{title}</h2>
          {hint ? <p className="text-callout text-label-secondary">{hint}</p> : null}
        </div>
        {action}
      </div>
      <div className={cn("min-w-0", flush ? "border-t border-separator" : "px-4 pb-4 md:px-5 md:pb-5")}>
        {children}
      </div>
    </Card>
  );
}

const AGENT_ICONS: Record<AgentId, LucideIcon> = {
  planner: ClipboardList,
  analyst: ScanSearch,
  journey: Route,
  builder: Hammer,
  test: FlaskConical,
  writer: FileText,
  watch: Binoculars,
};

export function AgentIcon({ id, className }: { id: AgentId; className?: string }) {
  const Icon = AGENT_ICONS[id];
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-tint-indigo text-indigo-text",
        className,
      )}
    >
      <Icon className="size-4" strokeWidth={1.75} />
    </span>
  );
}

export function AgentTag({ id }: { id: AgentId }) {
  const Icon = AGENT_ICONS[id];
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-footnote font-medium text-indigo-text">
      <Icon className="size-3.5" strokeWidth={2} aria-hidden /> {agent(id).name} agent
    </span>
  );
}

/** A button that says, in words next to it, why it can't be pressed yet. */
export function GatedButton({
  reason,
  children,
  ...rest
}: ButtonProps & { reason: string | null }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <Button {...rest} disabled={Boolean(reason) || rest.disabled}>
        {children}
      </Button>
      {reason ? (
        <span className="inline-flex items-center gap-1.5 text-footnote text-label-secondary">
          <Lock className="size-3.5 shrink-0" aria-hidden /> {reason}
        </span>
      ) : null}
    </div>
  );
}

export function Working({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="flex items-center gap-2 text-callout text-indigo-text">
      <LoaderCircle className="size-4 animate-spin" aria-hidden /> {children}
    </p>
  );
}

export function Facts({ items, className }: { items: [string, ReactNode][]; className?: string }) {
  return (
    <dl className={cn("grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3", className)}>
      {items.map(([label, value]) => (
        <div key={label} className="flex min-w-0 flex-col gap-0.5">
          <dt className="text-footnote text-label-secondary">{label}</dt>
          <dd className="text-body font-medium text-label">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A plain table inside a card, scrolling sideways on its own when it has to. */
export function SimpleTable({
  head,
  rows,
  label,
  minWidth = 560,
}: {
  head: ReactNode[];
  rows: ReactNode[][];
  label: string;
  minWidth?: number;
}) {
  return (
    <div className="overflow-x-auto" role="region" aria-label={label} tabIndex={0}>
      <table className="w-full border-collapse text-left text-callout" style={{ minWidth }}>
        <thead>
          <tr className="border-b border-separator text-footnote text-label-secondary">
            {head.map((cell, i) => (
              <th key={i} scope="col" className="px-4 py-2 font-medium md:first:pl-5 md:last:pr-5">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-separator last:border-0">
              {row.map((cell, j) => (
                <td key={j} className="px-4 py-3 align-top text-label md:first:pl-5 md:last:pr-5">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CodeBlock({ code }: { code: string }) {
  return (
    <pre
      tabIndex={0}
      className="overflow-x-auto rounded-control bg-hero p-4 font-mono text-[0.75rem] leading-5 text-hero-label"
    >
      <code>{code}</code>
    </pre>
  );
}

export function Chip({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "accent" | "indigo" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-footnote font-medium",
        tone === "plain" && "bg-tint-gray text-label-secondary",
        tone === "accent" && "bg-tint-accent text-accent-text",
        tone === "indigo" && "bg-tint-indigo text-indigo-text",
      )}
    >
      {children}
    </span>
  );
}

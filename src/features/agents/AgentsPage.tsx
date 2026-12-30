import { useState } from "react";
import { Lock } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { EventRow } from "@/components/EventRow";
import { Inspector } from "@/components/Overlay";
import { AgentIcon, Chip, Page, Section } from "@/components/Parts";
import { GUARDRAILS } from "@/data/knowledge";
import { AGENTS } from "@/data/people";
import type { Agent } from "@/data/types";
import { inbox } from "@/domain/studio";
import { ago } from "@/lib/dates";
import { plural } from "@/lib/format";
import { useStudio } from "@/store/studio";

export function AgentsPage() {
  const studio = useStudio();
  const [open, setOpen] = useState<Agent | null>(null);
  const todo = inbox(studio);
  const actionsOf = (id: string) => studio.events.filter((e) => e.agent === id).sort((a, b) => b.at.localeCompare(a.at));
  const history = open ? actionsOf(open.id) : [];
  return (
    <Page title="Your AI team" intro="Seven agents do the work a full product team used to do. You give them information, and approve what they produce.">
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {AGENTS.map((a) => {
          const last = actionsOf(a.id)[0];
          const needs = todo.filter((i) => i.agent === a.id);
          return (
            <li key={a.id}>
              <Card className="flex h-full flex-col gap-3">
                <div className="flex items-center gap-3">
                  <AgentIcon id={a.id} className="size-10" />
                  <div>
                    <h2 className="text-title-3 text-label">{a.name}</h2>
                    <p className="text-callout font-medium text-indigo-text">Replaces: {a.replaces}</p>
                  </div>
                </div>
                <p className="text-body text-label">{a.job}</p>
                <div className="mt-auto flex flex-col gap-3 border-t border-separator pt-3">
                  <p className="text-callout text-label-secondary">{last ? <>Last: {last.text} · {ago(last.at)}</> : "Nothing yet"}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    {needs.length ? (
                      <Button size="sm" variant="tinted" asChild>
                        <Link to={needs.length === 1 ? needs[0].to : `/inbox?agent=${a.id}`}>{plural(needs.length, "thing needs", "things need")} you</Link>
                      </Button>
                    ) : null}
                    <Button size="sm" variant="secondary" onClick={() => setOpen(a)} aria-label={`What the ${a.name} agent did`}>What it did</Button>
                  </div>
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
      <Section title="Guardrails" hint="What no agent can do. These can't be switched off.">
        <ul className="grid gap-x-8 gap-y-5 md:grid-cols-2">
          {GUARDRAILS.map((g) => (
            <li key={g.title} className="flex gap-3">
              <Lock className="mt-0.5 size-4 shrink-0 text-green-text" aria-label="Always on" />
              <span className="flex flex-col">
                <span className="text-headline text-label">{g.title}</span>
                <span className="text-callout text-label-secondary">{g.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </Section>
      <Inspector open={open !== null} onOpenChange={(o) => { if (!o) setOpen(null); }} title={open ? `${open.name} agent` : ""}>
        {open ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <h3 className="text-headline text-label">Works from</h3>
              <span className="flex flex-wrap gap-1.5">{open.knows.map((k) => <Chip key={k}>{k}</Chip>)}</span>
            </div>
            <h3 className="text-headline text-label">What it read and changed</h3>
            {history.length ? (
              <ul className="-mx-5 border-t border-separator">{history.slice(0, 30).map((e) => <EventRow key={e.id} event={e} />)}</ul>
            ) : (
              <EmptyState title="Nothing yet" />
            )}
            <Button asChild variant="secondary" size="sm" className="self-start">
              <Link to={`/audit?who=${encodeURIComponent(`${open.name} agent`)}`}>Open in the audit trail</Link>
            </Button>
          </div>
        ) : null}
      </Inspector>
    </Page>
  );
}

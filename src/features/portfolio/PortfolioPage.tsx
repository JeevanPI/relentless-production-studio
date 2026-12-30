import { useState } from "react";
import { Download } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@/components/Button";
import { SegmentedControl } from "@/components/Choice";
import { DataTable } from "@/components/Content";
import { EmptyState } from "@/components/EmptyState";
import { Page, Section } from "@/components/Parts";
import { StatusPill } from "@/components/StatusPill";
import { Tabs } from "@/components/Tabs";
import { PAST_LAUNCHES } from "@/data/knowledge";
import { partyLabel, partyName } from "@/data/people";
import {
  allBuilds,
  allChanges,
  buildDay,
  buildPath,
  buildPill,
  changePath,
  changePill,
  expectedLive,
  nextStep,
  followUpsByPerson,
  type Pill,
} from "@/domain/studio";
import { addDays, daysUntil, longDate, shortDate } from "@/lib/dates";
import { cn } from "@/lib/cn";
import { plural } from "@/lib/format";
import { useStudio } from "@/store/studio";
import { FollowUpSummary } from "@/features/follow-ups/FollowUps";
import { downloadProgress } from "@/features/portfolio/progressReport";
import { ProgressList } from "@/features/portfolio/ProgressList";
import { TimeChart } from "@/features/portfolio/TimeChart";

interface Row {
  id: string;
  name: string;
  kind: "New product" | "Change";
  to: string;
  start: string;
  end: string;
  dated: boolean;
  done: boolean;
  pill: Pill;
  next: string;
}

const FROM = -21;
const SPAN = 42;

export function PortfolioPage() {
  const studio = useStudio();
  const [params, setParams] = useSearchParams();
  const [kind, setKind] = useState<"all" | "New product" | "Change">("all");
  const builds = allBuilds(studio);
  const changes = allChanges(studio);
  const people = followUpsByPerson(studio);

  const says = (work: Parameters<typeof nextStep>[1]) => {
    const { mine, waiting: others } = nextStep(studio, work);
    return mine?.title ?? (others[0] ? `Awaiting reply from ${partyName(others[0].party)}` : "On track");
  };
  const rows: Row[] = [
    ...builds.map((b): Row => {
      const s = studio.builds[b.id];
      return { id: b.id, name: b.name, kind: "New product", to: buildPath(b.id), start: b.startedAt, end: expectedLive(b, s), dated: Boolean(s.releaseDate || s.liveAt), done: Boolean(s.liveAt), pill: buildPill(b, s), next: s.liveAt ? "Live" : says({ build: b }) };
    }),
    ...changes.map((c): Row => {
      const s = studio.changes[c.id];
      const latest = Math.max(7, ...c.tasks.map((t) => t.dueInDays));
      return { id: c.id, name: `${c.ref} · ${c.title}`, kind: "Change", to: changePath(c.id), start: c.raisedAt, end: s.releasedAt ?? s.releaseDate ?? addDays(c.raisedAt, latest), dated: Boolean(s.releaseDate || s.releasedAt), done: Boolean(s.releasedAt), pill: changePill(studio, c), next: s.releasedAt ? "Released" : says({ change: c }) };
    }),
  ].filter((r) => kind === "all" || r.kind === kind);

  const ready = changes
    .filter((c) => !studio.changes[c.id].releasedAt)
    .flatMap((c) => c.tasks.filter((t) => t.kind !== "approval").map((t) => ({ ...t, change: c, done: studio.changes[c.id].tasks[t.id] })));
  const past = Math.round(PAST_LAUNCHES.reduce((n, p) => n + p.days, 0) / PAST_LAUNCHES.length);

  return (
    <Page title="Progress reports" intro="Every new product and change: where it is, what it needs, and where the time goes.">
      <Tabs
        label="Progress reports"
        value={params.get("tab") ?? "work"}
        onValueChange={(tab) => setParams({ tab }, { replace: true })}
        tabs={[
          {
            value: "work",
            label: "All work",
            content: (
              <div className="flex flex-col gap-6">
                <SegmentedControl
                  label="Show"
                  className="self-start"
                  value={kind}
                  onValueChange={setKind}
                  options={[{ value: "all", label: "All" }, { value: "New product", label: "New products" }, { value: "Change", label: "Changes" }]}
                />
                <Timeline rows={rows} />
                <DataTable
                  caption="All work"
                  rows={rows}
                  rowKey={(r) => r.id}
                  empty={<EmptyState title="No work in progress" />}
                  columns={[
                    { key: "name", header: "Work", cell: (r) => <span className="flex flex-col"><Link to={r.to} className="font-semibold text-accent-text hover:underline">{r.name}</Link><span className="text-footnote text-label-secondary">{r.kind}</span></span> },
                    { key: "next", header: "What's next", hideBelow: "md", cell: (r) => r.next },
                    { key: "date", header: "Expected live", hideBelow: "md", cell: (r) => <span className="whitespace-nowrap">{longDate(r.end)}</span> },
                    { key: "status", header: "Where it is", cell: (r) => <StatusPill status={r.pill.label} tone={r.pill.tone} label={r.pill.label} /> },
                  ]}
                />
                {people.length ? <Section title="People to follow up" flush><FollowUpSummary people={people} /></Section> : null}
              </div>
            ),
          },
          {
            value: "time",
            label: "Time",
            content: (
              <div className="grid items-start gap-6 lg:grid-cols-2">
                <Section title="From brief to live" hint="Target: 14 days">
                  <div className="flex flex-col gap-5">
                    <p className="text-body text-label">Launches before Product Studio took <span className="font-semibold">{past} days</span> on average.</p>
                    <DayBars
                      rows={[
                        ...PAST_LAUNCHES.map((p) => ({ name: p.name, days: p.days, note: "" })),
                        ...builds.map((b) => ({ name: b.name, days: buildDay(b, studio.builds[b.id]), note: studio.builds[b.id].liveAt ? "" : " so far" })),
                      ]}
                    />
                    <p className="text-footnote text-label-secondary">Counted from the brief to the first day it can trade. To confirm with the client.</p>
                  </div>
                </Section>
                <Section title="Time per step" hint="Average for new products in Product Studio"><TimeChart builds={builds} /></Section>
              </div>
            ),
          },
          {
            value: "people",
            label: "Training and process",
            content: (
              <Section title="To arrange before each release" hint="A release is held until these are done." flush>
                {ready.length ? (
                  <ul>
                    {ready.map((t) => {
                      const due = addDays(t.change.raisedAt, t.dueInDays);
                      const late = !t.done && daysUntil(due) < 0;
                      return (
                        <li key={t.change.id + t.id} className="border-b border-separator last:border-0">
                          <Link to={changePath(t.change.id, "plan")} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-fill md:px-5">
                            <span className="flex min-w-0 flex-1 basis-60 flex-col">
                              <span className="text-body text-label">{t.text}</span>
                              <span className="text-footnote text-label-secondary">{partyLabel(t.owner)} · {t.change.ref} · due {shortDate(due)}</span>
                            </span>
                            <StatusPill status="t" tone={t.done ? "success" : late ? "danger" : "neutral"} label={t.done ? "Done" : late ? "Late" : t.kind === "training" ? "Training" : "To do"} />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <EmptyState title="Nothing needs training or a new process" />
                )}
              </Section>
            ),
          },
          {
            value: "progress",
            label: "Report to share",
            content: (
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="min-w-0 flex-1 basis-72 text-body text-label-secondary">A plain summary for anyone who asks how things are going. Download it and send it yourself.</p>
                  <Button leadingIcon={<Download aria-hidden />} onClick={() => downloadProgress(studio)}>Download report</Button>
                </div>
                <ProgressList />
              </div>
            ),
          },
        ]}
      />
    </Page>
  );
}

function DayBars({ rows }: { rows: { name: string; days: number; note: string }[] }) {
  const max = Math.max(...rows.map((r) => r.days));
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.name} title={`${r.name}: ${plural(r.days, "day")}${r.note}`} className="flex flex-col gap-1 text-callout">
          <span className="flex justify-between gap-3">
            <span className="min-w-0 truncate text-label">{r.name}</span>
            <span className="shrink-0 tabular text-label-secondary">{plural(r.days, "day")}{r.note}</span>
          </span>
          <span className="h-2" aria-hidden>
            <span className="block h-full min-w-1 rounded-r-[4px] bg-[#2a78d6]" style={{ width: `${(r.days / max) * 100}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

function Timeline({ rows }: { rows: Row[] }) {
  const at = (iso: string) => Math.min(100, Math.max(0, ((daysUntil(iso) - FROM) / SPAN) * 100));
  const now = new Date().toISOString();
  const weeks = Array.from({ length: 6 }, (_, i) => addDays(now, FROM + i * 7));
  return (
    <Section title="Timeline" hint="Three weeks back, three weeks ahead" flush>
      <div className="overflow-x-auto" role="region" aria-label="Timeline" tabIndex={0}>
        <div className="grid min-w-[720px] grid-cols-[14rem_minmax(0,1fr)] px-4 py-4 md:px-5">
          <span />
          <div className="relative h-6 text-footnote text-label-secondary">
            {weeks.map((w) => <span key={w} className="absolute" style={{ left: `${at(w)}%` }}>{shortDate(w)}</span>)}
          </div>
          {rows.map((r) => {
            const left = at(r.start);
            const width = Math.max(2, at(r.end) - left);
            const late = !r.done && daysUntil(r.end) < 0;
            return (
              <div key={r.id} className="contents">
                <Link to={r.to} className="truncate border-t border-separator py-2.5 pr-3 text-callout text-label hover:underline">{r.name}</Link>
                <div className="relative border-t border-separator">
                  <span className="absolute inset-y-0 w-px bg-red" style={{ left: `${at(now)}%` }} aria-hidden />
                  <span
                    title={`${r.name}: ${shortDate(r.start)} to ${shortDate(r.end)}`}
                    className={cn(
                      "absolute top-1/2 h-4 -translate-y-1/2 rounded-full",
                      r.done ? "bg-green" : late ? "bg-orange" : r.dated ? "bg-accent" : "border border-accent bg-tint-accent",
                    )}
                    style={{ left: `${left}%`, width: `${width}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-2 border-t border-separator px-4 py-3 text-footnote text-label-secondary md:px-5">
        {[
          ["border border-accent bg-tint-accent", "Target date"],
          ["bg-accent", "Date set"],
          ["bg-orange", "Past its date"],
          ["bg-green", "Released"],
        ].map(([style, label]) => (
          <li key={label} className="flex items-center gap-2"><span className={cn("h-3 w-6 rounded-full", style)} aria-hidden />{label}</li>
        ))}
        <li className="flex items-center gap-2"><span className="h-3 w-px bg-red" aria-hidden />Today</li>
      </ul>
    </Section>
  );
}

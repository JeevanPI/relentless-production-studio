import { useState } from "react";
import { Download, ScrollText } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { EventRow, eventWho } from "@/components/EventRow";
import { Page } from "@/components/Parts";
import { Select } from "@/components/Select";
import { TextField } from "@/components/TextField";
import type { EventKind } from "@/data/types";
import { allBuilds, allChanges } from "@/domain/studio";
import { csv, download } from "@/lib/download";
import { inputDate } from "@/lib/dates";
import { plural } from "@/lib/format";
import { useStudio } from "@/store/studio";

const KINDS: Record<EventKind, string> = {
  decision: "Decisions",
  approval: "Approvals",
  rebuild: "Rebuilds",
  test: "Tests",
  document: "Documents",
  question: "Questions",
  release: "Releases",
  setup: "Set-up",
};
const PAGE = 40;

export function AuditPage() {
  const studio = useStudio();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);
  const get = (key: string) => params.get(key) ?? "";
  const put = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
    setShown(PAGE);
  };
  const work = [
    ...allBuilds(studio).map((b) => ({ value: b.id, label: b.name })),
    ...allChanges(studio).map((c) => ({ value: c.id, label: `${c.ref} · ${c.title}` })),
  ];
  const nameOf = (id?: string) => work.find((w) => w.value === id)?.label;
  const events = [...studio.events].sort((a, b) => b.at.localeCompare(a.at));
  const rows = events.filter(
    (e) =>
      (!get("kind") || e.kind === get("kind")) &&
      (!get("who") || eventWho(e) === get("who")) &&
      (!get("work") || e.workId === get("work")) &&
      `${e.text} ${eventWho(e)}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const exportCsv = () =>
    download(
      `audit-trail-${inputDate(new Date().toISOString())}.csv`,
      csv([
        ["When", "Who", "Type", "What", "Work", "Read", "Changed"],
        ...rows.map((e) => [new Date(e.at).toISOString(), eventWho(e), KINDS[e.kind], e.text, nameOf(e.workId) ?? "", e.read?.join("; ") ?? "", e.changed?.join("; ") ?? ""]),
      ]),
      "text/csv",
    );

  return (
    <Page
      title="Audit trail"
      intro="Every decision, approval, rebuild and test, with who and when. Records can't be edited."
      actions={<Button variant="secondary" leadingIcon={<Download aria-hidden />} disabled={!rows.length} onClick={exportCsv}>Download CSV</Button>}
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <TextField label="Search" hideLabel placeholder="Search the audit trail" value={query} onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }} />
        <Select label="Type" hideLabel value={get("kind")} onChange={(e) => put("kind", e.target.value)} options={[{ value: "", label: "All types" }, ...Object.entries(KINDS).map(([value, label]) => ({ value, label }))]} />
        <Select label="Who" hideLabel value={get("who")} onChange={(e) => put("who", e.target.value)} options={[{ value: "", label: "Everyone" }, ...[...new Set(events.map(eventWho))].sort().map((w) => ({ value: w, label: w }))]} />
        <Select label="Work" hideLabel value={get("work")} onChange={(e) => put("work", e.target.value)} options={[{ value: "", label: "All work" }, ...work]} />
      </div>
      <p className="-mb-3 text-callout text-label-secondary" role="status">{plural(rows.length, "record")}</p>
      {rows.length ? (
        <Card padded={false}>
          <ul>{rows.slice(0, shown).map((e) => <EventRow key={e.id} event={e} work={nameOf(e.workId)} />)}</ul>
        </Card>
      ) : (
        <EmptyState icon={ScrollText} title="No records match" action={<Button variant="secondary" onClick={() => { setQuery(""); setParams({}); }}>Clear filters</Button>} />
      )}
      {rows.length > shown ? <Button variant="secondary" className="self-center" onClick={() => setShown(shown + PAGE)}>Show more</Button> : null}
    </Page>
  );
}

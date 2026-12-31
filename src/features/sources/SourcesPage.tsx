import { useEffect, useState } from "react";
import { FileText, FolderInput, Mic, Plus } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { Modal } from "@/components/Modal";
import { Page, Section } from "@/components/Parts";
import { Select } from "@/components/Select";
import { StatusPill } from "@/components/StatusPill";
import { TabCount, Tabs } from "@/components/Tabs";
import { TextField } from "@/components/TextField";
import { P, partyLabel, partyName } from "@/data/people";
import { SOURCE_TYPES } from "@/data/sourceTypes";
import { allBuilds, buildPath } from "@/domain/studio";
import { inputDate } from "@/lib/dates";
import { planInterview, useStudio } from "@/store/studio";
import { SourceRow } from "@/features/sources/SourceRow";

const TABS = [
  { value: "all", label: "Emails, interviews and notes" },
  { value: "documents", label: "Documents" },
];

/** Everything the TPM has gathered, from every product, in one place. */
export function SourcesPage() {
  const studio = useStudio();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(params.get("person") ?? "");
  const [type, setType] = useState("");
  const [product, setProduct] = useState("");
  const [form, setForm] = useState({ title: "", who: "underwriter", buildId: "", date: inputDate(new Date().toISOString()) });
  const everyBuild = allBuilds(studio);
  const builds = everyBuild.filter((b) => !studio.builds[b.id].liveAt);
  const build = builds.find((b) => b.id === form.buildId);
  const people = { underwriter: P.underwriter, insurer: P.insurer(build?.carrier ?? "AXA"), actuary: P.actuary };
  const nameOf = (id?: string) => everyBuild.find((b) => b.id === id)?.name;

  const wantsNew = params.get("new");
  const forBuild = params.get("build");
  useEffect(() => {
    if (!wantsNew) return;
    setForm((f) => ({ ...f, buildId: forBuild ?? "" }));
    setOpen(true);
    setParams({}, { replace: true });
  }, [wantsNew, forBuild, setParams]);

  const plan = () => {
    const who = people[form.who as keyof typeof people];
    const today = form.date === inputDate(new Date().toISOString());
    const id = planInterview({
      title: form.title.trim() || `Interview with ${partyName(who)}`,
      with: who,
      buildId: form.buildId || undefined,
      at: today ? new Date().toISOString() : new Date(`${form.date}T10:00:00`).toISOString(),
    });
    navigate(`/sources/${id}`);
  };

  const q = query.trim().toLowerCase();
  const order = { review: 0, planned: 1, filed: 2 };
  const sources = studio.sources
    .filter((s) => (!type || s.type === type) && (!product || s.buildId === product) && `${s.title} ${partyName(s.with)} ${s.file ?? ""}`.toLowerCase().includes(q))
    .sort((a, b) => order[a.status] - order[b.status] || b.at.localeCompare(a.at));
  const documents = everyBuild.flatMap((b) =>
    b.artefacts
      .map((a) => ({ a, b, d: studio.builds[b.id].artefacts[a.id] }))
      .filter(({ a, d }) => d.status !== "missing" && !d.notNeeded && (!product || b.id === product) && `${a.name} ${d.file ?? ""}`.toLowerCase().includes(q)),
  );
  const tab = params.get("tab") === "documents" ? "documents" : "all";

  return (
    <Page
      title="Sources"
      intro="Everything you've gathered: emails, interviews, voice notes, notes and documents. The Analyst agent reads each one and pulls out what matters for you to check."
      actions={
        <>
          <Button variant="secondary" leadingIcon={<Mic aria-hidden />} onClick={() => setOpen(true)}>Plan an interview</Button>
          <Button asChild><Link to="/add"><Plus aria-hidden /> Add information</Link></Button>
        </>
      }
    >
      <div className="flex flex-wrap gap-3">
        <TextField containerClassName="min-w-0 flex-1 basis-56" label="Search sources" hideLabel placeholder="Search by name, person or file" value={query} onChange={(e) => setQuery(e.target.value)} />
        <Select containerClassName="min-w-0 flex-1 basis-48" label="Product" hideLabel value={product} onChange={(e) => setProduct(e.target.value)} options={[{ value: "", label: "Every product" }, ...everyBuild.map((b) => ({ value: b.id, label: b.name }))]} />
        {tab === "all" ? (
          <Select containerClassName="min-w-0 flex-1 basis-40" label="Kind" hideLabel value={type} onChange={(e) => setType(e.target.value)} options={[{ value: "", label: "Every kind" }, ...Object.entries(SOURCE_TYPES).map(([value, t]) => ({ value, label: t.label }))]} />
        ) : null}
      </div>
      <Tabs
        label="Sources"
        value={tab}
        onValueChange={(next) => setParams(next === "documents" ? { tab: next } : {}, { replace: true })}
        tabs={TABS.map((t) => ({
          value: t.value,
          label: <>{t.label} <TabCount n={t.value === "all" ? sources.length : documents.length} /></>,
          content:
            t.value === "all" ? (
              sources.length ? (
                <Section title="Newest first" hint="Anything that still needs checking is at the top." flush>
                  <ul>{sources.map((s) => <SourceRow key={s.id} source={s} product={nameOf(s.buildId) ?? (s.changeId ? s.changeId.toUpperCase() : "Not linked yet")} />)}</ul>
                </Section>
              ) : (
                <EmptyState icon={FolderInput} title="Nothing here" description="Add an email, recording, voice note or notes to get started." />
              )
            ) : documents.length ? (
              <Section title="Documents" hint="Each one belongs to a product." flush>
                <ul>
                  {documents.map(({ a, b, d }) => (
                    <li key={b.id + a.id} className="border-b border-separator last:border-0">
                      <Link to={buildPath(b.id, "start")} className="flex items-center gap-3 px-4 py-3 hover:bg-fill md:px-5">
                        <FileText className="size-5 shrink-0 text-label-secondary" strokeWidth={1.5} aria-hidden />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-body font-medium text-label">{a.name}</span>
                          <span className="truncate text-callout text-label-secondary">{[b.name, d.file, `version ${d.version}`].filter(Boolean).join(" · ")}</span>
                        </span>
                        <StatusPill status={d.status} tone={d.status === "signed_off" ? "success" : "neutral"} label={d.status === "signed_off" ? "Approved" : "Read"} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </Section>
            ) : (
              <EmptyState icon={FileText} title="No documents found" />
            ),
        }))}
      />

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Plan an interview"
        description="The Analyst agent suggests what to ask. Record it here on the day, or add the recording afterwards."
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={plan}>Continue</Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Select
            label="Product"
            value={form.buildId}
            onChange={(e) => setForm({ ...form, buildId: e.target.value })}
            helperText="Questions come from what's still open on it."
            options={[{ value: "", label: "Not linked to a product yet" }, ...builds.map((b) => ({ value: b.id, label: b.name }))]}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Who with" value={form.who} onChange={(e) => setForm({ ...form, who: e.target.value })} options={Object.entries(people).map(([value, party]) => ({ value, label: partyLabel(party) }))} />
            <TextField label="Date" type="date" value={form.date} onChange={(e) => e.target.value && setForm({ ...form, date: e.target.value })} />
          </div>
          <TextField label="What it's about" value={form.title} placeholder="For example: referrals and territories" onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </div>
      </Modal>
    </Page>
  );
}

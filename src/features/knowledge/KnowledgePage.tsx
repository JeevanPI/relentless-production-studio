import type { ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/Button";
import { RadioGroup } from "@/components/Choice";
import { EmptyState } from "@/components/EmptyState";
import { AgentTag, Chip, Page, Section, SimpleTable } from "@/components/Parts";
import { StatusPill } from "@/components/StatusPill";
import { Tabs } from "@/components/Tabs";
import {
  CLASS_DIFFERENCES,
  CONCEPT_LIBRARY,
  ENVIRONMENTS,
  PRODUCT_PARTS,
  QUESTION_LIBRARY,
  REFERRAL_LIBRARY,
  SIGN_OFF_MATRIX,
  TEMPLATE_LIBRARY,
} from "@/data/knowledge";
import { P, partyName, partyTitle } from "@/data/people";
import type { Party, StudioState } from "@/data/types";
import { ago } from "@/lib/dates";
import { plural } from "@/lib/format";
import { decideLesson, saveSettings, useStudio } from "@/store/studio";

const CONTACTS: [Party, string][] = [
  [P.underwriter, "Guidelines, questions, interviews, and approval of rules and prices"],
  [P.insurer("AXA"), "Authority letters, wording and final approval"],
  [P.insurer("Zurich"), "Authority letters, wording and final approval"],
  [P.actuary, "Rating workbooks"],
  [P.compliance, "Compliance requests"],
  [P.marketing, "Templates and PDF forms"],
  [P.training, "Training for underwriters"],
  [P.aggregator, "Their product definition, and new fields"],
  [P.platform, "Platform releases and faults"],
];

const used = (n: number) => (n ? plural(n, "product") : "Not used yet");

export function KnowledgePage() {
  const studio = useStudio();
  const [params, setParams] = useSearchParams();
  const proposed = studio.lessons.filter((l) => l.status === "proposed").length;
  return (
    <Page title="Knowledge base" intro="What the agents work from. Keeping it right makes every new product quicker.">
      <Tabs
        label="Knowledge base"
        value={params.get("tab") ?? "structure"}
        onValueChange={(tab) => setParams({ tab }, { replace: true })}
        tabs={[
          {
            value: "structure",
            label: "Product structure",
            content: (
              <div className="grid items-start gap-6 lg:grid-cols-2">
                <Section title="What every product has" flush>
                  <SimpleTable label="Product parts" minWidth={420} head={["Part", "What it is", "Best example"]} rows={PRODUCT_PARTS.map((p) => [<b key="p" className="font-semibold">{p.part}</b>, p.what, p.example])} />
                </Section>
                <Section title="What differs by class" flush>
                  <ul>
                    {CLASS_DIFFERENCES.map((c) => (
                      <li key={c.line} className="flex flex-col gap-2 border-b border-separator px-4 py-3 last:border-0 md:px-5">
                        <span className="text-headline text-label">{c.line}</span>
                        <span className="text-body text-label-secondary">{c.differs}</span>
                        <span className="flex flex-wrap gap-1.5">{c.concepts.map((x) => <Chip key={x}>{x}</Chip>)}</span>
                      </li>
                    ))}
                  </ul>
                </Section>
              </div>
            ),
          },
          {
            value: "questions",
            label: "Questions",
            content: (
              <Section title="Question library" hint="The Journey agent reuses these before writing new ones." flush>
                <SimpleTable label="Question library" head={["Question", "Answer type", "Used by"]} rows={QUESTION_LIBRARY.map((q) => [<Named key="q" name={q.text} id={q.id} />, q.type, used(q.used)])} />
              </Section>
            ),
          },
          {
            value: "referrals",
            label: "Referral rules",
            content: (
              <Section title="Referral library" hint="New rules tie into these, so there are no duplicates." flush>
                <SimpleTable label="Referral library" head={["Rule", "When", "Used by", "Outcome"]} rows={REFERRAL_LIBRARY.map((r) => [<Named key="r" name={r.text} id={r.id} />, r.when, used(r.used), r.rate])} />
              </Section>
            ),
          },
          {
            value: "templates",
            label: "Templates",
            content: (
              <Section title="Document templates" flush>
                <SimpleTable label="Templates" head={["Template", "Kept up to date by", "Used by", "Updated"]} rows={TEMPLATE_LIBRARY.map((t) => [t.name, t.owner, used(t.used), t.updated])} />
              </Section>
            ),
          },
          {
            value: "concepts",
            label: "Insurance concepts",
            content: (
              <Section title="Insurance concepts" hint="Checked on every new product, so nothing unusual is missed." flush>
                <SimpleTable label="Concepts" head={["Concept", "What it means", "Seen in"]} rows={CONCEPT_LIBRARY.map((c) => [<b key="c" className="font-semibold">{c.name}</b>, c.text, c.seen])} />
              </Section>
            ),
          },
          {
            value: "signoffs",
            label: "Contacts and approvals",
            content: (
              <div className="flex flex-col gap-6">
              <Section title="Your contacts" hint="People you get things from. None of them signs in to Product Studio." flush>
                <SimpleTable
                  label="Contacts"
                  minWidth={480}
                  head={["Name", "Role", "What you get from them"]}
                  rows={CONTACTS.map(([p, gives]) => [<b key="n" className="font-semibold">{partyName(p)}</b>, p.role === "insurer" ? `Insurer, ${p.carrier}` : partyTitle(p), gives])}
                />
              </Section>
              <Section title="Who approves what" hint="You ask them, in this order, and record each approval here." flush>
                <SimpleTable
                  label="Who approves what"
                  minWidth={720}
                  head={["What", "Prepared by", "Approved by", "When", "Status"]}
                  rows={SIGN_OFF_MATRIX.map((s) => [
                    <b key="i" className="font-semibold">{s.item}</b>, s.prepares, s.signs, s.when,
                    <StatusPill key="f" status={s.fixed} tone={s.fixed === "Fixed" ? "success" : "warning"} label={s.fixed} />,
                  ])}
                />
              </Section>
              </div>
            ),
          },
          {
            value: "lessons",
            label: `Lessons (${proposed})`,
            content: (
              <Section title="Lessons from your corrections" hint="Teach one, and the agents apply it to every new product." flush>
                {studio.lessons.length ? (
                  <ul>
                    {[...studio.lessons].sort((a, b) => b.at.localeCompare(a.at)).map((l) => (
                      <li key={l.id} className="flex flex-wrap items-center gap-3 border-b border-separator px-4 py-4 last:border-0 md:px-5">
                        <div className="flex min-w-0 flex-1 basis-72 flex-col gap-1">
                          <span className="text-body text-label">{l.text}</span>
                          <span className="flex flex-wrap gap-x-3 text-footnote text-label-secondary"><AgentTag id={l.agent} />From {l.from} · {ago(l.at)}</span>
                        </div>
                        {l.status === "proposed" ? (
                          <span className="flex gap-2">
                            <Button size="sm" variant="ghost" onClick={() => decideLesson(l.id, "ignored")}>Don't teach</Button>
                            <Button size="sm" onClick={() => decideLesson(l.id, "learned")}>Teach the agents</Button>
                          </span>
                        ) : (
                          <StatusPill status={l.status} tone={l.status === "learned" ? "success" : "neutral"} label={l.status === "learned" ? "Taught" : "Not taught"} />
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState title="No lessons yet" description="Send an agent's draft back with a note, and it can become a lesson." />
                )}
              </Section>
            ),
          },
          { value: "platform", label: "Connections", content: <Connections settings={studio.settings} /> },
        ]}
      />
    </Page>
  );
}

function Named({ name, id }: { name: string; id: string }) {
  return <span className="flex flex-col"><span className="font-medium">{name}</span><span className="text-footnote text-label-secondary">{id}</span></span>;
}

function Setting({ title, hint, known, children }: { title: string; hint: string; known: boolean; children: ReactNode }) {
  return (
    <Section title={title} hint={hint} action={<StatusPill status="s" tone={known ? "success" : "warning"} label={known ? "Answered" : "To confirm"} />}>
      {children}
    </Section>
  );
}

/** Questions only the client can answer. Each stays "To confirm" until someone picks an answer. */
function Connections({ settings }: { settings: StudioState["settings"] }) {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <Setting title="Trading platform" hint="Nothing is connected yet." known={settings.integration !== "unknown"}>
        <RadioGroup
          legend="How can agents read and change its configuration?"
          value={settings.integration}
          onValueChange={(integration) => saveSettings({ integration })}
          options={[
            { value: "unknown", label: "Not known yet" },
            { value: "api", label: "Through an API", description: "Releases need no rekeying" },
            { value: "file", label: "By importing a file", description: "Someone uploads the definition file" },
            { value: "screens", label: "Only through its screens", description: "Someone or something has to key it in" },
          ]}
        />
      </Setting>
      <Setting title="Meeting note-taker" hint="Nothing is connected yet. You can bring transcripts in as files today." known={settings.noteTaker !== "unknown"}>
        <RadioGroup
          legend="Which one does the business use for calls?"
          value={settings.noteTaker}
          onValueChange={(noteTaker) => saveSettings({ noteTaker })}
          options={[
            { value: "unknown", label: "Not known yet" },
            { value: "teams", label: "Microsoft Teams" },
            { value: "other", label: "Another note-taker", description: "For example Otter, Fireflies or Granola" },
            { value: "none", label: "None", description: "Record or upload in Product Studio" },
          ]}
        />
      </Setting>
      <Setting title="Keeping recordings" hint="Agree this with whoever looks after data protection." known={settings.keepRecordings !== "unknown"}>
        <RadioGroup
          legend="How long should recordings be kept?"
          value={settings.keepRecordings}
          onValueChange={(keepRecordings) => saveSettings({ keepRecordings })}
          options={[
            { value: "unknown", label: "Not decided yet" },
            { value: "90", label: "90 days", description: "The transcript and decisions stay" },
            { value: "365", label: "1 year" },
            { value: "forever", label: "As long as the product is live" },
          ]}
        />
      </Setting>
      <Section title="Environments" hint="Expected set-up, to confirm with the platform provider" flush>
        <SimpleTable label="Environments" minWidth={420} head={["Environment", "Used for", "What agents can do"]} rows={ENVIRONMENTS.map((e) => [<b key="n" className="font-semibold">{e.name}</b>, e.use, e.access])} />
      </Section>
    </div>
  );
}

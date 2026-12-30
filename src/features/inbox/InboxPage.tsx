import { CheckCheck } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { Page, Section } from "@/components/Parts";
import { TabCount, Tabs } from "@/components/Tabs";
import { AGENTS } from "@/data/people";
import { followUps, inbox } from "@/domain/studio";
import { useStudio } from "@/store/studio";
import { InboxRow } from "@/features/inbox/InboxRow";
import { FollowUps } from "@/features/follow-ups/FollowUps";

const GROUPS = [
  { title: "Do first", hint: "These are holding something up.", from: 0, to: 1 },
  { title: "Next", hint: "These keep your products moving.", from: 2, to: 4 },
  { title: "When you have time", hint: "Nothing is waiting on these.", from: 5, to: 9 },
];

export function InboxPage() {
  const studio = useStudio();
  const [params, setParams] = useSearchParams();
  const who = AGENTS.find((a) => a.id === params.get("agent"));
  const all = inbox(studio).filter((i) => !who || i.agent === who.id);

  return (
    <Page title="To do" intro="What the agents need you to decide, and what you need from people.">
      <Tabs
        label="To do"
        value={params.get("tab") === "follow-ups" ? "follow-ups" : "mine"}
        onValueChange={(tab) => setParams(tab === "follow-ups" ? { tab } : {}, { replace: true })}
        tabs={[
          {
            value: "mine",
            label: <>To decide <TabCount n={all.length} /></>,
            content: all.length ? (
              <div className="flex flex-col gap-6">
                {who ? (
                  <p className="flex flex-wrap items-center gap-3 text-body text-label">
                    Only from the {who.name} agent. <Button size="sm" variant="secondary" onClick={() => setParams({}, { replace: true })}>Show everything</Button>
                  </p>
                ) : null}
                {GROUPS.map((g) => {
                  const items = all.filter((i) => i.priority >= g.from && i.priority <= g.to);
                  return items.length ? (
                    <Section key={g.title} title={g.title} hint={g.hint} flush>
                      <ul>{items.map((i) => <InboxRow key={i.id} item={i} />)}</ul>
                    </Section>
                  ) : null;
                })}
              </div>
            ) : (
              <EmptyState icon={CheckCheck} title="All clear" description="The agents will put new decisions here." />
            ),
          },
          {
            value: "follow-ups",
            label: <>Follow-ups <TabCount n={followUps(studio).length} /></>,
            content: <FollowUps />,
          },
        ]}
      />
    </Page>
  );
}

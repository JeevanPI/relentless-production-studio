import { ArrowRight, GitPullRequestArrow, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/Button";
import { DataTable } from "@/components/Content";
import { EmptyState } from "@/components/EmptyState";
import { Page, Section } from "@/components/Parts";
import { StatusPill } from "@/components/StatusPill";
import { impactCounts, openTasks } from "@/domain/rules";
import { allChanges, changePath, changePill } from "@/domain/studio";
import { longDate } from "@/lib/dates";
import { plural } from "@/lib/format";
import { useStudio } from "@/store/studio";
import { Turn } from "@/features/builds/BuildRows";
import { suggestedOrder } from "@/features/changes/order";

export function ChangesPage() {
  const studio = useStudio();
  const changes = [...allChanges(studio)].sort((a, b) => Number(Boolean(studio.changes[a.id].releasedAt)) - Number(Boolean(studio.changes[b.id].releasedAt)));
  const order = suggestedOrder(studio);
  return (
    <Page
      title="Changes"
      intro="Changes to products that are already live. The agents check what each one affects before anything is edited."
      actions={
        <Button asChild>
          <Link to="/changes/new"><Plus aria-hidden /> Raise a change</Link>
        </Button>
      }
    >
      <DataTable
        caption="Changes"
        rows={changes}
        rowKey={(c) => c.id}
        empty={<EmptyState icon={GitPullRequestArrow} title="No changes" />}
        columns={[
          {
            key: "change",
            header: "Change",
            cell: (c) => (
              <span className="flex flex-col">
                <Link to={changePath(c.id)} className="font-semibold text-accent-text hover:underline">{c.ref} · {c.title}</Link>
                <span className="text-footnote text-label-secondary">{c.source}, raised by {c.raisedBy} on {longDate(c.raisedAt)}</span>
              </span>
            ),
          },
          {
            key: "impact",
            header: "Impact",
            hideBelow: "lg",
            cell: (c) => {
              const tasks = openTasks(c, studio.changes[c.id]).length;
              return (
                <span className="flex flex-col whitespace-nowrap">
                  {plural(impactCounts(c).products, "product")}
                  <span className="text-footnote text-label-secondary">{tasks ? `${plural(tasks, "task")} for people` : "No tasks left"}</span>
                </span>
              );
            },
          },
          { key: "next", header: "What's next", cell: (c) => (studio.changes[c.id].releasedAt ? <span className="text-label-secondary">Being watched</span> : <Turn work={{ change: c }} />) },
          {
            key: "status",
            header: "Where it is",
            hideBelow: "md",
            cell: (c) => {
              const pill = changePill(studio, c);
              return <StatusPill status={pill.label} tone={pill.tone} label={pill.label} />;
            },
          },
        ]}
      />
      {order.length > 1 ? (
        <Section title="Suggested release order" hint="These touch the same products. In this order, none undoes another.">
          <ol className="flex flex-wrap items-center gap-2">
            {order.map((o, i) => (
              <li key={o.change.id} className="flex items-center gap-2">
                {i ? <ArrowRight className="size-4 text-label-tertiary" aria-hidden /> : null}
                <Link to={changePath(o.change.id)} className="flex flex-col rounded-control border border-separator px-3 py-2 hover:bg-fill">
                  <span className="text-headline text-label">{o.change.ref}</span>
                  <span className="text-footnote text-label-secondary">{o.why}</span>
                </Link>
              </li>
            ))}
          </ol>
        </Section>
      ) : null}
    </Page>
  );
}

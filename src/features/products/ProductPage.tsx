import { GitPullRequestArrow } from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { Page, Section, SimpleTable } from "@/components/Parts";
import { StatusPill } from "@/components/StatusPill";
import { Tabs } from "@/components/Tabs";
import { SUGGESTIONS } from "@/data/products";
import { allChanges, changePath, changePill, liveProducts, openChangesFor } from "@/domain/studio";
import { addDays, longDate } from "@/lib/dates";
import { useStudio } from "@/store/studio";
import { NotFoundPage } from "@/features/NotFoundPage";
import { BuiltView } from "@/features/products/BuiltView";
import { ProductOverview } from "@/features/products/ProductOverview";
import { failingOn } from "@/features/products/health";
import { SuggestionList } from "@/features/watch/SuggestionList";

export function ProductPage() {
  const { id = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const studio = useStudio();
  const p = liveProducts(studio).find((x) => x.id === id);
  if (!p) return <NotFoundPage what="product" />;
  const failures = failingOn(studio, p.id);
  const open = openChangesFor(studio, p.id);
  const released = allChanges(studio).filter((c) => c.impact[p.id] && studio.changes[c.id].releasedAt);
  const suggestions = SUGGESTIONS.filter((s) => s.productId === p.id);
  const waiting = suggestions.filter((s) => !studio.suggestions[s.id]).length;

  const versions = [
    ...released
      .map((c) => ({ at: studio.changes[c.id].releasedAt!, text: `${c.ref} · ${c.title}` }))
      .sort((a, b) => b.at.localeCompare(a.at)),
    ...(p.fromBuild ? [] : [{ at: addDays(p.liveSince, 60), text: "Wording clarified after launch" }]),
  ];
  const start = p.version - versions.length;
  const history = [
    ...versions.map((v, i) => ({ version: `Version ${p.version - i}`, at: v.at, text: v.text })),
    { version: start > 1 ? `Up to version ${start}` : "Version 1", at: p.liveSince, text: start > 1 ? "Launch and earlier changes" : "Launch" },
  ];

  return (
    <Page
      back={{ to: "/products", label: "Existing products" }}
      title={
        <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {p.name}
          <StatusPill status="h" tone={failures.length ? "danger" : "success"} label={failures.length ? "Test failing" : "Healthy"} />
        </span>
      }
      intro={`${p.carrier} · Version ${p.version} · Live since ${longDate(p.liveSince)}`}
      actions={
        <Button asChild>
          <Link to={`/changes/new?product=${p.id}`}>
            <GitPullRequestArrow aria-hidden /> Raise a change
          </Link>
        </Button>
      }
    >
      <Tabs
        label="Product details"
        value={params.get("tab") ?? "overview"}
        onValueChange={(tab) => setParams({ tab }, { replace: true })}
        tabs={[
          {
            value: "overview",
            label: "Overview",
            content: (
              <ProductOverview product={p} failing={failures.length} changes={open.length} suggestions={waiting} versions={history} />
            ),
          },
          {
            value: "definition",
            label: "What was built",
            content: <BuiltView product={p} />,
          },
          {
            value: "changes",
            label: `Changes (${open.length})`,
            content: (
              <Section title="Changes in progress" flush>
                {open.length ? (
                  <ul>
                    {open.map((c) => {
                      const pill = changePill(studio, c);
                      return (
                        <li key={c.id} className="border-b border-separator last:border-0">
                          <Link to={changePath(c.id)} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-fill md:px-5">
                            <span className="min-w-0 flex-1 basis-60 text-body text-label"><span className="font-semibold">{c.ref}</span> {c.title}</span>
                            <StatusPill status={pill.label} tone={pill.tone} label={pill.label} />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <EmptyState title="No changes in progress" />
                )}
              </Section>
            ),
          },
          {
            value: "tests",
            label: "Tests",
            content: (
              <Section title={failures.length ? "A test is failing" : "Every test passes"} hint={`${p.checks} checks in its regression pack`} flush>
                {failures.length ? (
                  <ul>
                    {failures.map((f) => (
                      <li key={f.text} className="flex flex-wrap items-center gap-3 border-b border-separator px-4 py-3 last:border-0 md:px-5">
                        <span className="min-w-0 flex-1 basis-60 text-body text-red-text">{f.text}</span>
                        {f.changeId ? (
                          <Button size="sm" variant="secondary" asChild>
                            <Link to={changePath(f.changeId)}>Open {f.changeId.toUpperCase()}</Link>
                          </Button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="px-4 py-4 text-body text-label-secondary md:px-5">Checked after every platform release and every change.</p>
                )}
              </Section>
            ),
          },
          {
            value: "suggestions",
            label: `Suggestions (${waiting})`,
            content: <SuggestionList items={suggestions} />,
          },
          {
            value: "versions",
            label: "Versions",
            content: (
              <Section title="Version history" flush>
                <SimpleTable
                  label="Versions"
                  minWidth={420}
                  head={["Version", "Released", "What changed"]}
                  rows={history.map((v) => [v.version, longDate(v.at), v.text])}
                />
              </Section>
            ),
          },
        ]}
      />
    </Page>
  );
}

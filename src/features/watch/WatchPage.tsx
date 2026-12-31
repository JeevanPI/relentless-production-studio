import { CircleCheck, Play } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@/components/Button";
import { Chip, Page, Section, SimpleTable, Working } from "@/components/Parts";
import { StatusPill } from "@/components/StatusPill";
import { Tabs } from "@/components/Tabs";
import { useToast } from "@/components/toastContext";
import { PLATFORM_RELEASES, SUGGESTIONS } from "@/data/products";
import { changePath, liveProducts, productPath } from "@/domain/studio";
import { dateTime, longDate } from "@/lib/dates";
import { plural } from "@/lib/format";
import { useWorking } from "@/lib/useWorking";
import { runRegressionPack, useStudio } from "@/store/studio";
import { failingOn } from "@/features/products/health";
import { SuggestionList } from "@/features/watch/SuggestionList";

export function WatchPage() {
  const studio = useStudio();
  const showToast = useToast();
  const [params, setParams] = useSearchParams();
  const { working, run } = useWorking(1800);
  const products = liveProducts(studio);
  const latest = studio.runs[0];
  const failures = failingOn(studio);
  const open = SUGGESTIONS.filter((s) => !studio.suggestions[s.id]).length;
  const name = (id: string) => products.find((p) => p.id === id)?.name ?? id;

  return (
    <Page
      title="Platform checks"
      intro="Every live product is re-tested after each trading platform release, so a break is found the same day."
      actions={
        working ? (
          <Working>Testing every live product</Working>
        ) : (
          <Button
            variant="secondary"
            leadingIcon={<Play aria-hidden />}
            onClick={() => run("pack", () => { runRegressionPack(); showToast("Every live product was tested"); })}
          >
            Test every product now
          </Button>
        )
      }
    >
      <Tabs
        label="Platform checks"
        value={params.get("tab") ?? "checks"}
        onValueChange={(tab) => setParams({ tab }, { replace: true })}
        tabs={[
          {
            value: "checks",
            label: "Checks",
            content: (
              <div className="flex flex-col gap-6">
                <Section
                  title={failures.length ? `${plural(failures.length, "live product")} affected` : "Every live product passes"}
                  hint={`${latest.reason} · ${latest.cases.toLocaleString("en-GB")} checks · ${dateTime(latest.at)}`}
                  flush
                >
                  <ul>
                    {failures.map((f) => (
                      <li key={f.productId + f.text} className="flex flex-wrap items-center gap-3 border-b border-separator px-4 py-3 last:border-0 md:px-5">
                        <span className="flex min-w-0 flex-1 basis-64 flex-col">
                          <Link to={productPath(f.productId)} className="text-headline text-label hover:underline">{name(f.productId)}</Link>
                          <span className="text-callout text-red-text">{f.text}</span>
                        </span>
                        <Button size="sm" variant="secondary" asChild>
                          <Link to={f.changeId ? changePath(f.changeId) : `/changes/new?product=${f.productId}`}>
                            {f.changeId ? `Fix in ${f.changeId.toUpperCase()}` : "Raise a change"}
                          </Link>
                        </Button>
                      </li>
                    ))}
                    {products
                      .filter((p) => !failures.some((f) => f.productId === p.id))
                      .map((p) => (
                        <li key={p.id} className="flex items-center gap-3 border-b border-separator px-4 py-2.5 last:border-0 md:px-5">
                          <CircleCheck className="size-4 shrink-0 text-green-text" aria-hidden />
                          <span className="min-w-0 flex-1 text-body text-label">{p.name}</span>
                          <span className="shrink-0 text-callout text-label-secondary">{p.checks} checks passed</span>
                        </li>
                      ))}
                  </ul>
                </Section>
                <div className="grid items-start gap-6 lg:grid-cols-2">
                  <Section title="Platform releases" flush>
                    <ul>
                      {PLATFORM_RELEASES.map((r) => (
                        <li key={r.version} className="flex flex-col gap-2 border-b border-separator px-4 py-3 last:border-0 md:px-5">
                          <span className="flex justify-between gap-3 text-body">
                            <span className="font-semibold text-label">{r.version}</span>
                            <span className="text-label-secondary">{longDate(r.at)}</span>
                          </span>
                          <span className="flex flex-wrap gap-1.5">{r.notes.map((n) => <Chip key={n}>{n}</Chip>)}</span>
                        </li>
                      ))}
                    </ul>
                  </Section>
                  <Section title="Earlier checks" flush>
                    <SimpleTable
                      label="Regression runs"
                      minWidth={360}
                      head={["When", "Why", "Result"]}
                      rows={studio.runs.map((r) => [
                        dateTime(r.at),
                        r.reason,
                        <StatusPill key="r" status="run" tone={r.failures.length ? "danger" : "success"} label={r.failures.length ? `${r.failures.length} failed` : "All passed"} />,
                      ])}
                    />
                  </Section>
                </div>
              </div>
            ),
          },
          { value: "suggestions", label: `Suggestions (${open})`, content: <SuggestionList items={SUGGESTIONS} /> },
        ]}
      />
    </Page>
  );
}

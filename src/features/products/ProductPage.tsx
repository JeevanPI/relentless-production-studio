import { Download, GitPullRequestArrow } from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { CodeBlock, Facts, Page, Section, SimpleTable } from "@/components/Parts";
import { StatusPill } from "@/components/StatusPill";
import { Tabs } from "@/components/Tabs";
import { slug } from "@/data/buildTemplate";
import { ROUTES, SUGGESTIONS } from "@/data/products";
import type { LiveProduct } from "@/data/types";
import { allChanges, changePath, changePill, liveProducts, openChangesFor } from "@/domain/studio";
import { addDays, longDate } from "@/lib/dates";
import { download } from "@/lib/download";
import { useStudio } from "@/store/studio";
import { NotFoundPage } from "@/features/NotFoundPage";
import { failingOn } from "@/features/products/health";
import { SuggestionList } from "@/features/watch/SuggestionList";

function definitionCode(p: LiveProduct): string {
  return `product: ${slug(p.short)}
version: ${p.version}
insurer: ${p.carrier}
trading: ${p.trading}
questions: ${p.questions}
rules:
  decline: ${p.declineRules}
  referral: ${p.referralRules}
rating:
  source: ${slug(p.ratingVersion)}.xlsx
documents: ${p.documents.length}
hidden_fields:
${p.hiddenFields.map((f) => `  - ${f}`).join("\n")}`;
}

export function ProductPage() {
  const { id = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const studio = useStudio();
  const p = liveProducts(studio).find((x) => x.id === id);
  if (!p) return <NotFoundPage what="product" />;
  const failures = failingOn(studio, p.id);
  const open = openChangesFor(studio, p.id);
  const released = allChanges(studio).filter((c) => c.impact[p.id] && studio.changes[c.id].releasedAt);
  const bindRate = p.usage.quotes ? Math.round((p.usage.bound / p.usage.quotes) * 100) : null;
  const suggestions = SUGGESTIONS.filter((s) => s.productId === p.id);

  const versions = [
    ...released
      .map((c) => ({ at: studio.changes[c.id].releasedAt!, text: `${c.ref} · ${c.title}` }))
      .sort((a, b) => b.at.localeCompare(a.at)),
    ...(p.fromBuild ? [] : [{ at: addDays(p.liveSince, 60), text: "Wording clarified after launch" }]),
  ];
  const start = p.version - versions.length;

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
              <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                <Section title="At a glance">
                  <Facts
                    className="lg:grid-cols-2"
                    items={[
                      ["Trading route", ROUTES[p.trading].label],
                      ["Wording", p.wording],
                      ["Rating", p.ratingVersion],
                      ["Questions", p.questions],
                      ["Decline rules", p.declineRules],
                      ["Referral rules", p.referralRules || "None, trades automatically"],
                    ]}
                  />
                </Section>
                <Section title="Last 30 days">
                  {p.usage.quotes ? (
                    <Facts
                      className="lg:grid-cols-2"
                      items={[
                        ["Quotes", p.usage.quotes.toLocaleString("en-GB")],
                        ["Policies bound", `${p.usage.bound} (${bindRate}%)`],
                        ["Referred", `${p.usage.referred} (${Math.round((p.usage.referred / p.usage.quotes) * 100)}%)`],
                      ]}
                    />
                  ) : (
                    <p className="text-body text-label-secondary">Just launched. Figures appear after the first quotes.</p>
                  )}
                </Section>
              </div>
            ),
          },
          {
            value: "definition",
            label: "Definition",
            content: (
              <div className="grid items-start gap-6 lg:grid-cols-2">
                <Section title="Documentation" hint={`Kept in line with version ${p.version} by the Writer agent`} flush>
                  <SimpleTable
                    label="Product parts"
                    minWidth={360}
                    head={["Part", "What's live"]}
                    rows={[
                      ["Questions", String(p.questions)],
                      ["Rules", `${p.declineRules} decline, ${p.referralRules} referral`],
                      ["Rating", p.ratingVersion],
                      ["Documents", p.documents.join(", ")],
                      ["Hidden fields", p.hiddenFields.join(", ")],
                      ["PDF proposal form", p.pdfForm ? "In circulation, kept by marketing" : "None"],
                    ]}
                  />
                </Section>
                <Section
                  title="As code"
                  action={
                    <Button size="sm" variant="secondary" leadingIcon={<Download aria-hidden />} onClick={() => download(`${slug(p.short)}-v${p.version}.yaml`, definitionCode(p), "text/yaml")}>
                      Download
                    </Button>
                  }
                >
                  <CodeBlock code={definitionCode(p)} />
                </Section>
              </div>
            ),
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
            label: `Suggestions (${suggestions.filter((s) => !studio.suggestions[s.id]).length})`,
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
                  rows={[
                    ...versions.map((v, i) => [`Version ${p.version - i}`, longDate(v.at), v.text]),
                    [start > 1 ? `Up to version ${start}` : "Version 1", longDate(p.liveSince), start > 1 ? "Launch and earlier changes" : "Launch"],
                  ]}
                />
              </Section>
            ),
          },
        ]}
      />
    </Page>
  );
}

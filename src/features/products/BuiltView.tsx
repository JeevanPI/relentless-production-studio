import { useState } from "react";
import { Download, FileText } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/Button";
import { AgentTag, Facts, Section, SimpleTable } from "@/components/Parts";
import { slug } from "@/data/buildTemplate";
import { ROUTES } from "@/data/products";
import type { LiveProduct } from "@/data/types";
import { builtCode, builtParts } from "@/domain/built";
import { lastRun } from "@/domain/rules";
import { allBuilds } from "@/domain/studio";
import { partyLabel } from "@/data/people";
import { cn } from "@/lib/cn";
import { dateTime } from "@/lib/dates";
import { download } from "@/lib/download";
import { useStudio } from "@/store/studio";
import { DocumentTable } from "@/features/products/DocumentTable";
import { productHtml } from "@/features/products/documents";

/** The finished product: how much is in it, every part in full, and a preview of each document. */
export function BuiltView({ product: p }: { product: LiveProduct }) {
  const studio = useStudio();
  const built = builtParts(studio, p);
  // The overview's figures open the part they count.
  const [params] = useSearchParams();
  const asked = params.get("part");
  const [selected, setSelected] = useState(asked === "proof" || built.some((x) => x.id === asked) ? asked! : built[0].id);
  const part = built.find((x) => x.id === selected);
  const build = allBuilds(studio).find((b) => b.id === p.fromBuild);
  const state = build && studio.builds[build.id];
  const run = state && lastRun(state);
  const items = [...built.map((x) => ({ id: x.id, title: x.title })), { id: "proof", title: "Tests and approvals" }];

  return (
    <div className="flex flex-col gap-4">
      <Section
        title="What's in this product"
        hint={`Version ${p.version}, as it is live now. The Writer agent keeps this up to date.`}
        action={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" leadingIcon={<FileText aria-hidden />} onClick={() => download(`${slug(p.name)}-v${p.version}-documentation.html`, productHtml(p, built), "text/html")}>
              Download documentation
            </Button>
            <Button size="sm" variant="secondary" leadingIcon={<Download aria-hidden />} onClick={() => download(`${slug(p.name)}-v${p.version}.yaml`, builtCode(p, built), "text/yaml")}>
              Download as code
            </Button>
          </div>
        }
      >
        <Facts
          className="grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"
          items={[
            ...built.flatMap((x) => x.counts),
            ["Tests", p.checks.toLocaleString("en-GB")],
            ["Trading route", ROUTES[p.trading].label],
          ]}
        />
      </Section>

      <div className="grid items-start gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        <ul className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:pb-0" aria-label="Parts of the product">
          {items.map((x) => (
            <li key={x.id} className="shrink-0 lg:shrink">
              <button
                type="button"
                aria-current={x.id === selected}
                onClick={() => setSelected(x.id)}
                className={cn(
                  "w-full whitespace-nowrap rounded-control border px-3 py-2.5 text-left text-body lg:whitespace-normal",
                  x.id === selected ? "border-accent bg-tint-accent font-semibold" : "border-card-edge hover:bg-fill",
                )}
              >
                {x.title}
              </button>
            </li>
          ))}
        </ul>
        {part ? (
          <Section title={part.title} hint={part.sample} action={<AgentTag id={part.agent} />} flush>
            {part.id === "documents" ? (
              <DocumentTable columns={part.columns} rows={part.rows} subject={p} />
            ) : (
              <SimpleTable label={part.title} head={part.columns} rows={part.rows} />
            )}
          </Section>
        ) : (
          <Section title="Tests and approvals" hint="Proof that this version was checked and agreed" flush>
            {build && state ? (
              <>
                <SimpleTable
                  label="Tests"
                  head={["Test", "Cases", "Result"]}
                  rows={build.tests.map((t) => [t.name, String(t.cases), !run ? "Not run" : run.failed.includes(t.id) ? "Failed" : "Passed"])}
                />
                <div className="border-t border-separator">
                  <SimpleTable
                    label="Approvals"
                    head={["Approved by", "What", "When"]}
                    rows={build.signOffs.map((x) => [x.party.role === "tpm" ? "You" : partyLabel(x.party), x.what, state.signedOff[x.id] ? dateTime(state.signedOff[x.id]) : "Not approved"])}
                  />
                </div>
              </>
            ) : (
              <p className="px-4 py-4 text-body text-label-secondary md:px-5">
                {p.checks.toLocaleString("en-GB")} tests run after every change and every platform release. It went live before Product Studio, so its first approvals aren't recorded here.
              </p>
            )}
          </Section>
        )}
      </div>
    </div>
  );
}

import { useState } from "react";
import { Hammer, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/Button";
import { SegmentedControl } from "@/components/Choice";
import { EmptyState } from "@/components/EmptyState";
import { Page } from "@/components/Parts";
import { StatusPill } from "@/components/StatusPill";
import { partyName } from "@/data/people";
import type { Build } from "@/data/types";
import { BUILD_STEPS } from "@/domain/rules";
import { allBuilds, buildDay, buildPath, buildPill, nextStep, shownBuildStep } from "@/domain/studio";
import { cn } from "@/lib/cn";
import { useStudio } from "@/store/studio";
import { BuildRows } from "@/features/builds/BuildRows";

export function BuildsPage() {
  const studio = useStudio();
  const [view, setView] = useState<"list" | "board">("list");
  const builds = allBuilds(studio);
  const next = (b: Build) => {
    const { mine, waiting } = nextStep(studio, { build: b });
    return mine?.title ?? (waiting[0] ? `Awaiting reply from ${partyName(waiting[0].party)}` : "On track");
  };

  return (
    <Page
      title="New products"
      intro="Products you're building. Each goes through the same six steps, in about two weeks."
      actions={
        <>
          <SegmentedControl
            label="View"
            value={view}
            onValueChange={setView}
            options={[
              { value: "list", label: "List" },
              { value: "board", label: "By step" },
            ]}
          />
          <Button asChild>
            <Link to="/create">
              <Plus aria-hidden /> Create product
            </Link>
          </Button>
        </>
      }
    >
      {builds.length === 0 ? (
        <EmptyState icon={Hammer} title="No products being built" />
      ) : view === "board" ? (
        <div className="overflow-x-auto pb-2" tabIndex={0} role="region" aria-label="Board of new products">
          <div className="grid min-w-[1040px] grid-cols-6 gap-3">
            {BUILD_STEPS.map((step) => {
              const here = builds.filter((b) => shownBuildStep(b, studio.builds[b.id]) === step.key);
              return (
                <section key={step.key} className="flex flex-col gap-2 rounded-card bg-bg-elevated-2 p-2.5">
                  <h2 className="flex items-center justify-between px-1 text-callout font-semibold text-label">
                    {step.label} <span className="text-label-secondary tabular">{here.length}</span>
                  </h2>
                  {here.map((b) => {
                    const state = studio.builds[b.id];
                    const day = buildDay(b, state);
                    const pill = buildPill(b, state);
                    const [line, ...rest] = b.name.split(" · ");
                    return (
                      <Link
                        key={b.id}
                        to={buildPath(b.id)}
                        className="flex flex-col gap-2 rounded-control border border-card-edge bg-bg-elevated p-3 shadow-raised hover:shadow-card-lift"
                      >
                        <span className="text-footnote text-label-secondary">
                          {line} · {b.carrier}
                        </span>
                        <span className="text-headline text-label">{rest.join(" · ") || line}</span>
                        {pill.tone === "danger" || pill.tone === "success" ? (
                          <span>
                            <StatusPill status={pill.label} tone={pill.tone} label={pill.label} />
                          </span>
                        ) : null}
                        <span className="text-callout text-label-secondary">{state.liveAt ? "Released" : next(b)}</span>
                        <span className={cn("text-footnote", day > 14 && !state.liveAt ? "font-semibold text-orange-text" : "text-label-secondary")}>
                          {state.liveAt ? `Live in ${day} days` : `Day ${day} of ${b.targetDays}`}
                        </span>
                      </Link>
                    );
                  })}
                  {here.length ? null : <p className="px-1 py-3 text-callout text-label-tertiary">None</p>}
                </section>
              );
            })}
          </div>
        </div>
      ) : (
        <BuildRows builds={builds} />
      )}
    </Page>
  );
}

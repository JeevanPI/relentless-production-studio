import { useState } from "react";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { ProgressBar } from "@/components/Content";
import { StatusPill } from "@/components/StatusPill";
import type { Build } from "@/data/types";
import { BUILD_STEPS, buildStepsDone, currentBuildStep } from "@/domain/rules";
import { allBuilds, expectedLive } from "@/domain/studio";
import { longDate } from "@/lib/dates";
import { useStudio } from "@/store/studio";
import { JourneyPreview } from "@/features/builds/JourneyPreview";
import { PLAIN } from "@/features/portfolio/progressReport";

/** Progress in plain words, with a prototype to click. No documents, prices or rules. */
export function ProgressList() {
  const studio = useStudio();
  const [preview, setPreview] = useState<Build | null>(null);
  return (
    <>
      <ul className="grid gap-4 lg:grid-cols-2">
        {allBuilds(studio).map((b) => {
          const s = studio.builds[b.id];
          const done = s.liveAt ? BUILD_STEPS.length : buildStepsDone(b, s).size;
          const step = currentBuildStep(b, s);
          return (
            <li key={b.id}>
              <Card className="flex h-full flex-col gap-4">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-title-3 text-label">{b.name}</h3>
                  {s.liveAt ? <StatusPill status="live" tone="success" label="Live" /> : null}
                </div>
                <p className="-mb-2 text-body text-label">{s.liveAt ? "Live and trading" : PLAIN[step]}</p>
                <ProgressBar label={`Progress of ${b.name}`} value={(done / BUILD_STEPS.length) * 100} valueText={`${done} of ${BUILD_STEPS.length} steps done`} />
                <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
                  <span className="text-callout text-label-secondary">{s.liveAt ? "Live since" : "Expected live"} {longDate(expectedLive(b, s))}</span>
                  {step === "start" ? (
                    <span className="text-callout text-label-secondary">Prototype comes later</span>
                  ) : (
                    <Button size="sm" variant="secondary" onClick={() => setPreview(b)}>Try the prototype</Button>
                  )}
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
      {preview ? <JourneyPreview build={preview} version={studio.builds[preview.id].version} open onClose={() => setPreview(null)} /> : null}
    </>
  );
}

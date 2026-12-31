import { ArrowRight, Clock } from "lucide-react";
import { Link } from "react-router-dom";
import { Card } from "@/components/Card";
import { StepBars } from "@/components/Stepper";
import { partyName } from "@/data/people";
import type { Build } from "@/data/types";
import { buildSteps } from "@/domain/guide";
import { buildDay, buildPath, expectedLive, nextStep, shownBuildStep } from "@/domain/studio";
import { BUILD_STEPS } from "@/domain/rules";
import { cn } from "@/lib/cn";
import { shortDate } from "@/lib/dates";
import { useStudio } from "@/store/studio";

/** What it needs next, in words and colour: the same everywhere work is listed. */
export function Turn({ work }: { work: Parameters<typeof nextStep>[1] }) {
  const { mine, waiting } = nextStep(useStudio(), work);
  if (mine)
    return (
      <span className="flex flex-col">
        <span className="text-footnote font-semibold text-accent-text">Needs you</span>
        <span className="text-body text-label">{mine.title}</span>
      </span>
    );
  return (
    <span className="flex flex-col">
      <span className="inline-flex items-center gap-1 text-footnote font-semibold text-waiting-text">
        <Clock className="size-3" aria-hidden /> Awaiting reply
      </span>
      <span className="text-body text-label">{waiting[0] ? `From ${partyName(waiting[0].party)}` : "On track"}</span>
    </span>
  );
}

/** Products being built, one line each: where it is, what it needs, when it's due. */
export function BuildRows({ builds }: { builds: Build[] }) {
  const studio = useStudio();
  return (
    <Card padded={false}>
      <ul>
        {builds.map((b) => {
          const state = studio.builds[b.id];
          const day = buildDay(b, state);
          const late = !state.liveAt && day > b.targetDays;
          const at = BUILD_STEPS.findIndex((s) => s.key === shownBuildStep(b, state));
          return (
            <li key={b.id} className="border-b border-separator last:border-0">
              <Link
                to={buildPath(b.id)}
                className="group grid items-center gap-x-6 gap-y-3 px-4 py-4 hover:bg-fill md:grid-cols-[minmax(0,5fr)_minmax(0,4fr)_minmax(0,5fr)_auto] md:px-5"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="text-headline text-label">{b.name}</span>
                  <span className="text-footnote text-label-secondary">{b.carrier}</span>
                </span>
                <span className="flex min-w-0 flex-col gap-1.5">
                  <StepBars steps={buildSteps(studio, b)} />
                  <span className="text-footnote text-label-secondary">
                    {state.liveAt ? "All 6 steps done" : `Step ${at + 1} of 6: ${BUILD_STEPS[at].label}`}
                  </span>
                </span>
                {state.liveAt ? <span className="text-body text-green-text">Live since {shortDate(state.liveAt)}</span> : <Turn work={{ build: b }} />}
                <span className="flex items-center justify-between gap-4">
                  <span className="flex flex-col md:w-24 md:text-right">
                    <span className="text-body text-label">{state.liveAt ? `${day} days` : `Due ${shortDate(expectedLive(b, state))}`}</span>
                    <span className={cn("text-footnote", late ? "font-semibold text-orange-text" : "text-label-secondary")}>
                      {state.liveAt ? "start to live" : `Day ${day} of ${b.targetDays}`}
                    </span>
                  </span>
                  <ArrowRight className="size-4 text-label-tertiary transition-transform group-hover:translate-x-0.5" aria-hidden />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

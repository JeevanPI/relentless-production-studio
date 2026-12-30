import { useState } from "react";
import { History } from "lucide-react";
import { Navigate, useParams } from "react-router-dom";
import { Button } from "@/components/Button";
import { EventRow } from "@/components/EventRow";
import { GuideCard, StepFooter } from "@/components/GuideCard";
import { Inspector } from "@/components/Overlay";
import { Page } from "@/components/Parts";
import { StatusPill } from "@/components/StatusPill";
import type { Build, BuildState } from "@/data/types";
import { BUILD_STEPS, completeness, type BuildStep } from "@/domain/rules";
import { buildGuide, buildSteps, landingStep } from "@/domain/guide";
import { allBuilds, buildActions, buildDay, buildPath, buildPill, classOf, expectedLive } from "@/domain/studio";
import { longDate } from "@/lib/dates";
import { useStudio } from "@/store/studio";
import { NotFoundPage } from "@/features/NotFoundPage";
import { StartStep } from "@/features/builds/steps/StartStep";
import { CheckStep } from "@/features/builds/steps/CheckStep";
import { BuildStepView } from "@/features/builds/steps/BuildStepView";
import { TestStep } from "@/features/builds/steps/TestStep";
import { ApproveStep } from "@/features/builds/steps/ApproveStep";
import { LiveStep } from "@/features/builds/steps/LiveStep";

export interface StepProps {
  build: Build;
  state: BuildState;
}

const VIEWS: Record<BuildStep, (props: StepProps) => JSX.Element> = {
  start: StartStep,
  check: CheckStep,
  build: BuildStepView,
  test: TestStep,
  approve: ApproveStep,
  live: LiveStep,
};

export function BuildWorkspacePage() {
  const { id = "", step } = useParams();
  const studio = useStudio();
  const [history, setHistory] = useState(false);
  const build = allBuilds(studio).find((b) => b.id === id);
  const state = studio.builds[id];
  if (!build || !state) return <NotFoundPage what="product" />;

  const viewing = BUILD_STEPS.find((s) => s.key === step)?.key;
  // The step goes in the address, so the page never moves on by itself while someone is working.
  if (!viewing) return <Navigate replace to={buildPath(id, landingStep(buildSteps(studio, build), buildActions(build, state)))} />;
  const guide = buildGuide(studio, build, viewing);
  const View = VIEWS[viewing];
  const pill = buildPill(build, state);
  const events = studio.events.filter((e) => e.workId === id).reverse();
  const day = buildDay(build, state);

  return (
    <Page
      back={{ to: "/builds", label: "New products" }}
      title={
        <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {build.name} {pill.tone === "danger" || pill.tone === "success" ? <StatusPill status={pill.label} tone={pill.tone} label={pill.label} /> : null}
        </span>
      }
      intro={
        <span className="flex flex-wrap gap-x-4 gap-y-1">
          <span>{classOf(build)}</span>
          <span>{build.carrier}</span>
          <span>{state.liveAt ? `Live in ${day} days` : `Day ${day} of ${build.targetDays}`}</span>
          <span>{state.liveAt ? "Live since" : "Live by"} {longDate(expectedLive(build, state))}</span>
          <span>Version {state.version}</span>
          <span>Information {completeness(build, state)}% complete</span>
        </span>
      }
      actions={
        <Button variant="secondary" leadingIcon={<History aria-hidden />} onClick={() => setHistory(true)}>
          History
        </Button>
      }
    >
      <GuideCard guide={guide} />
      <View build={build} state={state} key={`${id}-${viewing}`} />
      <StepFooter guide={guide} />
      <Inspector open={history} onOpenChange={setHistory} title="History">
        <ul className="-mx-5 -my-4">
          {events.map((e) => (
            <EventRow key={e.id} event={e} />
          ))}
        </ul>
      </Inspector>
    </Page>
  );
}

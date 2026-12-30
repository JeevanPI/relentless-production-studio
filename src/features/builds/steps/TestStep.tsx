import { TestResults } from "@/components/TestResults";
import { useToast } from "@/components/toastContext";
import { draftedParts } from "@/domain/rules";
import { useWorking } from "@/lib/useWorking";
import { plural } from "@/lib/format";
import { fixBuildTest, runBuildTests } from "@/store/studio";
import type { StepProps } from "@/features/builds/BuildWorkspacePage";

export function TestStep({ build, state }: StepProps) {
  const showToast = useToast();
  const { working, run } = useWorking(1500);
  const drafts = draftedParts(build, state).length;
  return (
    <div className="flex flex-col gap-4">
      {drafts && !state.liveAt ? (
        <p className="rounded-control bg-tint-orange px-3 py-2 text-callout text-orange-text">
          {plural(drafts, "part is", "parts are")} still to review. You can test early, but any change means testing again.
        </p>
      ) : null}
      <TestResults
        name={build.name}
        tests={build.tests}
        state={state}
        working={working}
        locked={Boolean(state.liveAt)}
        onRun={() => run("run", () => { runBuildTests(build.id); showToast("Tests finished"); })}
        onFix={(id) =>
          run(id, () => {
            fixBuildTest(build.id, id);
            runBuildTests(build.id);
            showToast("Fixed and tested again as a new version");
          })
        }
      />
    </div>
  );
}

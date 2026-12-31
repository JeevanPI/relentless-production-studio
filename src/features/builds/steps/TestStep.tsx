import { TestResults } from "@/components/TestResults";
import { useToast } from "@/components/toastContext";
import { testBlock } from "@/domain/rules";
import { useWorking } from "@/lib/useWorking";
import { fixBuildTest, runBuildTests } from "@/store/studio";
import type { StepProps } from "@/features/builds/BuildWorkspacePage";

export function TestStep({ build, state }: StepProps) {
  const showToast = useToast();
  const { working, run } = useWorking(1500);
  return (
    <TestResults
      name={build.name}
      tests={build.tests}
      state={state}
      working={working}
      locked={Boolean(state.liveAt)}
      runBlock={testBlock(build, state)}
      onRun={() => run("run", () => { if (runBuildTests(build.id)) showToast("Tests finished"); })}
      onFix={(id) =>
        run(id, () => {
          fixBuildTest(build.id, id);
          runBuildTests(build.id);
          showToast("Fixed and tested again as a new version");
        })
      }
    />
  );
}

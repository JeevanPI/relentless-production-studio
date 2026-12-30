import { Check, Download, Lock } from "lucide-react";
import { Button } from "@/components/Button";
import { Section } from "@/components/Parts";
import { buildReadiness, buildSignOffBlock, documentsInUse, totalCases } from "@/domain/rules";
import { dateTime } from "@/lib/dates";
import { plural } from "@/lib/format";
import { signBuild, useStudio } from "@/store/studio";
import type { StepProps } from "@/features/builds/BuildWorkspacePage";
import { downloadPack } from "@/features/builds/pack";
import { SignOffList } from "@/features/follow-ups/SignOffList";

export function ApproveStep({ build, state }: StepProps) {
  const studio = useStudio();
  const notReady = buildReadiness(build, state);
  const contents = [
    "Summary of the product and its variants",
    ...build.parts.filter((p) => p.rows.length).map((p) => p.title),
    `${plural(documentsInUse(build, state).length, "source document")} with who approved them`,
    `Test record: ${plural(totalCases(build.tests), "check")}`,
    "Every decision made along the way",
  ];

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <Section title="Approvals" hint={`For version ${state.version}. Any change afterwards clears them all.`} flush>
        {notReady ? (
          <p className="flex items-center gap-2 border-b border-separator bg-tint-orange px-4 py-3 text-callout text-orange-text md:px-5">
            <Lock className="size-4 shrink-0" aria-hidden /> Not ready to approve yet: {notReady.charAt(0).toLowerCase() + notReady.slice(1)}.
          </p>
        ) : null}
        <SignOffList
          workId={build.id}
          items={build.signOffs}
          state={state}
          blockFor={(id) => (notReady ? "Locked" : buildSignOffBlock(build, state, id))}
          onApprove={(id) => signBuild(build.id, id)}
        />
      </Section>

      <Section
        title="Approval pack"
        hint={state.packSentAt ? `You sent it ${dateTime(state.packSentAt)}` : `Everything ${build.carrier} needs, in one file you can email`}
      >
        <ul className="flex flex-col gap-2 text-body">
          {contents.map((c) => (
            <li key={c} className="flex items-start gap-2">
              <Check className="mt-0.5 size-4 shrink-0 text-green-text" aria-hidden /> {c}
            </li>
          ))}
        </ul>
        <Button
          variant="secondary"
          className="mt-4"
          leadingIcon={<Download aria-hidden />}
          onClick={() => downloadPack(studio, build.id)}
        >
          Download {notReady ? "draft pack" : "pack"}
        </Button>
      </Section>
    </div>
  );
}

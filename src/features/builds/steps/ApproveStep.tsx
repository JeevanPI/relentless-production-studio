import { Check, Download, Lock, Mail } from "lucide-react";
import { Button } from "@/components/Button";
import { Section } from "@/components/Parts";
import { buildReadiness, buildSignOffBlock, documentsInUse, totalCases, unsignedDocuments } from "@/domain/rules";
import { ago, dateTime } from "@/lib/dates";
import { plural } from "@/lib/format";
import { signBuild, signDocument, useStudio } from "@/store/studio";
import type { StepProps } from "@/features/builds/BuildWorkspacePage";
import { downloadPack } from "@/features/builds/pack";
import { partyLabel } from "@/data/people";
import { useToast } from "@/components/toastContext";
import { useFollowUp } from "@/features/follow-ups/useFollowUp";
import { RecordButton } from "@/features/follow-ups/RecordButton";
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
    <div className="flex flex-col gap-6">
      <DocumentApprovals build={build} state={state} />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Section title="Approvals" hint={`For version ${state.version}. Any change afterwards clears them all.`} flush>
          {notReady ? (
            <p className="flex items-center gap-2 border-b border-separator bg-tint-orange px-4 py-3 text-callout text-orange-text md:px-5">
              <Lock className="size-4 shrink-0" aria-hidden /> Not ready to approve yet:{" "}
              {notReady.charAt(0).toLowerCase() + notReady.slice(1)}.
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
          hint={
            state.packSentAt ? `You sent it ${dateTime(state.packSentAt)}` : `Everything ${build.carrier} needs, in one file you can email`
          }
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
    </div>
  );
}

/** The documents the product was built from. Each needs its owner's approval before the product does. */
function DocumentApprovals({ build, state }: StepProps) {
  const showToast = useToast();
  const { all, ask, record, dialogs } = useFollowUp();
  const left = unsignedDocuments(build, state).filter((a) => state.artefacts[a.id].status === "draft");
  if (state.liveAt || !left.length) return dialogs;
  return (
    <Section title="Source documents to approve" hint="The product is built from these, so they are approved before it is." flush>
      <ul>
        {left.map((a) => {
          const { askedAt } = state.artefacts[a.id];
          const followUp = all.find((f) => f.type === "review" && f.workId === build.id && f.refId === a.id);
          return (
            <li
              key={a.id}
              className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-separator px-4 py-3 last:border-0 md:px-5"
            >
              <span className="flex min-w-0 flex-1 basis-60 flex-col">
                <span className="text-headline text-label">{a.name}</span>
                <span className="text-callout text-label-secondary">
                  {a.signsOff.role === "tpm" ? "Yours to approve" : `From ${partyLabel(a.signsOff)}`}
                  {askedAt ? `. Asked ${ago(askedAt).toLowerCase()}` : ""}
                </span>
              </span>
              {followUp ? (
                <span className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    leadingIcon={<Mail aria-hidden />}
                    onClick={() =>
                      ask(all.filter((f) => f.type === "review" && f.workId === build.id && f.party.role === followUp.party.role))
                    }
                  >
                    {askedAt ? "Send a reminder" : "Get the message to send"}
                  </Button>
                  <RecordButton item={followUp} onRecord={record} />
                </span>
              ) : (
                <Button
                  size="sm"
                  onClick={() => {
                    signDocument(build.id, a.id);
                    showToast(`${a.name} approved`);
                  }}
                >
                  Approve
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {dialogs}
    </Section>
  );
}

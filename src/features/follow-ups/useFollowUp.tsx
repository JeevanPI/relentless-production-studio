import { useState } from "react";
import { Button } from "@/components/Button";
import { Modal } from "@/components/Modal";
import { TextArea } from "@/components/TextArea";
import { useToast } from "@/components/toastContext";
import { partyName, sameParty } from "@/data/people";
import { documentsCovered } from "@/domain/rules";
import { allBuilds, followUps, type FollowUp } from "@/domain/studio";
import { answerQuestion, completeAction, completeTask, signBuild, signChange, signDocument, useStudio } from "@/store/studio";
import { EvidenceModal } from "@/features/follow-ups/EvidenceModal";
import { MessageModal } from "@/features/follow-ups/MessageModal";

/** The two things the TPM does with a follow-up, the same on every screen: ask, then record the reply. */
export function useFollowUp() {
  const studio = useStudio();
  const showToast = useToast();
  const [asking, setAsking] = useState<FollowUp[] | null>(null);
  const [item, setItem] = useState<FollowUp | null>(null);
  const [answer, setAnswer] = useState("");
  const all = followUps(studio);

  const record = (next: FollowUp) => {
    if (next.type === "task") completeTask(next.workId, next.refId, true);
    else if (next.type === "action") completeAction(next.refId);
    else {
      setAnswer("");
      setItem(next);
      return;
    }
    showToast("Marked as done");
  };
  const close = () => setItem(null);
  const also = item?.type === "review" ? all.filter((f) => f.type === "review" && f.id !== item.id && sameParty(f.party, item.party)) : [];

  const build = item?.type === "signoff" && item.work === "build" ? allBuilds(studio).find((b) => b.id === item.workId) : undefined;
  const covers = build && item ? documentsCovered(build, studio.builds[build.id], item.refId).map((a) => `${a.name}, version ${studio.builds[build.id].artefacts[a.id].version}`) : [];

  const dialogs = (
    <>
      {asking?.length ? <MessageModal key={asking.map((i) => i.id).join()} items={asking} onClose={() => setAsking(null)} /> : null}
      {item && (item.type === "review" || item.type === "signoff") ? (
        <EvidenceModal
          key={item.id}
          title={`Record ${partyName(item.party)}'s approval`}
          covers={covers}
          also={also.map((f) => ({ id: f.id, label: `${f.text}, ${f.workName}` }))}
          onClose={close}
          onSave={(evidence, ids) => {
            if (item.type === "review") for (const f of [item, ...also.filter((x) => ids.includes(x.id))]) signDocument(f.workId, f.refId, evidence);
            else if (item.work === "build") signBuild(item.workId, item.refId, evidence);
            else signChange(item.workId, item.refId, evidence);
            showToast(ids.length ? `${ids.length + 1} approvals recorded` : "Approval recorded");
          }}
        />
      ) : null}
      <Modal
        open={item?.type === "question"}
        onClose={close}
        title={item ? `Record ${partyName(item.party)}'s answer` : ""}
        description={item?.text}
        footer={
          <>
            <Button variant="secondary" onClick={close}>Cancel</Button>
            <Button disabled={!answer.trim()} onClick={() => { if (item) answerQuestion(item.workId, item.refId, answer.trim()); showToast("Answer recorded"); close(); }}>Record answer</Button>
          </>
        }
      >
        <TextArea label="What they said" rows={4} value={answer} onChange={(e) => setAnswer(e.target.value)} />
      </Modal>
    </>
  );
  return { all, ask: setAsking, record, dialogs };
}

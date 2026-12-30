import { useState } from "react";
import { Copy, Download, Mail } from "lucide-react";
import { Button } from "@/components/Button";
import { Modal } from "@/components/Modal";
import { AgentTag } from "@/components/Parts";
import { TextArea } from "@/components/TextArea";
import { useToast } from "@/components/toastContext";
import { partyLabel, partyName } from "@/data/people";
import { draftMessage } from "@/domain/messages";
import type { FollowUp } from "@/domain/studio";
import { downloadPack } from "@/features/builds/pack";
import { markAsked, useStudio } from "@/store/studio";

/**
 * A request drafted by the Planner agent. The TPM sends it from their own email or messaging app, so
 * the person asked never needs Product Studio. All the app keeps is the date they were asked.
 */
export function MessageModal({ items, onClose }: { items: FollowUp[]; onClose: () => void }) {
  const studio = useStudio();
  const showToast = useToast();
  const [text, setText] = useState(() => draftMessage(items));
  const to = items[0].party;
  const pack = items.find((i) => i.pack);
  const subject = items.length === 1 ? items[0].workName : `${items.length} things I need from you`;
  return (
    <Modal
      open
      onClose={onClose}
      title={`Message to ${partyName(to)}`}
      description={`Send this to ${partyLabel(to)} yourself, by email or however you usually talk. Product Studio doesn't send it.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Not yet</Button>
          <Button onClick={() => { markAsked(items); showToast(`Noted. We'll remind you if ${partyName(to)} doesn't reply`); onClose(); }}>
            I've sent it
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {pack ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-control bg-tint-accent p-3">
            <p className="min-w-0 flex-1 basis-56 text-callout text-label">Attach the approval pack to your email.</p>
            <Button size="sm" leadingIcon={<Download aria-hidden />} onClick={() => downloadPack(studio, pack.workId)}>Download the pack</Button>
          </div>
        ) : null}
        <TextArea label="Message" rows={12} value={text} onChange={(e) => setText(e.target.value)} />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            leadingIcon={<Copy aria-hidden />}
            onClick={() => void navigator.clipboard.writeText(text).then(() => showToast("Copied"), () => showToast("Couldn't copy. Select the text instead."))}
          >
            Copy
          </Button>
          <Button size="sm" variant="secondary" asChild>
            <a href={`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`}><Mail aria-hidden /> Open in your email</a>
          </Button>
          <span className="ml-auto inline-flex items-center gap-1.5 text-footnote text-label-secondary">Drafted by the <AgentTag id="planner" /></span>
        </div>
      </div>
    </Modal>
  );
}

import { Button } from "@/components/Button";
import { FilePick } from "@/components/FilePick";
import { useToast } from "@/components/toastContext";
import type { FollowUp } from "@/domain/studio";
import { addDocument } from "@/store/studio";
import { keepFile } from "@/features/documents/files";

const LABEL: Record<Exclude<FollowUp["type"], "document">, string> = {
  review: "Record approval",
  signoff: "Record approval",
  question: "Record answer",
  task: "Mark done",
  action: "Mark done",
};

/** Puts what came back where it belongs, whatever kind of thing it is. */
export function RecordButton({ item, onRecord }: { item: FollowUp; onRecord: (item: FollowUp) => void }) {
  const showToast = useToast();
  // The insurer can't have approved a pack they haven't been sent.
  if (item.pack && !item.askedAt) return null;
  if (item.type === "document")
    return (
      <FilePick label={`Add ${item.text}`} onPick={(f) => { keepFile(item.workId, item.refId, f); addDocument(item.workId, item.refId, f.name); showToast(`${item.text} added and read`); }}>
        Add file
      </FilePick>
    );
  return <Button size="sm" variant="secondary" onClick={() => onRecord(item)}>{LABEL[item.type]}</Button>;
}

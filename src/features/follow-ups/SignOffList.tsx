import type { ReactNode } from "react";
import { Check, Mail } from "lucide-react";
import { Button } from "@/components/Button";
import { GatedButton } from "@/components/Parts";
import { useToast } from "@/components/toastContext";
import { partyName, partyTitle } from "@/data/people";
import type { SignOff, WorkState } from "@/data/types";
import { ago, dateTime } from "@/lib/dates";
import { cn } from "@/lib/cn";
import { RecordButton } from "@/features/follow-ups/RecordButton";
import { useFollowUp } from "@/features/follow-ups/useFollowUp";

/**
 * Approvals in their fixed order. The TPM gives their own; for everyone else they send a message,
 * then record the approval that came back.
 */
export function SignOffList({
  workId,
  items,
  state,
  blockFor,
  onApprove,
  detail,
}: {
  workId: string;
  items: SignOff[];
  state: WorkState;
  blockFor: (id: string) => string | null;
  onApprove: (id: string) => void;
  /** Anything more to show under one approval, such as the documents it covers. */
  detail?: (id: string) => ReactNode;
}) {
  const showToast = useToast();
  const { all, ask, record, dialogs } = useFollowUp();
  return (
    <>
      <ol>
        {items.map((item, i) => {
          const signed = state.signedOff[item.id];
          const block = blockFor(item.id);
          const mine = item.party.role === "tpm";
          const followUp = all.find((f) => f.type === "signoff" && f.workId === workId && f.refId === item.id);
          return (
            <li key={item.id} className="flex flex-wrap items-start gap-x-4 gap-y-3 border-b border-separator px-4 py-4 last:border-0 md:px-5">
              <span
                aria-hidden
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-full text-headline",
                  signed ? "bg-green text-white" : followUp || (mine && !block) ? "bg-accent-fill text-on-accent" : "border border-control-border text-label-secondary",
                )}
              >
                {signed ? <Check className="size-4" strokeWidth={3} /> : i + 1}
              </span>
              <div className="flex min-w-0 flex-1 basis-60 flex-col">
                <span className="text-headline text-label">{mine ? "You" : `${partyName(item.party)}, ${partyTitle(item.party)}`}</span>
                <span className="text-callout text-label-secondary">{item.what}</span>
                {signed ? <span className="text-callout text-green-text">{mine ? "Approved" : "Recorded"} {dateTime(signed)}</span> : null}
                {signed && state.evidence[item.id] ? <span className="text-callout text-label-secondary">{state.evidence[item.id]}</span> : null}
                {followUp?.askedAt ? <span className="text-callout text-waiting-text">Asked {ago(followUp.askedAt).toLowerCase()}</span> : null}
              </div>
              {signed ? null : mine ? (
                <GatedButton reason={block} onClick={() => { onApprove(item.id); showToast("Approved"); }}>Approve</GatedButton>
              ) : followUp ? (
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant={followUp.askedAt ? "ghost" : "primary"} leadingIcon={<Mail aria-hidden />} onClick={() => ask([followUp])}>
                    {followUp.askedAt ? "Send a reminder" : followUp.pack ? "Get the pack and message" : "Get the message to send"}
                  </Button>
                  <RecordButton item={followUp} onRecord={record} />
                </div>
              ) : (
                <GatedButton size="sm" variant="secondary" reason={block ?? "Not yet"}>Record approval</GatedButton>
              )}
              {detail?.(item.id)}
            </li>
          );
        })}
      </ol>
      {dialogs}
    </>
  );
}

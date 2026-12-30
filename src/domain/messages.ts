import { TPM_NAME, firstName } from "@/data/people";
import type { FollowUp } from "@/domain/studio";

/** What the Planner agent drafts for the TPM to send from their own email. Nothing is sent from here. */
export function draftMessage(items: FollowUp[]): string {
  if (!items.length) return "";
  const works = [...new Set(items.map((i) => i.workName))];
  const one = items.length === 1;
  const body = works
    .map((work) => {
      const asks = items.filter((i) => i.workName === work);
      return `${work}\n${asks.map((i, n) => `${one ? "" : `${n + 1}. `}${i.ask}`).join("\n")}`;
    })
    .join("\n\n");
  const intro = one ? "Could you help me with this, please?" : `Could you help me with these ${items.length} things, please?`;
  const pack = items.some((i) => i.pack) ? "\n\nThe approval pack is attached. It has everything you need in one file." : "";
  return `Hi ${firstName(items[0].party)},\n\n${intro}\n\n${body}${pack}\n\nA reply to this email is all I need.\n\nThanks,\n${TPM_NAME.split(" ")[0]}`;
}

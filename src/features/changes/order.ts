import type { Change, StudioState } from "@/data/types";
import { allChanges } from "@/domain/studio";

/** Fixes to live breaks first, then whatever others have to wait for, then the rest by age. */
export function suggestedOrder(studio: StudioState): { change: Change; why: string }[] {
  const open = allChanges(studio).filter((c) => !studio.changes[c.id].releasedAt);
  const overlapping = open.filter((c) =>
    open.some((o) => o.id !== c.id && Object.keys(o.impact).some((id) => c.impact[id])),
  );
  const placed: Change[] = [];
  const left = [...overlapping].sort(
    (a, b) => Number(b.kind === "platform") - Number(a.kind === "platform") || a.raisedAt.localeCompare(b.raisedAt),
  );
  const waits = (c: Change) =>
    c.findings.filter((f) => f.after && studio.changes[c.id].findings[f.id]?.decision !== "own").map((f) => f.after!);
  while (left.length) {
    const i = left.findIndex((c) => waits(c).every((id) => !left.some((o) => o.id === id)));
    placed.push(left.splice(Math.max(0, i), 1)[0]);
  }
  const ref = (id: string) => allChanges(studio).find((c) => c.id === id)?.ref;
  return placed.map((change) => {
    const after = waits(change).filter((id) => open.some((o) => o.id === id));
    return {
      change,
      why: change.kind === "platform" ? "Fixes live products" : after.length ? `After ${after.map(ref).join(" and ")}` : "Can go next",
    };
  });
}

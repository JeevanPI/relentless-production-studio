import type { StudioState } from "@/data/types";

/** Failures from the latest regression run that haven't been fixed by a released change. */
export function failingOn(studio: StudioState, productId?: string) {
  return studio.runs[0].failures.filter(
    (f) =>
      (!productId || f.productId === productId) &&
      !(f.changeId && studio.changes[f.changeId]?.releasedAt),
  );
}

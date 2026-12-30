import type { StudioState } from "@/data/types";
import { BUILD_STEPS, buildStepsDone, currentBuildStep, type BuildStep } from "@/domain/rules";
import { allBuilds, allChanges, changePill, expectedLive } from "@/domain/studio";
import { inputDate, longDate } from "@/lib/dates";
import { download, escapeHtml as h } from "@/lib/download";

/** Each step in words anyone in the business would understand. */
export const PLAIN: Record<BuildStep, string> = {
  start: "Gathering information",
  check: "Resolving open points",
  build: "Drafting the product",
  test: "Testing prices, rules and journeys",
  approve: "Getting approvals",
  live: "Ready to launch",
};

/** One printable page the TPM can email: no documents, prices or rules. */
export function downloadProgress(s: StudioState) {
  const today = new Date().toISOString();
  const rows = allBuilds(s).map((b) => {
    const state = s.builds[b.id];
    const done = state.liveAt ? BUILD_STEPS.length : buildStepsDone(b, state).size;
    return [b.name, state.liveAt ? "Live and trading" : PLAIN[currentBuildStep(b, state)], `${done} of ${BUILD_STEPS.length} steps`, longDate(expectedLive(b, state))];
  });
  const changes = allChanges(s).map((c) => [`${c.ref}: ${c.title}`, changePill(s, c).label, s.changes[c.id].releasedAt ? longDate(s.changes[c.id].releasedAt!) : s.changes[c.id].releaseDate ? longDate(s.changes[c.id].releaseDate!) : "Not set yet"]);
  const table = (head: string[], body: string[][]) =>
    `<table><thead><tr>${head.map((c) => `<th>${h(c)}</th>`).join("")}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${h(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  download(
    `product-progress-${inputDate(today)}.html`,
    `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><title>Product progress</title>
<style>body{font:14px/1.5 system-ui,sans-serif;color:#0f1419;max-width:820px;margin:40px auto;padding:0 24px}h1{font-size:26px;margin:0}h2{font-size:18px;margin:32px 0 8px}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #dddfe1;vertical-align:top}th{color:#5a6170}</style></head><body>
<h1>Product progress</h1><p>${h(longDate(today))}. Illustrative data.</p>
<h2>New products</h2>${table(["Product", "Now", "Progress", "Expected live"], rows)}
<h2>Changes to live products</h2>${table(["Change", "Now", "Release"], changes)}
</body></html>`,
    "text/html",
  );
}

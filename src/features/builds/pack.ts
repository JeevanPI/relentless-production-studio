import { partyLabel, partyName, partyTitle } from "@/data/people";
import { slug } from "@/data/buildTemplate";
import type { Artefact, Build, BuildState, StudioState } from "@/data/types";
import { documentsInUse, lastRun, needsApproval, totalCases } from "@/domain/rules";
import { allBuilds } from "@/domain/studio";
import { dateTime, longDate } from "@/lib/dates";
import { download, escapeHtml as h } from "@/lib/download";

export function downloadPack(studio: StudioState, buildId: string) {
  const build = allBuilds(studio).find((b) => b.id === buildId);
  const state = studio.builds[buildId];
  if (build && state) download(`approval-pack-${slug(build.name)}-v${state.version}.html`, packHtml(build, state), "text/html");
}

function documentRow(a: Artefact, state: BuildState): string[] {
  const d = state.artefacts[a.id];
  const name = `${a.name}${d.extra?.length ? ` (${[d.file, ...d.extra].filter(Boolean).join(", ")})` : ""}`;
  // This page goes outside the business, so "You" would be read as the insurer.
  const who = a.signsOff.role === "tpm" ? `${partyName(a.signsOff)} (${partyTitle(a.signsOff)})` : partyLabel(a.signsOff);
  const by = !needsApproval(a)
    ? "Used as evidence. What was found was checked by the Technical Product Manager"
    : d.status !== "signed_off"
      ? `Not approved yet. ${who} approves it with the product`
      : `${who}${d.evidence ? `: ${d.evidence}` : d.signedAt ? `, ${longDate(d.signedAt)}` : ""}`;
  return [name, String(d.version), by];
}

/** The insurer's approval pack as one printable page. */
export function packHtml(build: Build, state: BuildState): string {
  const run = lastRun(state);
  const table = (head: string[], rows: string[][]) =>
    `<table><thead><tr>${head.map((c) => `<th>${h(c)}</th>`).join("")}</tr></thead><tbody>${rows
      .map((r) => `<tr>${r.map((c) => `<td>${h(c)}</td>`).join("")}</tr>`)
      .join("")}</tbody></table>`;
  return `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><title>Approval pack: ${h(build.name)}</title>
<style>body{font:14px/1.5 system-ui,sans-serif;color:#0f1419;max-width:820px;margin:40px auto;padding:0 24px}h1{font-size:26px;margin:0}h2{font-size:18px;margin:32px 0 8px}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #dddfe1;vertical-align:top}th{color:#5a6170;font-weight:600}p{margin:6px 0}</style></head><body>
<h1>${h(build.name)}</h1><p>Approval pack for ${h(build.carrier)}, version ${state.version}. Illustrative data.</p>
<h2>The product</h2><p>${h(build.brief)}</p>${table(["Variant", "Customers"], state.variants.map((v) => [v.name, v.audience || "Not described"]))}
${build.parts.filter((p) => p.rows.length).map((p) => `<h2>${h(p.title)}</h2><p>${h(p.summary)}</p>${table(p.columns, p.rows)}`).join("")}
<h2>Documents</h2>${table(["Document", "Version", "Approved by"], documentsInUse(build, state).map((a) => documentRow(a, state)))}
<h2>Test record</h2><p>${run ? `${totalCases(build.tests)} checks on version ${run.version}, ${dateTime(run.at)}: ${run.failed.length ? `${run.failed.length} tests failed` : "all passed"}.` : "Not tested."}</p>${table(["Test", "Cases", "Result"], build.tests.map((t) => [t.name, String(t.cases), run?.failed.includes(t.id) ? "Failed" : "Passed"]))}
<h2>Decisions</h2>${table(["Point", "Decision"], build.issues.filter((i) => state.issues[i.id]?.decision).map((i) => [i.title, state.issues[i.id].decision!]))}
</body></html>`;
}

import { slug } from "@/data/buildTemplate";
import type { InsuranceClass } from "@/data/types";
import { exposureOf, type BuiltPart, type DocumentSubject } from "@/domain/built";
import type { LiveProduct } from "@/data/types";
import type { Filled } from "@/domain/journey";
import { addDays, longDate } from "@/lib/dates";
import { money } from "@/lib/format";
import { download, escapeHtml as h } from "@/lib/download";

/** The pages behind "Preview" and "Download": each document filled with a made-up customer, and the product written up in full. */

const STYLE = `body{font:14px/1.55 system-ui,sans-serif;color:#0f1419;background:#fff;max-width:760px;margin:0 auto;padding:32px 28px}h1{font-size:24px;margin:0 0 4px}h2{font-size:16px;margin:26px 0 6px}p{margin:6px 0}.muted{color:#5a6170}.tag{background:#fff4e0;border:1px solid #f0cf94;border-radius:6px;padding:6px 10px;margin:0 0 20px;font-size:13px}table{width:100%;border-collapse:collapse;margin-top:6px}th,td{text-align:left;padding:7px 8px;border-bottom:1px solid #dddfe1;vertical-align:top}th{color:#5a6170;font-weight:600}.big{font-size:28px;font-weight:700;margin:4px 0}`;

const page = (title: string, body: string) =>
  `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><title>${h(title)}</title><style>${STYLE}</style></head><body>${body}</body></html>`;
const facts = (rows: [string, string][]) =>
  `<table><tbody>${rows.map(([k, v]) => `<tr><th scope="row" style="width:40%">${h(k)}</th><td>${h(v)}</td></tr>`).join("")}</tbody></table>`;
const table = (head: string[], rows: string[][]) =>
  `<table><thead><tr>${head.map((c) => `<th>${h(c)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${h(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

const EXAMPLE: Record<InsuranceClass, { customer: string; exposure: string; covers: string }> = {
  Cyber: { customer: "Harbour Design Ltd", exposure: "£1,200,000", covers: "the cost of putting things right after a cyber attack or data breach" },
  "Management Liability": { customer: "Harbour Design Ltd", exposure: "£1,200,000", covers: "claims made against the people who run the business" },
  "Professional Indemnity": { customer: "Harbour Consulting Ltd", exposure: "£800,000", covers: "claims that professional work or advice caused a client a loss" },
  "Haulage Motor Fleet": { customer: "Harbour Haulage Ltd", exposure: "18 vehicles", covers: "damage and injury caused by, or to, the vehicles in the fleet" },
  Property: { customer: "Harbour Lettings Ltd", exposure: "£1,200,000", covers: "damage to the buildings, and injury to people in or around them" },
  Other: { customer: "Harbour Trading Ltd", exposure: "£1,200,000", covers: "the losses described in the policy" },
};
const EXAMPLE_PRICE = { premium: "£611.65", tax: "£73.40", total: "£685.05" };

/** Insurance premium tax. */
const TAX = 0.12;

/** `filled` is the answers from a preview. Without it, a made-up customer is used. */
export function documentHtml(name: string, p: DocumentSubject, filled?: Filled): string {
  const x = { ...EXAMPLE[p.line], ...(filled && { customer: filled.customer, exposure: filled.exposure }) };
  const from = filled ? new Date(`${filled.starts}T12:00:00`).toISOString() : new Date().toISOString();
  const tax = filled ? Math.round(filled.premium * TAX * 100) / 100 : 0;
  const PRICE = filled ? { premium: money(filled.premium), tax: money(tax), total: money(filled.premium + tax) } : EXAMPLE_PRICE;
  const customer: [string, string][] = [["Customer", x.customer], [exposureOf(p.line), x.exposure]];
  const terms: [string, string][] = [["Limit", filled?.limit || "£2,000,000"], ["Excess", `${filled?.excess || "£500"} for each claim`]];
  const price: [string, string][] = [["Premium", PRICE.premium], ["Insurance premium tax (12%)", PRICE.tax], ["Total to pay", PRICE.total]];
  const bodies: Record<string, () => string> = {
    "Quote summary": () => `<p class="big">${PRICE.total}</p><p class="muted">for one year, including tax</p><h2>Who it's for</h2>${facts(customer)}<h2>What we're offering</h2>${facts([...terms, ...price])}<h2>What happens next</h2><p>This quote is open for 30 days. If the customer is happy with it, start the policy online.</p>`,
    "Referred quote": () => `<p>An underwriter is looking at this one before we can give a price.</p>${facts([["Reference", "RQ-20418"], ...customer, ["Why it was referred", filled ? filled.reasons.join("; ") : p.trading === "manual" ? "An underwriter reviews every case" : "2 or more claims in 5 years"]])}<h2>What happens next</h2><p>We'll reply with a price, a question, or a decision. There's nothing to do until then.</p>`,
    "Policy schedule": () => `<h2>Policy</h2>${facts([["Policy number", "POL-104233"], ["Insurer", p.carrier], ["Starts", longDate(from)], ["Ends", longDate(addDays(from, 364))]])}<h2>Customer</h2>${facts(customer)}<h2>Cover</h2>${facts([...terms, ...price])}<p class="muted">Read this with the policy wording. Together they are the contract.</p>`,
    "Policy wording": () => `<p class="muted">An outline of the sections. The live product uses the wording file ${h(p.carrier)} approved.</p><h2>1. What is covered</h2><p>We cover ${x.covers}, up to the limit in the schedule.</p><h2>2. What isn't covered</h2><p>Anything known about before the policy started, deliberate acts, and work in the US or Canada.</p><h2>3. The excess</h2><p>The first part of each claim, shown in the schedule, is paid by the customer.</p><h2>4. Making a claim</h2><p>Tell us as soon as something happens that could lead to a claim.</p><h2>5. Cancelling</h2><p>The customer can cancel within 14 days and get their money back if there have been no claims.</p>`,
    "Insurance product summary": () => `<h2>What is this insurance?</h2><p>It covers ${x.covers}.</p><h2>What is insured?</h2><p>The customer named in the schedule, up to the limit they chose.</p><h2>What is not insured?</h2><p>Known problems, deliberate acts, and work in the US or Canada.</p><h2>Where am I covered?</h2><p>In the UK and the EU.</p><h2>When does cover start and end?</h2><p>For one year from the date in the schedule.</p>`,
    "Risk report": () => `<p>What the underwriter sees before deciding.</p><h2>Customer</h2>${facts(customer)}<h2>Claims</h2>${facts([["Last 5 years", "2 claims"], ["Total cost", "£14,200"]])}<h2>Points to check</h2><p>Two drivers are under 25. One vehicle is kept at a second address.</p>`,
  };
  const body = bodies[name]?.() ?? facts([...customer, ...terms]);
  return page(`${name}: ${p.name}`, `<p class="tag">Example only. ${filled ? "Filled in from the answers in your preview. This is not a real document." : "The customer and figures are made up."}</p><h1>${h(name)}</h1><p class="muted">${h(p.name)} · ${h(p.carrier)} · version ${p.version}</p>${body}`);
}

export function downloadDocument(name: string, p: DocumentSubject, filled?: Filled) {
  download(`${slug(name)}-${slug(p.name)}-example.html`, documentHtml(name, p, filled), "text/html");
}

/** The Writer agent's record of the product: every part, in full, in one printable page. */
export function productHtml(p: LiveProduct, built: BuiltPart[]): string {
  return page(
    `${p.name}: product documentation`,
    `<h1>${h(p.name)}</h1><p class="muted">Product documentation, version ${p.version}. ${h(p.carrier)}. Live since ${h(longDate(p.liveSince))}. Illustrative data.</p>${facts(built.flatMap((x) => x.counts.map(([k, v]): [string, string] => [k, String(v)])))}${built.map((x) => `<h2>${h(x.title)}</h2>${x.sample ? `<p class="muted">${h(x.sample)}</p>` : ""}${table(x.columns, x.rows)}`).join("")}`,
  );
}

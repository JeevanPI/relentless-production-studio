import { EXPOSURE, mapping, parts, slug } from "@/data/buildTemplate";
import { MINIMUM, STATEMENTS_PAGE, asCode } from "@/data/definitionContent";
import type { AgentId, InsuranceClass, LiveProduct, StudioState, TradingRoute } from "@/data/types";
import { allBuilds } from "@/domain/studio";

/** What a product is made of, as released: the finished output of a build. */
export interface BuiltPart {
  id: string;
  title: string;
  agent: AgentId;
  /** How many of each thing it holds, for the summary. */
  counts: [string, number | string][];
  columns: string[];
  rows: string[][];
  /** Set when the demo holds fewer rows than the live product has. */
  sample?: string;
}

const DOCUMENTS: Record<string, [string, string]> = {
  "Quote summary": ["A price is offered", "Customer, limit, excess, premium"],
  "Referred quote": ["An underwriter is reviewing it", "Customer, reference, reason"],
  "Policy schedule": ["The policy is bound", "Customer, dates, limit, excess, premium"],
  "Policy wording": ["The policy is bound", "None, fixed document"],
  "Insurance product summary": ["A price is offered", "None, fixed document"],
  "Risk report": ["An underwriter reviews the case", "Customer, answers, claims, points to check"],
};

const sampleOf = (shown: number, total: number, what: string) =>
  shown < total ? `The demo shows ${shown} of the ${total} ${what} that are live.` : undefined;

export function builtParts(s: StudioState, p: LiveProduct): BuiltPart[] {
  const build = p.fromBuild ? allBuilds(s).find((b) => b.id === p.fromBuild) : undefined;
  const drafted = build?.parts ?? parts({ name: p.name, line: p.line, carrier: p.carrier, trading: p.trading, variants: [], brief: "" }, slug(p.name));
  const of = (id: string) => drafted.find((x) => x.id === id)!;
  // Products from before Product Studio don't ask this until CH-104 is released.
  const vulnerable = Boolean(build || s.changes["ch-104"]?.releasedAt);
  const keep = (r: string[]) => vulnerable || !r.some((c) => c.includes("VULN"));

  const asked = of("questions").rows.filter(keep);
  const statements = asked.filter((r) => r[0] === STATEMENTS_PAGE);
  const questions = asked.filter((r) => r[0] !== STATEMENTS_PAGE).slice(0, p.questions);
  const rules = of("rules").rows.filter(keep);
  const decline = rules.filter((r) => r[2] === "Decline").slice(0, p.declineRules);
  const refer = rules.filter((r) => r[2] === "Refer").slice(0, p.referralRules);
  const rating = of("rating").rows;
  const known = new Map(of("mi").rows.map((r) => [r[0], r]));
  const mapped = p.trading === "aggregator" ? (build?.mapping ?? mapping(p.line)) : [];
  const chosen = build ? s.builds[build.id].mapping : {};

  return [
    {
      id: "questions",
      title: p.trading === "manual" ? "Fact finder" : "Questions and forms",
      agent: "journey",
      counts: [...(statements.length ? [["Statements of fact", statements.length] as [string, number]] : []), ["Questions", p.questions]],
      columns: of("questions").columns,
      rows: [...statements, ...questions],
      sample: sampleOf(questions.length, p.questions, "questions"),
    },
    {
      id: "rules",
      title: p.referralRules ? "Decline and referral rules" : "Decline rules",
      agent: "builder",
      counts: [["Decline rules", p.declineRules], ["Referral rules", p.referralRules]],
      columns: of("rules").columns,
      rows: [...decline, ...refer],
      sample: sampleOf(decline.length + refer.length, p.declineRules + p.referralRules, "rules"),
    },
    {
      id: "rating",
      title: "Rating model",
      agent: "builder",
      counts: [["Rating factors", rating.filter((r) => r[0] !== MINIMUM).length]],
      columns: of("rating").columns,
      rows: rating,
    },
    {
      id: "documents",
      title: "Documents",
      agent: "writer",
      counts: [["Documents", p.documents.length]],
      columns: of("documents").columns,
      rows: p.documents.map((name) => [name, ...(DOCUMENTS[name] ?? ["The policy is bound", "Customer"])]),
    },
    {
      id: "mi",
      title: "Hidden fields for reporting",
      agent: "builder",
      counts: [["Hidden fields", p.hiddenFields.length]],
      columns: of("mi").columns,
      rows: p.hiddenFields.map((f) => known.get(f) ?? [f, `${f.charAt(0).toUpperCase()}${f.slice(1).replace(/_/g, " ")}`, "Monthly insurer report"]),
    },
    ...(mapped.length
      ? [{
          id: "aggregator",
          title: "Aggregator mapping",
          agent: "builder" as const,
          counts: [] as [string, number][],
          columns: ["Our field", "Their field", "Note"],
          rows: mapped.map((m) => [m.ours, chosen[m.id] ?? (m.suggested || m.options[m.options.length - 1]), m.note ?? "Same meaning on both sides"]),
        }]
      : []),
  ];
}

export function builtCode(p: LiveProduct, built: BuiltPart[]): string {
  return [
    `product: ${slug(p.name)}\nversion: ${p.version}\ninsurer: ${JSON.stringify(p.carrier)}\ntrading_route: ${p.trading}`,
    ...built.map((x) => `${x.sample ? `# ${x.sample}\n` : ""}${asCode(x.id === "mi" ? "hidden_fields" : x.id, x.columns, x.rows)}`),
  ].join("\n\n");
}

/** What a document preview needs to know about the product it belongs to. */
export interface DocumentSubject {
  name: string;
  line: InsuranceClass;
  carrier: string;
  trading: TradingRoute;
  version: number;
}

export const exposureOf = (line: InsuranceClass) => EXPOSURE[line];

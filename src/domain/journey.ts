import { CLASS_RULES, MINIMUM } from "@/data/definitionContent";
import type { Build, InsuranceClass } from "@/data/types";
import { inputDate } from "@/lib/dates";

/**
 * The drafted form, worked out from the draft itself: every question, in order, with the draft's own
 * rules and prices applied to the answers. Nothing here is a separate copy that could fall behind.
 */

export interface FormField {
  id: string;
  text: string;
  kind: "choice" | "number" | "date" | "text";
  options: string[];
  /** Said under a box that stands in for something richer on the real form. */
  hint?: string;
}
export interface FormPage {
  title: string;
  fields: FormField[];
}
export type Answers = Record<string, string>;
export interface Outcome {
  result: "decline" | "refer" | "quote";
  /** The rules that decided it, as they are written in the draft. */
  rules: { id: string; when: string }[];
  premium: number;
}

const rowsOf = (build: Build, part: string) => build.parts.find((p) => p.id === part)?.rows ?? [];

/** Library questions keep their id everywhere. The rest are known by their words. */
const KNOWN: [string, RegExp][] = [
  ["limit", /^What limit/],
  ["excess", /^What excess/],
  ["paid", /pay today/],
  ["optional", /optional covers/],
];
const idOf = (text: string, from: string) =>
  from.startsWith("Library ") ? from.slice(8) : (KNOWN.find(([, words]) => words.test(text))?.[0] ?? text);

const TRADES = ["Low-risk trade", "Medium-risk trade", "High-risk trade", "Specialist trade", "Excluded trade"];
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function fieldFor(text: string, answer: string, from: string): FormField {
  const base = { id: idOf(text, from), text, options: [] as string[] };
  const choice = (options: string[]): FormField => ({ ...base, kind: "choice", options });
  if (base.id === "Q-CLM-02") return { ...base, kind: "number", hint: "The largest one, in pounds. Enter 0 if there were none" };
  if (/profit or loss/.test(text)) return { ...base, kind: "number", hint: "In pounds. Put a minus in front of a loss" };
  if (base.id === "optional") return choice(["None", "1", "2"]);
  if (answer === "Yes or no" || answer.startsWith("Yes with")) return choice(["Yes", "No"]);
  if (answer === "True or false") return choice(["True", "False"]);
  if (answer === "Confirm") return choice(["Confirm"]);
  if (answer === "Trade list") return choice(TRADES);
  if (answer === "Date") return { ...base, kind: "date" };
  if (["Number", "Years", "Year", "Amount", "Percentage"].includes(answer)) return { ...base, kind: "number", hint: answer === "Number" ? undefined : answer };
  if (answer.includes(", ") && !answer.startsWith("Choice")) return choice(answer.split(", ").map(capital));
  return { ...base, kind: "text", hint: answer === "Text" ? undefined : `On the real form: ${answer.toLowerCase()}` };
}

export function formPages(build: Build): FormPage[] {
  const pages: FormPage[] = [];
  for (const [title, text, answer, from] of rowsOf(build, "questions")) {
    let page = pages.find((p) => p.title === title);
    if (!page) pages.push((page = { title, fields: [] }));
    page.fields.push(fieldFor(text, answer, from));
  }
  return pages;
}

/** Where each price band ends. Above the last one is more than the insurer allows. */
const BANDS: Record<InsuranceClass, number[]> = {
  Cyber: [500_000, 2_000_000, 10_000_000],
  "Management Liability": [500_000, 2_000_000, 10_000_000],
  "Professional Indemnity": [250_000, 1_000_000, 10_000_000],
  "Haulage Motor Fleet": [5, 20, 100],
  Property: [500_000, 2_000_000, 10_000_000],
  Other: [500_000, 2_000_000, 10_000_000],
};
const BASE = 250;

const DAY = 86_400_000;
const daysAgo = (date?: string) => (date ? Math.round((+new Date(inputDate(new Date().toISOString())) - +new Date(date)) / DAY) : 0);
const over = (value: string | undefined, limit: number) => Boolean(value) && Number(value) > limit;

/** How each drafted rule reads the answers. Rules that need outside data, such as sanctions lists, aren't here. */
const CHECKS: Record<string, (a: Answers, build: Build) => boolean> = {
  "DEC-01": (a) => a["Q-TER-01"] === "US or Canada",
  "DEC-03": (a) => Object.entries(a).some(([, v]) => v === "False"),
  "DEC-04": (a) => a["Q-CLM-05"] === "Yes",
  "DEC-05": (a) => a["Q-CLM-06"] === "Yes",
  "DEC-06": (a, b) => over(a["Q-EXP-02"], BANDS[b.line][2]),
  "DEC-07": (a) => a["Q-BUS-04"] === "Excluded trade",
  "DEC-08": (a) => daysAgo(a["Q-COV-01"]) > 30,
  "REF-ALL": () => true,
  "REF-07": (a) => a["Q-CLM-01"] === "2 or more",
  "REF-VULN-01": (a) => a["Q-VULN-01"] === "Yes",
  "REF-12": (a) => Boolean(a["Q-TRD-01"]) && Number(a["Q-TRD-01"]) < 1,
  "REF-21": (a) => a.limit === "£5m",
  "REF-N01": (a) => a["Q-CLM-04"] === "Yes",
  "REF-N02": (a) => a["Q-CLM-03"] === "Yes",
  "REF-N03": (a) => over(a["Q-CLM-02"], 25_000),
  "REF-N04": (a) => a["Q-TER-01"] === "Elsewhere",
  "REF-N05": (a) => over(a["Q-BUS-05"], 250),
  "REF-N06": (a) => over(a["Q-BUS-06"], 5),
  "REF-N07": (a) => a["Q-BUS-04"] === "Specialist trade",
  "REF-N08": (a) => daysAgo(a["Q-COV-01"]) > 0 && daysAgo(a["Q-COV-01"]) <= 30,
  "REF-N09": (a) => a.limit === "£5m",
  "REF-N10": (a, b) => Boolean(a["Q-EXP-02"]) && over(a.paid, price(b, a) / 0.75),
};

/** The drafted rating table, applied to the answers. */
function price(build: Build, a: Answers): number {
  const size = Number(a["Q-EXP-02"] ?? 0);
  const [first, second] = BANDS[build.line];
  const people = Number(a["Q-BUS-05"] ?? 0);
  const factors = [
    size <= first ? 1 : size <= second ? 1.9 : 3.6,
    { "Low-risk trade": 0.9, "High-risk trade": 1.4 }[a["Q-BUS-04"]] ?? 1,
    a["Q-CLM-01"] === "1" ? 1.1 : 1,
    { "£2m": 1.3, "£5m": 1.85 }[a.limit] ?? 1,
    { "£1,000": 0.95, "£2,500": 0.88 }[a.excess] ?? 1,
    a["Q-TER-01"] === "EU" ? 1.1 : 1,
    a["Q-TRD-01"] && Number(a["Q-TRD-01"]) < 3 ? 1.15 : 1,
    people > 100 ? 1.12 : people > 50 ? 1.05 : 1,
  ];
  const minimum = Number(rowsOf(build, "rating").find((r) => r[0] === MINIMUM)?.[1].replace(/[£,]/g, "") ?? BASE);
  return Math.max(minimum, factors.reduce((sum, f) => sum * f, BASE) + 45 * Number(a.optional === "None" ? 0 : (a.optional ?? 0)));
}

const hits = (build: Build, a: Answers) =>
  rowsOf(build, "rules").filter(([id]) => {
    const own = CLASS_RULES[build.line].find((r) => r.id === id);
    return own ? own.applies(a[own.question] ?? "", a) : CHECKS[id]?.(a, build);
  });

export function outcomeOf(build: Build, a: Answers): Outcome {
  const all = hits(build, a);
  const declined = all.filter((r) => r[2] === "Decline");
  const decided = declined.length ? declined : all;
  return {
    result: declined.length ? "decline" : all.length ? "refer" : "quote",
    rules: decided.map(([id, when]) => ({ id, when })),
    premium: price(build, a),
  };
}

/** What the answers put on the broker's documents. */
export interface Filled {
  customer: string;
  exposure: string;
  limit: string;
  excess: string;
  premium: number;
  starts: string;
  reasons: string[];
}

export function filledFrom(build: Build, a: Answers): Filled {
  const { premium, rules } = outcomeOf(build, a);
  const size = Number(a["Q-EXP-02"] ?? 0).toLocaleString("en-GB");
  return {
    customer: a["Q-BUS-01"] ?? "",
    exposure: build.line === "Haulage Motor Fleet" ? size : `£${size}`,
    limit: (a.limit ?? "").replace("m", ",000,000"),
    excess: a.excess ?? "",
    premium,
    starts: a["Q-COV-01"] || inputDate(new Date().toISOString()),
    reasons: rules.map((r) => r.when),
  };
}

const SENT = { quote: "A price is offered", refer: "An underwriter is reviewing it", bound: "The policy is bound" };

/** The documents the draft sends the broker at this point. Nothing is sent when a case is declined. */
export function documentsSent(build: Build, at: Outcome["result"] | "bound"): string[] {
  return at === "decline" ? [] : rowsOf(build, "documents").filter((r) => r[1] === SENT[at]).map((r) => r[0]);
}

const EXAMPLES: Answers = {
  "Q-BUS-01": "Harbour Trading Ltd",
  "Q-BUS-02": "01234567",
  "Q-BUS-03": "1 High Street, Leeds",
  "Q-BUS-05": "12",
  "Q-BUS-06": "1",
  "Q-CLM-02": "0",
  "Q-DEC-03": "Sam Broker, sam@example.com",
  paid: "250",
};
const BY_HINT: Record<string, string> = { Amount: "1000", Years: "5", Year: "1990", Percentage: "20" };

/** An ordinary answer that sets off no rule of its own, so the TPM can change just the one they want to try. */
export function exampleAnswer(build: Build, f: FormField): string {
  if (f.kind === "choice")
    return f.options.find((o) => !hits(build, { [f.id]: o }).some((r) => r[0] !== "REF-ALL")) ?? f.options[0];
  if (f.kind === "date") return inputDate(new Date().toISOString());
  if (f.id === "Q-EXP-02") return String(Math.ceil(BANDS[build.line][0] / 2));
  return EXAMPLES[f.id] ?? (f.kind === "number" ? (BY_HINT[f.hint ?? ""] ?? "2") : "Example answer");
}

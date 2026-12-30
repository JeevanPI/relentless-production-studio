import { P } from "@/data/people";
import type { Build, BuildState, FindingConflict, Party } from "@/data/types";

/**
 * Finds where something said or written doesn't match the product's documents. Simple rules stand in for
 * the AI, so only figures and territories they know are compared. The same rules read both sides.
 */

const NUMBERS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const amounts = (text: string) =>
  [...text.matchAll(/£\s?([\d,]+(?:\.\d+)?)\s*(m\b|million\b|k\b|thousand\b)?/gi)].map(
    ([, n, unit]) => Number(n.replace(/,/g, "")) * (/^m/i.test(unit ?? "") ? 1_000_000 : unit ? 1000 : 1),
  );
const percent = (text: string) => Number(/(\d+(?:\.\d+)?)\s?%/.exec(text)?.[1] ?? NaN);

/** The most it allows. A sentence about when to refer isn't a cap, and neither is "not £5m". */
function cap(text: string): number | undefined {
  const above = /\b(above|over|more than|exceed\w*|beyond)\b/i.test(text);
  if (/\brefer/i.test(text)) return undefined;
  if (/\b(not|never|no|decline)\b|n['’]t\b/i.test(text) && !above) return undefined;
  const all = amounts(text);
  return all.length ? Math.max(...all) : undefined;
}

type Value = number | "in" | "out";
interface Topic {
  id: string;
  label: string;
  about: RegExp;
  read: (text: string) => Value | undefined;
  cap?: boolean;
}

const measure = (id: string, label: string, about: RegExp): Topic => ({ id, label, about, read: cap, cap: true });
const TOPICS: Topic[] = [
  { id: "minimum", label: "Minimum premium", about: /\bminimum premium\b/i, read: (t) => amounts(t)[0] },
  { id: "loading", label: "Claims loading", about: /\bclaims?\b.*\bloading|\bloading\b.*\bclaims?\b/i, read: (t) => (Number.isNaN(percent(t)) ? undefined : percent(t)) },
  {
    id: "claims",
    label: "Previous claims",
    about: /\bclaims\b/i,
    read: (t) => {
      if (!/\brefer/i.test(t) || /£|%/.test(t)) return undefined;
      const n = /\b(more than |over )?(\d+|one|two|three|four|five|six)\b/i.exec(t.replace(/\b(in|within|over) (the )?(last |past )?(\d+|\w+) years?\b/gi, ""));
      if (!n) return undefined;
      return (NUMBERS[n[2].toLowerCase()] ?? Number(n[2])) + (n[1] ? 1 : 0);
    },
  },
  measure("income", "Highest fee income", /\bfee income\b/i),
  measure("turnover", "Highest turnover", /\bturnover\b/i),
  measure("limit", "Highest limit", /\blimits?\b/i),
  {
    id: "america",
    label: "US and Canada",
    // Capitals matter: "us" is a different word.
    about: /\b(US|USA|United States|America|Canada)\b|\bU\.S\.|\b(American|Canadian)\b/,
    read: (t) => {
      if (/\b(declin|exclud|never|avoid|outside|without|not\b|no\b)|n['’]t\b/i.test(t)) return "out";
      return /\b(accept|write|quote|includ|cover|allow|refer|fine|happy|ok(ay)?\b)/i.test(t) ? "in" : undefined;
    },
  },
];

interface Statement {
  topic: Topic;
  value: Value;
}
/** `context` is the question it answers: "Up to £10m" means nothing without it. */
function read(text: string, context = ""): Statement[] {
  const found: Statement[] = [];
  for (const topic of TOPICS) {
    if (!topic.about.test(`${context} ${text}`)) continue;
    // An amount belongs to one thing: a sentence on fee income isn't also about the limit.
    if (topic.cap && found.some((f) => f.topic.cap || f.topic.id === "minimum")) continue;
    const value = topic.read(text);
    if (value !== undefined) found.push({ topic, value });
  }
  return found;
}

interface Fact extends Statement {
  source: string;
  says: string;
  ask: Party;
  final: boolean;
}

/** What the documents say now, the most binding first: the authority, then the TPM's decisions, then the rest. */
function factsOf(build: Build, state: BuildState): Fact[] {
  const documents: Fact[] = [];
  const decisions: Fact[] = [];
  for (const doc of build.artefacts) {
    const d = state.artefacts[doc.id];
    if (!d || d.status === "missing" || d.notNeeded || doc.id === "interview" || doc.id === "brief") continue;
    const add = (source: string, says: string, text: string) => {
      for (const s of read(text)) documents.push({ ...s, source, says, ask: doc.from, final: doc.id === "authority" });
    };
    for (const c of doc.nextVersion) {
      const replaced = d.changes !== undefined;
      // The first guidelines give no number of claims, which is a gap and not something to contradict.
      if (!replaced && c.what === "Previous claims") continue;
      const says = `${c.what}: ${replaced ? c.after : c.before}`;
      add(doc.name, says, says.replace("Previous claims: ", "Claims: "));
    }
    for (const issue of build.issues) for (const side of issue.sides) if (side.source.startsWith(doc.name)) add(side.source, side.says, side.says);
  }
  for (const issue of build.issues) {
    const s = state.issues[issue.id];
    if (s?.status !== "settled" || !s.decision) continue;
    const context = [issue.title, ...issue.sides.map((x) => x.says)].join(" ");
    // Only the first sentence decides. "Ask later if £10m was meant" doesn't.
    const first = s.decision.split(/(?<=\.)\s/)[0];
    for (const x of read(first, context)) decisions.push({ ...x, source: `Your decision on "${issue.title}"`, says: s.decision, ask: issue.ask, final: false });
  }
  return [...documents.filter((f) => f.final), ...decisions, ...documents.filter((f) => !f.final)];
}

/** The first thing in the documents this doesn't match, if there is one. */
export function findConflict(text: string, build: Build, state: BuildState, context = ""): FindingConflict | undefined {
  const facts = factsOf(build, state);
  for (const { topic, value } of read(text, context)) {
    const fact = facts.find((f) => f.topic.id === topic.id);
    if (!fact || fact.value === value) continue;
    const less = topic.cap && Number(value) < Number(fact.value);
    // "£1m for contractors" is a smaller cap for some customers, which can sit alongside the main one.
    if (less && /\b(for|if|when|where)\b/i.test(text)) continue;
    return {
      topic: topic.label,
      source: fact.source,
      says: fact.says,
      ask: fact.ask.role === "tpm" ? P.underwriter : fact.ask,
      // Less than the insurer allows is a choice. More than that isn't the TPM's to make.
      final: fact.final && !less,
    };
  }
  return undefined;
}

import type {
  Build,
  BuildState,
  FindingConflict,
  FindingTarget,
  GuideQuestion,
  Source,
  SourceFinding,
  SourceFindingKind,
  Party,
  TranscriptLine,
} from "@/data/types";
import { P, partyName } from "@/data/people";
import { findConflict } from "@/domain/conflicts";
import { openIssues, unsettledConcepts } from "@/domain/rules";
import { buildPath } from "@/domain/studio";

/**
 * Turns anything the TPM gathered into things they can use. Emails, transcripts and notes are really
 * read here, with simple word rules standing in for the AI. Audio gets a sample transcript instead
 * (`data/sources.ts`), because speech-to-text isn't connected.
 */

const uid = () => Math.random().toString(36).slice(2, 10);

function seconds(stamp: string): number {
  return Math.floor(
    stamp
      .replace(",", ".")
      .split(":")
      .reduce((total, part) => total * 60 + Number(part), 0),
  );
}

export function clock(at: number): string {
  const h = Math.floor(at / 3600);
  const m = Math.floor((at % 3600) / 60);
  const s = String(at % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

const TIME = String.raw`(?:\d{1,2}:)?\d{1,2}:\d{2}(?:[.,]\d{1,3})?`;
const CUE = new RegExp(`^(${TIME})\\s*-->\\s*${TIME}`);
/** "[02:10] Priya: text", "02:10 Priya: text" or "Priya: text". */
const INLINE = new RegExp(String.raw`^(?:\[?(${TIME})\]?\s+)?([\p{Lu}][\p{L}'’.\- ]{0,40}?)(?:\s*\(([^)]*)\))?:\s+(.+)$`, "u");
/** "Priya Nair  02:10", with the words on the next line, as Otter and Teams export it. */
const HEADER = new RegExp(String.raw`^([\p{Lu}][\p{L}'’.\- ]{0,40}?)\s+(${TIME})$`, "u");
const TIME_ONLY = new RegExp(`^\\[?(${TIME})\\]?\\s+(.+)$`);

/** Reads WebVTT, SRT, and the plain-text exports of common note-takers. */
export function parseTranscript(raw: string): {
  lines: TranscriptLine[];
  speakers: Record<string, string>;
} {
  const lines: TranscriptLine[] = [];
  const speakers: Record<string, string> = {};
  const keyFor = (name: string) => {
    const known = Object.keys(speakers).find((k) => speakers[k] === name);
    if (known) return known;
    const key = `s${Object.keys(speakers).length + 1}`;
    speakers[key] = name;
    return key;
  };
  let at: number | null = null;
  let current = "";

  const add = (name: string, text: string, time: number | null) => {
    const clean = text.replace(/<[^>]+>/g, "").trim();
    if (!clean) return;
    const speaker = keyFor(name || "Speaker 1");
    const last = lines[lines.length - 1];
    // Captions cut sentences in half; join a line to the one before when it carries on.
    if (last && last.speaker === speaker && !/[.!?]["'”’]?$/.test(last.text)) {
      last.text += ` ${clean}`;
      return;
    }
    lines.push({ id: `l${lines.length + 1}`, speaker, at: time, text: clean });
  };

  for (const row of raw.replace(/\r/g, "").split("\n")) {
    const line = row.trim();
    if (!line || /^WEBVTT/.test(line) || /^\d+$/.test(line) || /^(NOTE|STYLE)\b/.test(line)) continue;
    const cue = CUE.exec(line);
    if (cue) {
      at = seconds(cue[1]);
      continue;
    }
    const voice = /^<v(?:\.[^\s>]*)?\s+([^>]+)>(.*)$/.exec(line);
    if (voice) {
      current = voice[1].trim();
      add(current, voice[2], at);
      continue;
    }
    const header = HEADER.exec(line);
    if (header) {
      current = header[1].trim();
      at = seconds(header[2]);
      continue;
    }
    const inline = INLINE.exec(line);
    if (inline) {
      current = inline[2].trim();
      if (inline[1]) at = seconds(inline[1]);
      add(current, inline[4], at);
      continue;
    }
    const timed = TIME_ONLY.exec(line);
    if (timed) at = seconds(timed[1]);
    add(current, timed ? timed[2] : line, at);
  }
  return { lines, speakers };
}

const KIND_RULES: [SourceFindingKind, RegExp][] = [
  ["action", /\b(i['’]ll|i will|can you|could you|please|we['’]ll) (send|share|check|ask|find|confirm|get|email|speak|update)\b|^action\b/i],
  ["question", /\b(not sure|don['’]t know|need to (check|confirm|ask)|to be confirmed|tbc|find out|open question)\b|^question\b/i],
  ["decision", /\b(agreed|decided|let['’]s (go with|use|say)|we['’]ll (go with|use)|final answer|happy with)\b|^decision\b/i],
  ["requirement", /\b(must|needs?|refer|decline|never|always|only|maximum|minimum|at least|no more than|up to|avoid|want|excess|limit|cover)\b/i],
];

const PART_RULES: [string, RegExp][] = [
  ["mi", /\b(report|reporting|management information|captured?)\b/i],
  ["rating", /\b(price|pricing|premium|excess|loading|discount|rate)\b/i],
  ["documents", /\b(wording|schedule|quote document|template|pdf|endorsement)\b/i],
  ["rules", /\b(refer|decline|never|avoid|accept|claims?|territor(y|ies)|US|Canada|limit|turnover|trading)\b/i],
  ["questions", /\b(ask|question|form|broker)\b/i],
];

const STOP = new Set("about above after also and any are ask based because been between but can case cover does every fee for from give had has have income into isn like more much need number one only other our out over per than that the their them then there they this two under until use what when where which will with within without would year years your".split(" "));

const words = (text: string) =>
  new Set(
    (text.toLowerCase().match(/[a-z]{4,}|us\b|\d+/g) ?? [])
      .filter((w) => !STOP.has(w))
      .map((w) => w.replace(/(ian|s)$/, "")),
  );

const CONCEPT_WORDS: Record<string, RegExp> = {
  runoff: /\brun-?\s?off\b/i,
  retro: /\bretroactive\b/i,
  sof: /\bstatement of facts?\b/i,
  aggregator: /\baggregator\b/i,
  vulnerable: /\bvulnerable\b/i,
};

/** Best guess at where a finding belongs. The TPM can change it. */
export function suggestTarget(
  text: string,
  kind: SourceFindingKind,
  who: Party,
  build?: Build,
  state?: BuildState,
): FindingTarget {
  if (kind === "action") return { type: "person", party: who };
  // The TPM can't answer their own question, so it goes to the person who usually knows.
  if (kind === "question" && who.role === "tpm") who = P.underwriter;
  if (kind === "question") {
    // "I need to check with the insurer" is a question for the insurer, not for whoever said it.
    const carrier = build?.carrier;
    if (carrier && (/\binsurer\b/i.test(text) || text.toLowerCase().includes(carrier.toLowerCase())))
      return { type: "person", party: P.insurer(carrier) };
    if (/\b(actuary|workbook)\b/i.test(text)) return { type: "person", party: P.actuary };
    return { type: "person", party: who };
  }
  if (build && state) {
    const concept = unsettledConcepts(build, state).find((c) => CONCEPT_WORDS[c.id]?.test(text));
    if (concept) return { type: "concept", id: concept.id };
    const mine = words(text);
    const issue = openIssues(build, state).find((i) => {
      const theirs = words(`${i.title} ${i.suggestion}`);
      return [...theirs].filter((w) => mine.has(w)).length >= 2;
    });
    if (issue) return { type: "issue", id: issue.id };
  }
  return { type: "part", id: PART_RULES.find(([, rule]) => rule.test(text))?.[0] ?? "rules" };
}

function sentences(text: string): string[] {
  return text.match(/[^.!?\n]+[.!?]*/g)?.map((s) => s.trim()).filter(Boolean) ?? [];
}

export function extractFindings(
  source: { lines: TranscriptLine[]; notes: string },
  who: Party,
  build?: Build,
  state?: BuildState,
): SourceFinding[] {
  const found: SourceFinding[] = [];
  const consider = (text: string, extra: Partial<SourceFinding>, fallback?: SourceFindingKind) => {
    if (text.endsWith("?") || (text.length < 12 && !fallback)) return;
    const kind = KIND_RULES.find(([, rule]) => rule.test(text))?.[0] ?? fallback;
    if (!kind) return;
    const clean = text.replace(/^(action|question|decision|requirement)\s*[:-]\s*/i, "");
    found.push({
      id: uid(),
      kind,
      text: clean.charAt(0).toUpperCase() + clean.slice(1),
      target: suggestTarget(clean, kind, who, build, state),
      status: "open",
      ...extra,
    });
  };
  const clashes = (text: string, context?: string) => (build && state && isAnswer(text) ? findConflict(text, build, state, context) : undefined);
  source.lines.forEach((line, i) => {
    const before = source.lines[i - 1];
    const question = before && before.speaker !== line.speaker ? sentences(before.text).filter((s) => s.endsWith("?")).pop() : undefined;
    sentences(line.text).forEach((s, n) => {
      const answers = n === 0 && question && !clashes(s) ? clashes(s, question) : undefined;
      // "Up to £10m" only makes sense with the question, so what it's about is put in front.
      if (answers) consider(`${answers.topic}: ${s.charAt(0).toLowerCase()}${s.slice(1)}`, { lineId: line.id }, "requirement");
      else consider(s, { lineId: line.id }, clashes(s) ? "requirement" : undefined);
    });
  });
  // The TPM wrote each note down on purpose, so every one is kept.
  for (const row of source.notes.split("\n")) {
    const note = row.replace(/^[\s\-*•]+/, "").trim();
    if (note) consider(note, { fromNotes: true }, "requirement");
  }
  return found;
}

export function summarise(findings: SourceFinding[]): string[] {
  const label: Record<SourceFindingKind, string> = {
    requirement: "What they need",
    decision: "Agreed",
    question: "Still to find out",
    action: "Next",
  };
  return (Object.keys(label) as SourceFindingKind[]).flatMap((kind) => {
    const items = findings.filter((f) => f.kind === kind).slice(0, 2);
    return items.length ? [`${label[kind]}: ${items.map((f) => f.text.replace(/\.$/, "")).join("; ")}.`] : [];
  });
}

/** Words that say nothing about what a question is asking. */
const FILLER = new Set("always case client customer does instead need product quote right should some that this want which who you".split(" "));
/** Different ways of saying the same thing. */
const SAME: [RegExp, string][] = [
  [/^(declin|avoid|never|exclu)/, "decline"],
  [/^refer/, "refer"],
  [/^canad/, "canada"],
];

function keywords(text: string): Set<string> {
  // "US" the country is told apart from "us" by its capitals, so this comes before lower-casing.
  const plain = text.replace(/\b(USA?|U\.S\.(A\.)?|United States|America)(?!\w)/g, "usa").replace(/\brun-?\s?off\b/gi, "runoff").toLowerCase();
  const found = new Set<string>();
  for (const w of plain.match(/[a-z]{3,}|\d+/g) ?? []) {
    const same = SAME.find(([rule]) => rule.test(w))?.[1];
    const stem = w.replace(/ies$/, "y").replace(/(ing|ed|s)$/, "").replace(/e$/, "");
    if (same) found.add(same);
    else if (![w, stem, `${stem}e`].some((x) => STOP.has(x) || FILLER.has(x))) found.add(stem);
  }
  return found;
}

const overlap = (question: Set<string>, text: string) => {
  const said = keywords(text);
  return question.size ? [...question].filter((w) => said.has(w)).length / question.size : 0;
};

/** Says something, rather than asking it, promising to find out, or not knowing. */
const isAnswer = (text: string) => {
  const kind = KIND_RULES.find(([, rule]) => rule.test(text))?.[0];
  return !text.endsWith("?") && kind !== "question" && kind !== "action";
};

/**
 * Which of the planned questions were answered. A question counts when something found settles its
 * gap, when one sentence answers it, or when it was asked and the other person answered. When in
 * doubt it stays uncovered: asking twice is safer than missing it.
 */
export function coverGuide(
  guide: GuideQuestion[],
  source: { lines: TranscriptLine[]; notes: string },
  findings: SourceFinding[],
): GuideQuestion[] {
  const notes = source.notes.split("\n").map((n) => n.replace(/^[\s\-*•]+/, "").trim());
  const answers = [...source.lines.map((l) => l.text), ...notes].flatMap(sentences).filter(isAnswer);
  const settled = new Set(findings.flatMap((f) => (f.target.type === "issue" ? [f.target.id] : [])));

  return guide.map((g) => {
    const asks = keywords(g.text);
    const concepts = Object.values(CONCEPT_WORDS).filter((rule) => rule.test(g.text));
    const covered =
      (g.issueId !== undefined && settled.has(g.issueId)) ||
      answers.some((a) => concepts.some((rule) => rule.test(a)) || overlap(asks, a) > 0.5) ||
      source.lines.some((line, i) => {
        const reply = source.lines[i + 1];
        return (
          reply !== undefined &&
          reply.speaker !== line.speaker &&
          sentences(line.text).some((s) => s.endsWith("?") && overlap(asks, s) > 0.5) &&
          sentences(reply.text).some(isAnswer)
        );
      });
    return { ...g, covered };
  });
}

/** Questions worth asking next, from what is still open on the product. */
export function draftGuide(who: Party, build?: Build, state?: BuildState): GuideQuestion[] {
  const always = [
    "Who do you want to write, and who do you want to avoid?",
    "When should a case be referred to you instead of quoted?",
    "Which customers should always be declined?",
  ];
  const open =
    build && state
      ? [
          ...openIssues(build, state)
            .filter((i) => i.ask.role === who.role)
            .map((i) => ({ text: `${i.title}: ${i.suggestion} Is that right?`, issueId: i.id })),
          ...unsettledConcepts(build, state).map((c) => ({
            text: `Does this product need ${c.name.charAt(0).toLowerCase()}${c.name.slice(1)}?`,
            issueId: undefined,
          })),
        ]
      : [];
  return [
    ...open,
    ...(who.role === "underwriter" ? always.map((text) => ({ text, issueId: undefined })) : []),
  ].map((q) => ({ id: uid(), ...q }));
}

/** What an item doesn't match in the product's documents. Worked out afresh, so a new document or an edit counts. */
export function conflictOf(f: SourceFinding, build?: Build, state?: BuildState): FindingConflict | undefined {
  if (f.asked) return f.asked.conflict;
  if (!build || !state || f.kind === "question" || f.kind === "action") return undefined;
  return findConflict(f.text, build, state);
}

/** Something kept that turns out not to match a document has to be decided again. */
export const recheck = (f: SourceFinding, build?: Build, state?: BuildState): SourceFinding =>
  f.status === "accepted" && !f.asked && conflictOf(f, build, state) ? { ...f, status: "open" } : f;

/** The item as a question for whoever can say which is right. */
export function askAbout(f: SourceFinding, conflict: FindingConflict, who: string): SourceFinding {
  const { kind, text, target } = f;
  const said = text.replace(/\.$/, "");
  return {
    ...f,
    kind: "question",
    text: `${conflict.source} says "${conflict.says.replace(/\.$/, "")}", but ${who} said "${said}". Which is right?`,
    target: { type: "person", party: conflict.ask },
    status: "accepted",
    asked: { kind, text, target, conflict },
  };
}

export const acceptedFindings = (i: Source) => i.findings.filter((f) => f.status === "accepted");
export const openFindingsIn = (i: Source) => i.findings.filter((f) => f.status === "open");

const sameTarget = (a: FindingTarget, b: FindingTarget) => a.type === b.type && "id" in a && "id" in b && a.id === b.id;

/** Every source with something used in one place on a product. For a gap, only the one that decided it. */
export function usedFrom(sources: Source[], buildId: string, target: FindingTarget, decision?: string): Source[] {
  return sources.filter(
    (s) =>
      s.status === "filed" &&
      s.buildId === buildId &&
      acceptedFindings(s).some((f) => sameTarget(f.target, target) && (decision === undefined || f.text === decision)),
  );
}

/** Where a used item went on the product, in words, and the page that shows it. */
export function placeOf(finding: SourceFinding, build: Build): { label: string; to: string } | null {
  const t = finding.target;
  if (t.type === "person")
    return finding.kind === "question"
      ? { label: `Question for ${partyName(t.party)}`, to: buildPath(build.id, "check") }
      : { label: t.party.role === "tpm" ? "Your to-do list" : `Follow-up with ${partyName(t.party)}`, to: t.party.role === "tpm" ? "/inbox" : "/inbox?tab=follow-ups" };
  if (t.type === "part") {
    const part = build.parts.find((p) => p.id === t.id);
    return part ? { label: part.title, to: buildPath(build.id, "build") } : null;
  }
  const point = t.type === "issue" ? build.issues.find((i) => i.id === t.id)?.title : build.concepts.find((c) => c.id === t.id)?.name;
  return point ? { label: point, to: buildPath(build.id, "check") } : null;
}

export function fileBlock(i: Source, build?: Build, state?: BuildState): string | null {
  if (!i.buildId) return "Choose which product this is for";
  const open = openFindingsIn(i).length;
  if (open) return `${open} ${open === 1 ? "item" : "items"} still to check`;
  const over = acceptedFindings(i).filter((f) => !f.asked && conflictOf(f, build, state)?.final).length;
  if (over) return `${over} kept ${over === 1 ? "item goes" : "items go"} against the insurer's authority`;
  return acceptedFindings(i).length ? null : "Keep at least one item";
}

export const DEFAULT_PARTY = P.underwriter;

/* ----------------------------------------------------------------------------- emails -- */

const utf8 = (bytes: string, charset = "utf-8") => {
  const data = Uint8Array.from(bytes, (c) => c.charCodeAt(0));
  try {
    return new TextDecoder(charset).decode(data);
  } catch {
    return new TextDecoder().decode(data);
  }
};
const fromQuoted = (text: string, charset?: string) =>
  // Encoded bytes only: a file saved as plain text already has its real characters.
  text.replace(/=\r?\n/g, "").replace(/(?:=[0-9A-F]{2})+/gi, (run) => utf8(run.replace(/=(..)/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16))), charset));
const fromBase64 = (text: string, charset?: string) => {
  try {
    return utf8(atob(text.replace(/\s/g, "")), charset);
  } catch {
    return "";
  }
};

/** "=?utf-8?Q?Fees_=C2=A31m?=", as mail programs write anything beyond plain English in a header. */
const header = (text = "") =>
  text.replace(/=\?([^?]+)\?([QB])\?([^?]*)\?=\s*/gi, (_, charset: string, how: string, word: string) =>
    how.toUpperCase() === "B" ? fromBase64(word, charset) : fromQuoted(word.replace(/_/g, " "), charset),
  );

function headersOf(block: string): Record<string, string> {
  const found: Record<string, string> = {};
  for (const line of block.replace(/\n[ \t]+/g, " ").split("\n")) {
    const match = /^([\w-]+):\s*(.*)$/.exec(line);
    if (match) found[match[1].toLowerCase()] ??= match[2].trim();
  }
  return found;
}

/** The readable text of a message or one of its parts; an attachment gives nothing. */
function bodyOf(headers: Record<string, string>, body: string): string {
  const type = headers["content-type"] ?? "text/plain";
  const boundary = /boundary="?([^";]+)"?/i.exec(type)?.[1];
  if (boundary) {
    const parts = body.split(`--${boundary}`).slice(1).map((part) => {
      const [head, ...rest] = part.replace(/^\n/, "").split("\n\n");
      return { headers: headersOf(head), body: rest.join("\n\n") };
    });
    const readable = parts.filter((p) => !/^attachment/i.test(p.headers["content-disposition"] ?? ""));
    const plain = readable.find((p) => /^(text\/plain|multipart)/i.test(p.headers["content-type"] ?? "text/plain")) ?? readable[0];
    return plain ? bodyOf(plain.headers, plain.body) : "";
  }
  const charset = /charset="?([^";\s]+)/i.exec(type)?.[1];
  const how = headers["content-transfer-encoding"]?.toLowerCase();
  const text = how === "base64" ? fromBase64(body, charset) : how === "quoted-printable" ? fromQuoted(body, charset) : body;
  if (!/^text\/html/i.test(type)) return text;
  const page = new DOMParser().parseFromString(text.replace(/<(br|\/p|\/div|\/li)[^>]*>/gi, "$&\n"), "text/html");
  page.querySelectorAll("style, script").forEach((e) => e.remove());
  return page.body.textContent ?? "";
}

/** Reads a saved .eml file, or an email copied and pasted with or without its headings. */
export function parseEmail(raw: string): { from: string; subject: string; sentAt?: string; body: string } {
  const text = raw.replace(/\r/g, "").trim();
  const headed = /^(from|to|subject|date|sent|received|return-path|delivered-to|mime-version|message-id|x-[\w-]+):/i.test(text);
  if (!headed) return { from: "", subject: "", body: text };
  const gap = text.indexOf("\n\n");
  const headers = headersOf(gap < 0 ? text : text.slice(0, gap));
  const date = new Date(headers.date ?? headers.sent ?? "");
  return {
    from: header(headers.from).replace(/<[^>]*>/g, "").replace(/"/g, "").trim(),
    subject: header(headers.subject),
    sentAt: Number.isNaN(+date) || date > new Date() ? undefined : date.toISOString(),
    // Copied emails often have no blank line: whatever isn't a heading is the message.
    body: gap < 0 ? text.split("\n").filter((l) => !/^(from|to|cc|subject|date|sent):/i.test(l)).join("\n") : bodyOf(headers, text.slice(gap + 2)),
  };
}

const QUOTED_FROM = /^(on .+ wrote:|-{2,}\s*original message|_{10,}|from: .+)/i;
const SIGN_OFF = /^(kind |best |warm |many )?(regards|wishes|thanks|thank you|cheers)[,.!]?$|^-- ?$/i;

/** The new words in an email: no greeting, signature, or older messages quoted underneath. */
export function emailLines(raw: string, sender: string): { lines: TranscriptLine[]; speakers: Record<string, string> } {
  const { from, body } = parseEmail(raw);
  const lines: TranscriptLine[] = [];
  let open = false;
  for (const row of body.split("\n")) {
    const line = row.trim();
    if (QUOTED_FROM.test(line) || (lines.length && SIGN_OFF.test(line))) break;
    if (!line) open = false;
    if (!line || line.startsWith(">") || /^(hi|hello|dear|morning|good (morning|afternoon))\b[^.?!]{0,30}[,!]?$/i.test(line)) continue;
    const bullet = /^([-*•]|\d+[.)])\s+/.test(line);
    const clean = line.replace(/^([-*•]|\d+[.)])\s+/, "");
    if (open && !bullet) lines[lines.length - 1].text += ` ${clean}`;
    else lines.push({ id: `l${lines.length + 1}`, speaker: "s1", at: null, text: clean });
    open = true;
  }
  return { lines, speakers: { s1: from || sender } };
}

/* ---------------------------------------------------------------------------- sorting -- */

/** What a file or piece of text is: one of the product's documents, or a kind of source. */
export type Sorted = `doc:${string}` | "interview" | "transcript" | "voice" | "email" | "notes" | "";

const DOCUMENT_WORDS: [string, RegExp][] = [
  ["aggregator-spec", /aggregator|partner.?(spec|field|definition)/i],
  ["authority", /authority|binder|capacity/i],
  ["rating", /rating|workbook|pricing|premium|calculator/i],
  ["guidelines", /guideline|guidance|appetite|criteria/i],
  ["questions", /question|proposal.?form|fact.?find/i],
  ["templates", /template|schedule|quote/i],
  ["wording", /wording|policy|endorsement/i],
  ["brief", /brief/i],
];

const RECORDINGS = "mp3 m4a wav ogg oga opus aac amr flac wma webm mp4 m4v mov mkv avi 3gp mpg mpeg".split(" ");
const kindOf = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";
/** Audio or video, going by the file's name. Anything else can't be an interview recording or a voice note. */
export const isRecording = (name: string) => RECORDINGS.includes(kindOf(name));

/** Best guess from the file's name and what's in it. The TPM can change it. */
export function sortFile(name: string, text: string, documentIds: string[]): Sorted {
  const kind = kindOf(name);
  if (isRecording(name))
    return /voice|memo|note|ptt|audio|whatsapp/i.test(name) || ["ogg", "opus", "amr"].includes(kind) ? "voice" : "interview";
  if (kind === "eml" || kind === "msg") return "email";
  if (kind === "vtt" || kind === "srt") return "transcript";
  if (kind === "txt" || kind === "md" || !kind) {
    if (/^(from|subject|to|date|sent):/im.test(text.slice(0, 600))) return "email";
    if (parseTranscript(text).lines.filter((l) => l.at !== null).length > 1) return "transcript";
    return "notes";
  }
  const doc = DOCUMENT_WORDS.find(([id, words]) => documentIds.includes(id) && words.test(name));
  return doc ? `doc:${doc[0]}` : "";
}

/** Whoever an email or file says it's from, if the TPM already deals with them. */
export function whoSent(text: string, contacts: Party[]): Party | undefined {
  const said = text.toLowerCase();
  return contacts.find((c) => said.includes(partyName(c).toLowerCase())) ?? contacts.find((c) => c.carrier && said.includes(c.carrier.toLowerCase()));
}

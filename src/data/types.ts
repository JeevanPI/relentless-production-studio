/** Shared shapes for Product Studio's mock data and browser-saved state. */

export type AgentId = "planner" | "analyst" | "journey" | "builder" | "test" | "writer" | "watch";

export interface Agent {
  id: AgentId;
  name: string;
  replaces: string;
  job: string;
  knows: string[];
}

/**
 * Someone outside Product Studio whom the TPM deals with. Nobody but the TPM ever signs in; these
 * say who a document, answer or approval comes from. Insurers are split by carrier.
 */
export type Role =
  | "tpm"
  | "underwriter"
  | "insurer"
  | "actuary"
  | "compliance"
  | "marketing"
  | "training"
  | "platform"
  | "aggregator";

export interface Party {
  role: Role;
  /** Set for an insurer: which capacity provider. */
  carrier?: string;
}

export type InsuranceClass =
  | "Cyber"
  | "Management Liability"
  | "Professional Indemnity"
  | "Haulage Motor Fleet"
  | "Property"
  | "Other";

export type TradingRoute = "automatic" | "referrals" | "aggregator" | "manual";

export interface Variant {
  id: string;
  name: string;
  route: TradingRoute;
  audience: string;
  questions: string;
}

/* ------------------------------------------------------------ new products (0 to 1) -- */

/** `draft` has been added and read, but not approved yet. */
export type ArtefactStatus = "missing" | "draft" | "signed_off";

export interface DocumentChange {
  what: string;
  before: string;
  after: string;
  /** Id of the definition part that has to be rebuilt. */
  affects: string;
}

export interface Artefact {
  id: string;
  name: string;
  why: string;
  need: "always" | "depends";
  from: Party;
  signsOff: Party;
  completeness: number;
  status: ArtefactStatus;
  missing: string[];
  /** What the Analyst agent makes of it once it is added. */
  onRead: { completeness: number; note: string; missing: string[] };
  /** What is different in the next version the TPM uploads. */
  nextVersion: DocumentChange[];
}

export type ConceptVerdict = "needed" | "not_needed" | "to_confirm";

export interface Concept {
  id: string;
  name: string;
  explain: string;
  verdict: ConceptVerdict;
  evidence: string;
}

export interface Issue {
  id: string;
  kind: "gap" | "clash";
  title: string;
  detail: string;
  /** What each document says. One entry for a gap, two for a clash. */
  sides: { source: string; says: string }[];
  suggestion: string;
  ask: Party;
  /** Closed by itself when this document is added. */
  closedBy?: string;
  /** Only found once this document has been read. */
  foundIn?: string;
}

export interface DefinitionPart {
  id: string;
  title: string;
  agent: AgentId;
  summary: string;
  columns: string[];
  rows: string[][];
  code: string;
  builtFrom: string[];
}

export type TestGroup =
  | "Pricing"
  | "Rules"
  | "Journeys"
  | "Documents"
  | "Hidden fields"
  | "Regression";

export interface PriceExample {
  name: string;
  expected: number;
  /** What the product returned before the Builder agent's fix. */
  wrong?: number;
  /** For a workbook swap: the price before the change. */
  before?: number;
}

export interface TestCheck {
  id: string;
  group: TestGroup;
  name: string;
  cases: number;
  examples?: PriceExample[];
  failsFirst?: { failure: string; fix: string };
  /** Workbook swaps: proven before the swap, or after it. */
  phase?: "before" | "after";
}

export interface SignOff {
  id: string;
  party: Party;
  what: string;
}

export interface FieldMapping {
  id: string;
  ours: string;
  options: string[];
  suggested: string;
  note?: string;
}

export interface StepTime {
  step: string;
  working: number;
  waiting: number;
}

export interface Build {
  id: string;
  name: string;
  line: InsuranceClass;
  /** The TPM's own name for a class that isn't in the list. Only with "Other", whose starting questions and rules it uses. */
  customClass?: string;
  carrier: string;
  trading: TradingRoute;
  brief: string;
  startedAt: string;
  targetDays: number;
  variants: Variant[];
  artefacts: Artefact[];
  concepts: Concept[];
  issues: Issue[];
  parts: DefinitionPart[];
  tests: TestCheck[];
  signOffs: SignOff[];
  mapping: FieldMapping[];
  time: StepTime[];
}

/* ------------------------------------------------------------ live products (1 to N) -- */

export interface LiveProduct {
  id: string;
  name: string;
  short: string;
  line: InsuranceClass;
  customClass?: string;
  trading: TradingRoute;
  carrier: string;
  wording: string;
  liveSince: string;
  version: number;
  questions: number;
  declineRules: number;
  referralRules: number;
  ratingVersion: string;
  documents: string[];
  hiddenFields: string[];
  pdfForm: boolean;
  checks: number;
  /** Policies quoted and bound, and referrals, in the last 30 days. */
  usage: { quotes: number; bound: number; referred: number };
  /** Set when it came out of a build in this app. */
  fromBuild?: string;
}

export type ImpactArea =
  | "webForm"
  | "pdfForm"
  | "rules"
  | "rating"
  | "hidden"
  | "reports"
  | "documents"
  | "insurer"
  | "training";

export type ImpactCell = "agent" | "people";
export type ChangeSource =
  | "Authority change"
  | "Platform release"
  | "Pricing review"
  | "Compliance request"
  | "Usage suggestion";
export type ChangeKind = "question" | "rating" | "mi" | "wording" | "rule" | "platform";

export interface Finding {
  id: string;
  kind: "conflict" | "reuse";
  text: string;
  suggestion: string;
  /** Accepting it means this other change has to be released first. */
  after?: string;
}

export interface PeopleTask {
  id: string;
  kind: "document" | "approval" | "training" | "partner";
  text: string;
  owner: Party;
  /** Days from when the change was raised. */
  dueInDays: number;
}

export interface Edit {
  id: string;
  productId: string;
  part: string;
  text: string;
  agent: AgentId;
  before: string;
  after: string;
}

export interface Change {
  id: string;
  ref: string;
  title: string;
  source: ChangeSource;
  kind: ChangeKind;
  raisedBy: string;
  raisedAt: string;
  summary: string;
  impact: Record<string, Partial<Record<ImpactArea, ImpactCell>>>;
  findings: Finding[];
  edits: Edit[];
  tasks: PeopleTask[];
  tests: TestCheck[];
  signOffs: SignOff[];
  time: StepTime[];
}

/* ------------------------------------------------------------ browser-saved state -- */

export interface TestRun {
  version: number;
  at: string;
  failed: string[];
}

export interface WorkState {
  version: number;
  fixed: string[];
  runs: TestRun[];
  signedOff: Record<string, string>;
  /** How each approval was given, for those the TPM recorded for someone else. */
  evidence: Record<string, string>;
  /** When the TPM asked someone for a sign-off (by its id) or a task (as `task:<id>`). */
  asked: Record<string, string>;
  releaseDate?: string;
}

export interface ArtefactState {
  completeness: number;
  status: ArtefactStatus;
  version: number;
  missing: string[];
  note?: string;
  file?: string;
  /** Other files that belong to the same document, such as an endorsement added with the wording. */
  extra?: string[];
  /** When the TPM last asked for it: the document while missing, the approval once added. */
  askedAt?: string;
  signedAt?: string;
  evidence?: string;
  notNeeded?: boolean;
  /** What changed in the latest replacement. */
  changes?: DocumentChange[];
}

export interface IssueState {
  status: "open" | "asked" | "settled";
  how?: "accepted" | "own" | "answered";
  decision?: string;
  at?: string;
}

export interface Question {
  id: string;
  to: Party;
  text: string;
  at: string;
  askedAt?: string;
  answer?: string;
  answeredAt?: string;
  issueId?: string;
}

export interface PartState {
  status: "drafted" | "approved";
  history: { version: number; at: string; note: string }[];
}

export interface BuildState extends WorkState {
  artefacts: Record<string, ArtefactState>;
  issues: Record<string, IssueState>;
  concepts: Record<string, ConceptVerdict>;
  questions: Question[];
  parts: Record<string, PartState>;
  mapping: Record<string, string>;
  variants: Variant[];
  packSentAt?: string;
  liveAt?: string;
}

export interface ChangeState extends WorkState {
  findings: Record<string, { decision: "accepted" | "own"; note: string }>;
  tasks: Record<string, string>;
  editsApproved: boolean;
  releasedAt?: string;
}

export type EventKind =
  | "decision"
  | "approval"
  | "rebuild"
  | "test"
  | "document"
  | "question"
  | "release"
  | "setup";

export interface StudioEvent {
  id: string;
  at: string;
  kind: EventKind;
  text: string;
  /** An agent, or the name of a person. */
  agent?: AgentId;
  person?: string;
  workId?: string;
  read?: string[];
  changed?: string[];
}

export interface Lesson {
  id: string;
  at: string;
  text: string;
  from: string;
  agent: AgentId;
  status: "proposed" | "learned" | "ignored";
}

export interface RegressionRun {
  id: string;
  at: string;
  reason: string;
  cases: number;
  failures: { productId: string; text: string; changeId?: string }[];
}

export interface Suggestion {
  id: string;
  productId: string;
  title: string;
  evidence: string;
  suggestion: string;
  kind: ChangeKind;
}

export interface CreateDraft {
  step: number;
  name: string;
  line: InsuranceClass | "";
  customClass?: string;
  /** Being typed now, rather than picked from the ones added before. */
  newClass?: boolean;
  carrier: string;
  trading: TradingRoute;
  variants: Variant[];
  brief: string;
  /** Artefact id to file name, for documents added while creating. */
  files: Record<string, string>;
  /** Started from this source, which is linked to the product once it exists. */
  sourceId?: string;
}

/* --------------------------------------------------------------- sources -- */

/** Anything the TPM gathered that isn't one of a product's documents. */
export type SourceType = "interview" | "email" | "voice" | "notes";

/** How it got into Product Studio. */
export type CaptureMethod = "record" | "upload" | "transcript" | "email" | "notes";

export interface TranscriptLine {
  id: string;
  /** Speaker key, matched to a name in `speakers`. */
  speaker: string;
  /** Seconds from the start; null when the source had no times. */
  at: number | null;
  text: string;
}

export type SourceFindingKind = "requirement" | "decision" | "question" | "action";

/** Where an accepted finding goes. */
export type FindingTarget =
  | { type: "part"; id: string }
  | { type: "issue"; id: string }
  | { type: "concept"; id: string }
  | { type: "person"; party: Party };

/** Where something said doesn't match what a document says. */
export interface FindingConflict {
  topic: string;
  source: string;
  says: string;
  /** Who can say which is right. */
  ask: Party;
  /** The document wins, such as the insurer's authority. The TPM can only ask about it. */
  final: boolean;
}

export interface SourceFinding {
  id: string;
  kind: SourceFindingKind;
  text: string;
  /** The transcript line it came from. */
  lineId?: string;
  /** It came from the TPM's own notes, not the transcript. */
  fromNotes?: boolean;
  target: FindingTarget;
  status: "open" | "accepted" | "discarded";
  edited?: boolean;
  /** Turned into a question because it didn't match a document. Holds what it was before. */
  asked?: { kind: SourceFindingKind; text: string; target: FindingTarget; conflict: FindingConflict };
}

export interface GuideQuestion {
  id: string;
  text: string;
  issueId?: string;
  covered?: boolean;
}

/** What using a source changed on its product, so it can be undone. `before` is missing if nothing was there. */
export interface SourceUse {
  issues: Record<string, { before?: IssueState; after?: IssueState }>;
  concepts: Record<string, { before?: ConceptVerdict; after?: ConceptVerdict }>;
  interview?: { before: ArtefactState; after: ArtefactState };
  questions: string[];
  actions: string[];
}

export interface Source {
  id: string;
  type: SourceType;
  title: string;
  with: Party;
  buildId?: string;
  at: string;
  status: "planned" | "review" | "filed";
  guide: GuideQuestion[];
  method?: CaptureMethod;
  file?: string;
  /** How people were told they were being recorded. */
  told?: string;
  /** Speech-to-text isn't connected, so audio and video get a sample transcript. */
  sample?: boolean;
  notes: string;
  speakers: Record<string, string>;
  transcript: TranscriptLine[];
  summary: string[];
  findings: SourceFinding[];
  filedAt?: string;
  use?: SourceUse;
  /** Set when it started a change instead of going on a product. */
  changeId?: string;
}

/** Something someone agreed to do, found in a source. */
export interface ActionItem {
  id: string;
  text: string;
  owner: Party;
  buildId: string;
  at: string;
  askedAt?: string;
  doneAt?: string;
}

export interface StudioState {
  sources: Source[];
  actions: ActionItem[];
  customBuilds: Build[];
  customChanges: Change[];
  builds: Record<string, BuildState>;
  changes: Record<string, ChangeState>;
  events: StudioEvent[];
  lessons: Lesson[];
  runs: RegressionRun[];
  /** Suggestion id to what the TPM did with it. */
  suggestions: Record<string, { outcome: "raised" | "dismissed"; note: string }>;
  settings: {
    integration: "unknown" | "api" | "file" | "screens";
    noteTaker: "unknown" | "teams" | "other" | "none";
    keepRecordings: "unknown" | "90" | "365" | "forever";
  };
  draft: CreateDraft | null;
  seenAt: string;
  /** What this person has seen or opened, so the app stops explaining itself. */
  prefs?: { welcomed?: boolean; moreOpen?: boolean };
}

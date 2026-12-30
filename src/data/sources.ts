import { P, TPM_NAME, partyName } from "@/data/people";
import type { Party, Source, SourceFinding, SourceType, TranscriptLine } from "@/data/types";
import { daysAgo, daysAhead } from "@/lib/dates";

/**
 * Sample transcript, used for audio and video because speech-to-text isn't connected. The screen
 * always says it is a sample.
 */
const SAMPLE: [string, number, string][] = [
  ["s1", 6, "Thanks for your time. Before we start, I'm recording this so I don't have to take notes. Is that all right?"],
  ["s2", 14, "Yes, that's fine."],
  ["s1", 130, "Who do you want to write, and who do you want to avoid?"],
  ["s2", 141, "Established firms with a clean record. Anyone with two claims in five years, refer it to me."],
  ["s1", 582, "What about a firm that depends on one large contract?"],
  ["s2", 590, "If one contract is more than 40% of their fee income, refer it. That threshold has served us well."],
  ["s1", 905, "Are there customers we should never quote for?"],
  ["s2", 912, "Decline any clients based in the US or Canada. The authority won't allow it."],
  ["s1", 1420, "How high can the limit go?"],
  ["s2", 1426, "Up to £10m. We'd like to compete for bigger firms."],
  ["s1", 1890, "Do you need cover to carry on when a firm closes?"],
  ["s2", 1901, "Yes, it needs run-off cover. I'm not sure how long, I need to check with the insurer."],
  ["s1", 2210, "And if a contractor is very small?"],
  ["s2", 2218, "Agreed, let's use a statement of facts for contractors under £1m. They only need a quick quote."],
  ["s2", 2404, "I'll send the claims figures from last year by Friday."],
];

const SAMPLE_VOICE: [string, number, string][] = [
  ["s1", 2, "Quick one while I remember."],
  ["s1", 5, "Refer any firm where one contract is more than 40% of fee income."],
  ["s1", 14, "And we need run-off cover on this one, for firms that close."],
  ["s1", 22, "I'll send the claims figures from last year by Friday."],
];

export function sampleTranscript(who: Party, type: SourceType): { lines: TranscriptLine[]; speakers: Record<string, string> } {
  if (type === "voice")
    return { lines: SAMPLE_VOICE.map(([speaker, at, text], i) => ({ id: `l${i + 1}`, speaker, at, text })), speakers: { s1: partyName(who) } };
  return {
    lines: SAMPLE.map(([speaker, at, text], i) => ({ id: `l${i + 1}`, speaker, at, text })),
    // Voices are told apart, but only named when we can be sure. The TPM names the rest.
    speakers: { s1: TPM_NAME, s2: who.role === "underwriter" ? "Speaker 2" : partyName(who) },
  };
}

const f = (
  id: string,
  kind: SourceFinding["kind"],
  text: string,
  lineId: string,
  target: SourceFinding["target"],
  status: SourceFinding["status"] = "open",
): SourceFinding => ({ id, kind, text, lineId, target, status });

export function seedSources(): Source[] {
  return [
    {
      id: "email-pi",
      type: "email",
      title: "Re: authority for tech and consultancy",
      with: P.insurer("Zurich"),
      buildId: "pi-tech",
      at: daysAgo(0, 9, 10),
      status: "review",
      guide: [],
      method: "email",
      file: "Re authority for tech and consultancy.eml",
      notes: "",
      speakers: { s1: "Tom Whitfield" },
      transcript: [
        { id: "l1", speaker: "s1", at: null, text: "The maximum fee income for contractors is £1m. We'll add it to the next version of the letter." },
        { id: "l2", speaker: "s1", at: null, text: "Decline any clients based in the US or Canada. The authority won't stretch to it." },
        { id: "l3", speaker: "s1", at: null, text: "I'll send the run-off extension by Friday." },
      ],
      summary: ["What they need: Contractors up to £1m of fee income; decline clients in the US or Canada.", "Next: Tom sends the run-off extension by Friday."],
      findings: [
        f("e1", "requirement", "The maximum fee income for contractors is £1m", "l1", { type: "part", id: "rules" }),
        f("e2", "requirement", "Decline any clients based in the US or Canada", "l2", { type: "issue", id: "us" }),
        f("e3", "action", "Send the run-off extension by Friday", "l3", { type: "person", party: P.insurer("Zurich") }),
      ],
    },
    {
      id: "voice-sole",
      type: "voice",
      title: "Sole traders: who to decline",
      with: P.underwriter,
      buildId: "cyber-sole",
      at: daysAgo(2, 17, 40),
      status: "filed",
      guide: [],
      method: "upload",
      file: "WhatsApp voice note.ogg",
      sample: true,
      notes: "",
      speakers: { s1: "Priya Nair" },
      transcript: [{ id: "l1", speaker: "s1", at: 3, text: "For sole traders, decline anyone who handles card payments themselves. Everything else can go straight through." }],
      summary: ["Decline sole traders who handle card payments themselves."],
      findings: [f("v1", "requirement", "Decline anyone who handles card payments themselves", "l1", { type: "part", id: "rules" }, "accepted")],
      filedAt: daysAgo(2, 18),
    },
    {
      id: "int-pi",
      type: "interview",
      title: "Professional indemnity: who we write and refer",
      with: P.underwriter,
      buildId: "pi-tech",
      at: daysAhead(1),
      status: "planned",
      guide: [
        { id: "g1", text: "What share of fee income from one large contract needs a referral?", issueId: "contract" },
        { id: "g2", text: "Should clients in the US or Canada be declined?", issueId: "us" },
        { id: "g3", text: "Should small contractors use a statement of facts?" },
        { id: "g4", text: "Who do you want to write, and who do you want to avoid?" },
        { id: "g5", text: "Is run-off cover needed when a firm closes?" },
      ],
      notes: "",
      speakers: {},
      transcript: [],
      summary: [],
      findings: [],
    },
    {
      id: "int-charity",
      type: "interview",
      title: "First conversation: cyber for charities",
      with: P.underwriter,
      at: daysAgo(1, 14),
      status: "review",
      guide: [],
      method: "transcript",
      file: "cyber-charities.vtt",
      told: "Told at the start of the call",
      notes: "",
      speakers: { s1: TPM_NAME, s2: "Priya Nair" },
      transcript: [
        { id: "l1", speaker: "s1", at: 12, text: "You mentioned charities keep asking for cyber cover." },
        { id: "l2", speaker: "s2", at: 20, text: "They do. Small ones need cover up to £500k, nothing bigger to start with." },
        { id: "l3", speaker: "s1", at: 95, text: "Would you want to see every case?" },
        { id: "l4", speaker: "s2", at: 101, text: "No. Refer only charities holding health records. The rest can go straight through." },
        { id: "l5", speaker: "s2", at: 240, text: "I'll ask AXA whether the current authority stretches to charities." },
      ],
      summary: [
        "Charities are asking for cyber cover. Start with limits up to £500k.",
        "Only charities holding health records need an underwriter.",
        "Next: Priya asks AXA if the current authority covers charities.",
      ],
      findings: [
        f("c1", "requirement", "Small charities need cover up to £500k", "l2", { type: "part", id: "rules" }),
        f("c2", "requirement", "Refer only charities holding health records", "l4", { type: "part", id: "rules" }),
        f("c3", "action", "Ask AXA whether the current authority stretches to charities", "l5", { type: "person", party: P.underwriter }),
      ],
    },
    {
      id: "int-startups",
      type: "interview",
      title: "Start-ups: trading age and referrals",
      with: P.underwriter,
      buildId: "mlp-startups",
      at: daysAgo(8, 11),
      status: "filed",
      guide: [
        { id: "g1", text: "How long can a company have traded and still count as a start-up?", covered: true },
        { id: "g2", text: "Is any case referred, or all automatic?", covered: true },
      ],
      method: "upload",
      file: "startups-call.m4a",
      told: "Told in the meeting invite",
      sample: true,
      notes: "Priya wants no referrals at all on this one",
      speakers: { s1: TPM_NAME, s2: "Priya Nair" },
      transcript: [
        { id: "l1", speaker: "s1", at: 40, text: "How long can a company have traded and still count as a start-up?" },
        { id: "l2", speaker: "s2", at: 47, text: "It must be under 3 years. That's what the authority says." },
        { id: "l3", speaker: "s1", at: 300, text: "Do you want to see any of these?" },
        { id: "l4", speaker: "s2", at: 306, text: "None. If it isn't clean, decline it. It has to be automatic." },
      ],
      summary: ["Start-ups are companies trading for under 3 years.", "No referrals. Anything that isn't clean is declined."],
      findings: [
        f("s1", "requirement", "Trading for under 3 years", "l2", { type: "part", id: "questions" }, "accepted"),
        f("s2", "decision", "No referrals; decline anything that isn't clean", "l4", { type: "part", id: "rules" }, "accepted"),
      ],
      filedAt: daysAgo(8, 14),
    },
  ];
}

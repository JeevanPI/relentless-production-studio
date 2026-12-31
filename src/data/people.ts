import type { Agent, AgentId, Party, Role } from "@/data/types";

export const AGENTS: Agent[] = [
  {
    id: "planner",
    name: "Planner",
    replaces: "Product Owner",
    job: "Plans the work, tracks what's missing, and drafts your messages to people.",
    knows: ["The steps for new products and changes", "Who approves what", "All work in progress"],
  },
  {
    id: "analyst",
    name: "Analyst",
    replaces: "Business Analyst",
    job: "Reads everything you add, sorts it, and finds gaps and clashes.",
    knows: ["Underwriting guidelines", "Authority letters", "Insurance concepts"],
  },
  {
    id: "journey",
    name: "Journey",
    replaces: "UX Designer",
    job: "Drafts the question set, forms and the broker's journey.",
    knows: ["Question library", "Form layouts", "Each variant's trading route"],
  },
  {
    id: "builder",
    name: "Builder",
    replaces: "Developer",
    job: "Writes the product definition as code; rebuilds it on every change.",
    knows: ["Product structure by class", "Rating workbook format", "Referral library"],
  },
  {
    id: "test",
    name: "Test",
    replaces: "Quality Assurance",
    job: "Re-tests every price, rule, form and journey.",
    knows: ["Workbook worked examples", "Rule test cases", "Broker journeys"],
  },
  {
    id: "writer",
    name: "Writer",
    replaces: "Documentation",
    job: "Keeps product documentation in line with what is live.",
    knows: ["Document templates", "What is live, by version"],
  },
  {
    id: "watch",
    name: "Watch",
    replaces: "Support",
    job: "Watches live products and platform releases; suggests changes.",
    knows: ["Platform release notes", "Regression pack", "How live products are used"],
  },
];

export function agent(id: AgentId): Agent {
  return AGENTS.find((item) => item.id === id) ?? AGENTS[0];
}

export const TPM_NAME = "Alex Morgan";

/** Illustrative people the TPM gets things from. None of them uses Product Studio. */
const NAMES: Record<Exclude<Role, "insurer">, string> = {
  tpm: TPM_NAME,
  underwriter: "Priya Nair",
  actuary: "Daniel Osei",
  compliance: "Ruth Calder",
  marketing: "Sam Ellery",
  training: "Marcus Reid",
  platform: "Platform support desk",
  aggregator: "QuoteBridge partner team",
};

const INSURER_CONTACTS: Record<string, string> = {
  AXA: "Helen Marsh",
  Zurich: "Tom Whitfield",
};

const TITLES: Record<Role, string> = {
  tpm: "Technical Product Manager",
  underwriter: "Lead underwriter",
  insurer: "Insurer",
  actuary: "Actuary",
  compliance: "Compliance manager",
  marketing: "Marketing",
  training: "Underwriting training lead",
  platform: "Trading platform provider",
  aggregator: "Aggregator partner",
};

export const P = {
  tpm: { role: "tpm" } as Party,
  underwriter: { role: "underwriter" } as Party,
  actuary: { role: "actuary" } as Party,
  compliance: { role: "compliance" } as Party,
  marketing: { role: "marketing" } as Party,
  training: { role: "training" } as Party,
  platform: { role: "platform" } as Party,
  aggregator: { role: "aggregator" } as Party,
  insurer: (carrier: string): Party => ({ role: "insurer", carrier }),
};

export function partyName(party: Party): string {
  if (party.role === "insurer") {
    return INSURER_CONTACTS[party.carrier ?? ""] ?? `${party.carrier ?? "Insurer"} contact`;
  }
  return NAMES[party.role];
}

export function partyTitle(party: Party): string {
  return party.role === "insurer" && party.carrier ? party.carrier : TITLES[party.role];
}

/** "Priya Nair (Lead underwriter)". */
export function partyLabel(party: Party): string {
  return party.role === "tpm" ? "You" : `${partyName(party)} (${partyTitle(party)})`;
}

export function sameParty(a: Party, b: Party): boolean {
  return a.role === b.role && (a.role !== "insurer" || a.carrier === b.carrier);
}

export const firstName = (party: Party) => partyName(party).split(" ")[0];

/** Everyone the TPM may need something from on a product with this insurer. */
export function contactsFor(carrier: string): Party[] {
  return [P.underwriter, P.insurer(carrier), P.actuary, P.compliance, P.marketing, P.training, P.aggregator];
}

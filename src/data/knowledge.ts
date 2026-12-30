import type { InsuranceClass } from "@/data/types";

/** The knowledge base the agents work from (illustrative). */

export const PRODUCT_PARTS: { part: string; what: string; example: string }[] = [
  { part: "Questions", what: "What the broker is asked, page by page", example: "Cyber · Full evaluation" },
  { part: "Rules", what: "Who is declined and who is referred to an underwriter", example: "MLP · Companies" },
  { part: "Rating", what: "The actuary's workbook, as code", example: "Cyber · Full evaluation" },
  { part: "Documents", what: "Quote, referred quote, schedule and wording", example: "MLP · Companies" },
  { part: "Hidden fields", what: "Rating details stored for reports", example: "Cyber · Full evaluation" },
  { part: "Variants", what: "Versions of the product for different customers", example: "Cyber (3 variants)" },
];

export const CLASS_DIFFERENCES: { line: InsuranceClass; differs: string; concepts: string[] }[] = [
  {
    line: "Cyber",
    differs: "Three variants, including one joined to an aggregator. Wording written in-house.",
    concepts: ["Statement of facts", "Retroactive date", "Aggregator splice"],
  },
  {
    line: "Management Liability",
    differs: "One wording each for companies, charities and residents' associations, all from the insurer.",
    concepts: ["Retroactive date", "Run-off"],
  },
  {
    line: "Haulage Motor Fleet",
    differs: "Manually traded. An underwriter reviews every fact finder.",
    concepts: ["Fleet schedule", "Claims experience", "Burning cost"],
  },
];

export const QUESTION_LIBRARY = [
  { id: "Q-EXP-02", text: "Main rating figure (turnover, assets, fee income)", type: "Number", used: 6 },
  { id: "Q-CLM-01", text: "Any claims in the last 5 years?", type: "None, 1, 2 or more", used: 7 },
  { id: "Q-TER-01", text: "Where are your customers based?", type: "Choice", used: 4 },
  { id: "Q-VULN-01", text: "Could this customer be considered vulnerable?", type: "Yes or no", used: 0 },
  { id: "Q-TRD-01", text: "How long has the business been trading?", type: "Years", used: 6 },
  { id: "Q-MFA-01", text: "Is multi-factor authentication on for all remote access?", type: "Yes or no", used: 3 },
];

export const REFERRAL_LIBRARY = [
  { id: "REF-07", text: "Customer circumstances need review", when: "2 or more claims in 5 years, or the underwriter should look at their circumstances", used: 6, rate: "71% accepted" },
  { id: "REF-12", text: "New business", when: "Trading for less than 1 year", used: 5, rate: "88% accepted" },
  { id: "REF-CY-09", text: "Several offices", when: "More than 3 offices", used: 1, rate: "100% accepted" },
  { id: "REF-21", text: "High limit", when: "Limit within 10% of the authority", used: 6, rate: "64% accepted" },
  { id: "REF-VULN-01", text: "Vulnerable customer", when: "Broker answers yes", used: 0, rate: "New" },
];

export const TEMPLATE_LIBRARY = [
  { name: "Quote summary", owner: "Marketing", used: 7, updated: "Nov 2026" },
  { name: "Referred quote", owner: "Marketing", used: 5, updated: "Nov 2026" },
  { name: "Policy schedule", owner: "Product team", used: 7, updated: "Sep 2026" },
  { name: "Insurance product summary", owner: "Compliance", used: 7, updated: "Jun 2026" },
];

export const CONCEPT_LIBRARY = [
  { name: "Run-off", text: "Cover that carries on after a business stops trading.", seen: "MLP" },
  { name: "Retroactive date", text: "Claims-made cover only answers for work after this date.", seen: "Cyber, MLP" },
  { name: "Statement of facts", text: "Facts that keep riskier businesses out, so the rest trades automatically.", seen: "Cyber" },
  { name: "Excess", text: "The part of each claim the customer pays.", seen: "All" },
  { name: "Aggregator splice", text: "Joining our definition to a partner's.", seen: "Cyber" },
  { name: "Hidden fields", text: "Form fields that store rating details for reports.", seen: "All" },
];

export const SIGN_OFF_MATRIX: {
  item: string;
  prepares: string;
  signs: string;
  when: string;
  fixed: "Fixed" | "To confirm";
}[] = [
  { item: "Authority letter", prepares: "Insurer", signs: "Insurer", when: "With the finished product, or earlier", fixed: "Fixed" },
  { item: "Underwriting guidelines", prepares: "Lead underwriter", signs: "Lead underwriter", when: "With the finished product, or earlier", fixed: "To confirm" },
  { item: "Question set", prepares: "Lead underwriter", signs: "Lead underwriter", when: "With the finished product, or earlier", fixed: "To confirm" },
  { item: "Policy wording", prepares: "Insurer or in-house", signs: "Insurer", when: "With the finished product, or earlier", fixed: "Fixed" },
  { item: "Rating workbook", prepares: "Actuary", signs: "Lead underwriter", when: "With the finished product, or earlier", fixed: "To confirm" },
  { item: "Finished product: 1st", prepares: "Agents", signs: "Technical Product Manager", when: "After every test passes", fixed: "Fixed" },
  { item: "Finished product: 2nd", prepares: "Agents", signs: "Lead underwriter", when: "After the TPM", fixed: "Fixed" },
  { item: "Finished product: 3rd", prepares: "Agents", signs: "Insurer", when: "After the lead underwriter", fixed: "Fixed" },
  { item: "PDF forms in circulation", prepares: "Marketing", signs: "Insurer", when: "Before the change is released", fixed: "Fixed" },
];

export const ENVIRONMENTS = [
  { name: "Development", use: "Agents rebuild here as often as they like", access: "Agents read and write" },
  { name: "Test", use: "Every check runs here before anything is approved", access: "Agents read and write" },
  { name: "Live", use: "Brokers quote and bind here", access: "Agents can only read. Releases need your approval" },
];

export const GUARDRAILS = [
  {
    title: "Nothing goes live without you",
    text: "Agents can't release to the live platform. Only a release you approve goes through.",
  },
  {
    title: "Nothing reaches the insurer without you",
    text: "The approval pack isn't ready until you and the lead underwriter have approved. You send it yourself.",
  },
  {
    title: "Prices are checked against fixed answers",
    text: "Every price is compared to the actuary's worked examples, to the penny. The AI never judges a price.",
  },
  {
    title: "Only what was tested can be approved",
    text: "Approval stays locked until every test passes on the current version.",
  },
  {
    title: "A change clears the approvals",
    text: "If anything changes after an approval, everyone has to approve again.",
  },
  {
    title: "Everything is recorded",
    text: "Each decision, approval, rebuild and test is kept with who and when. Records can't be edited.",
  },
];

/** Days from brief to live for products already launched, before Product Studio (illustrative). */
export const PAST_LAUNCHES = [
  { name: "Cyber (first two variants)", days: 268 },
  { name: "MLP · Companies", days: 214 },
  { name: "MLP · Charities and Residents'", days: 187 },
  { name: "Cyber · Aggregator", days: 203 },
];

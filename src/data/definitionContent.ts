import type { InsuranceClass, TradingRoute } from "@/data/types";

/** The full questions, rules and rating factors behind a drafted product. Illustrative, like everything else here. */

type Row = [question: string, answer: string, from: string];

const NEW = "New";
const YES_NO = "Yes or no";

/** Ten questions only this class asks. */
const CLASS_QUESTIONS: Record<InsuranceClass, [string, string][]> = {
  Cyber: [
    ["Is multi-factor authentication on for all remote access?", YES_NO],
    ["How often is important data backed up?", "Daily, weekly, less often"],
    ["Is at least one backup kept offline?", YES_NO],
    ["Are security updates installed within 30 days?", YES_NO],
    ["How many customer records are held?", "Number"],
    ["Are card payments taken?", "No, through a provider, directly"],
    ["Is anti-virus software on every device?", YES_NO],
    ["Do staff get security training every year?", YES_NO],
    ["Are bank detail changes checked by phone?", YES_NO],
    ["Is there a written plan for a cyber attack?", YES_NO],
  ],
  "Management Liability": [
    ["What was last year's profit or loss?", "Amount"],
    ["How many directors or trustees are there?", "Number"],
    ["Has any director been disqualified?", YES_NO],
    ["Is a sale, merger or share issue planned?", YES_NO],
    ["Have there been redundancies in the last 12 months?", YES_NO],
    ["Are employment contracts given to all staff?", YES_NO],
    ["Do two people approve every payment over £5,000?", YES_NO],
    ["Are the accounts checked by an accountant?", YES_NO],
    ["Does anyone own more than 25% of the business?", YES_NO],
    ["Is there a written health and safety policy?", YES_NO],
  ],
  "Professional Indemnity": [
    ["What services do you provide?", "Choice, with share of income"],
    ["What is your largest contract worth?", "Amount"],
    ["What share of income comes from one client?", "Percentage"],
    ["Is a written contract used every time?", YES_NO],
    ["Do contracts limit your liability?", "Always, sometimes, never"],
    ["Do you use subcontractors?", YES_NO],
    ["Do subcontractors have their own cover?", YES_NO],
    ["What professional qualifications are held?", "Text"],
    ["Is work checked by a second person?", YES_NO],
    ["Do you have this cover today, and since when?", "Yes with a date, or no"],
  ],
  "Haulage Motor Fleet": [
    ["How many vehicles are there of each type?", "Table"],
    ["How many drivers are under 25?", "Number"],
    ["What goods are carried?", "Choice"],
    ["Are dangerous goods carried?", YES_NO],
    ["How far do vehicles usually travel?", "Local, national, abroad"],
    ["What is the operator's licence number?", "Text"],
    ["What is the operator compliance risk score?", "Green, amber, red"],
    ["Are cameras or trackers fitted?", "All, some, none"],
    ["Where are vehicles kept overnight?", "Address and security"],
    ["Are driving licences checked every 6 months?", YES_NO],
  ],
  Property: [
    ["What is the full address of each property?", "Table"],
    ["What year was each one built?", "Year"],
    ["What are the walls and roof made of?", "Choice"],
    ["Is any property empty for more than 30 days?", YES_NO],
    ["What kind of tenants live there?", "Choice"],
    ["Is there any flat roof over 20%?", YES_NO],
    ["Has any property flooded before?", YES_NO],
    ["Are gas and electrical certificates up to date?", YES_NO],
    ["Are there smoke alarms on every floor?", YES_NO],
    ["Is any building work planned?", YES_NO],
  ],
  Other: [
    ["What are the main activities?", "Choice"],
    ["What share of work is away from your premises?", "Percentage"],
    ["Do you use subcontractors?", YES_NO],
    ["Do you make or import products?", YES_NO],
    ["Is any work done at height?", YES_NO],
    ["Are written risk assessments kept?", YES_NO],
    ["Is staff training recorded?", YES_NO],
    ["Do you hold any trade accreditation?", "Text"],
    ["Is equipment serviced every year?", YES_NO],
    ["Do you work in the public sector?", YES_NO],
  ],
};

export interface ClassRule {
  id: string;
  when: string;
  /** The question it reads, word for word as above. */
  question: string;
  applies: (answer: string, all: Record<string, string>) => boolean;
}
const is = (value: string) => (answer: string) => answer === value;
const above = (limit: number) => (answer: string) => Number(answer) > limit;
const below = (limit: number) => (answer: string) => answer.trim() !== "" && Number(answer) < limit;

/** What sends a case to an underwriter for this class only. The thresholds are examples, for the lead underwriter to confirm. */
export const CLASS_RULES: Record<InsuranceClass, ClassRule[]> = {
  Property: [
    { id: "REF-PRP-01", when: "A property is empty for more than 30 days", question: "Is any property empty for more than 30 days?", applies: is("Yes") },
    { id: "REF-PRP-02", when: "A property has flooded before", question: "Has any property flooded before?", applies: is("Yes") },
    { id: "REF-PRP-03", when: "More than 20% of a roof is flat", question: "Is there any flat roof over 20%?", applies: is("Yes") },
    { id: "REF-PRP-04", when: "Built before 1900", question: "What year was each one built?", applies: below(1900) },
    { id: "REF-PRP-05", when: "Gas or electrical certificates are out of date", question: "Are gas and electrical certificates up to date?", applies: is("No") },
    { id: "REF-PRP-06", when: "Smoke alarms are missing from a floor", question: "Are there smoke alarms on every floor?", applies: is("No") },
    { id: "REF-PRP-07", when: "Building work is planned", question: "Is any building work planned?", applies: is("Yes") },
  ],
  Cyber: [
    { id: "REF-CYB-01", when: "Multi-factor authentication isn't on for all remote access", question: "Is multi-factor authentication on for all remote access?", applies: is("No") },
    { id: "REF-CYB-02", when: "Data is backed up less often than weekly", question: "How often is important data backed up?", applies: is("Less often") },
    { id: "REF-CYB-03", when: "No backup is kept offline", question: "Is at least one backup kept offline?", applies: is("No") },
    { id: "REF-CYB-04", when: "Security updates take longer than 30 days", question: "Are security updates installed within 30 days?", applies: is("No") },
    { id: "REF-CYB-05", when: "More than 100,000 customer records are held", question: "How many customer records are held?", applies: above(100_000) },
    { id: "REF-CYB-06", when: "Card payments are taken directly", question: "Are card payments taken?", applies: is("Directly") },
    { id: "REF-CYB-07", when: "Bank detail changes aren't checked by phone", question: "Are bank detail changes checked by phone?", applies: is("No") },
  ],
  "Management Liability": [
    { id: "REF-MLP-01", when: "The business made a loss last year", question: "What was last year's profit or loss?", applies: below(0) },
    { id: "REF-MLP-02", when: "A director has been disqualified", question: "Has any director been disqualified?", applies: is("Yes") },
    { id: "REF-MLP-03", when: "A sale, merger or share issue is planned", question: "Is a sale, merger or share issue planned?", applies: is("Yes") },
    { id: "REF-MLP-04", when: "Redundancies in the last 12 months", question: "Have there been redundancies in the last 12 months?", applies: is("Yes") },
    { id: "REF-MLP-05", when: "One person can approve payments over £5,000", question: "Do two people approve every payment over £5,000?", applies: is("No") },
  ],
  "Professional Indemnity": [
    { id: "REF-PI-01", when: "One client is more than 40% of income", question: "What share of income comes from one client?", applies: above(40) },
    { id: "REF-PI-02", when: "Work is done without a written contract", question: "Is a written contract used every time?", applies: is("No") },
    { id: "REF-PI-03", when: "Contracts never limit liability", question: "Do contracts limit your liability?", applies: is("Never") },
    { id: "REF-PI-04", when: "Subcontractors are used without their own cover", question: "Do subcontractors have their own cover?", applies: (own, all) => own === "No" && all["Do you use subcontractors?"] === "Yes" },
  ],
  "Haulage Motor Fleet": [
    { id: "REF-HMF-01", when: "More than 2 drivers are under 25", question: "How many drivers are under 25?", applies: above(2) },
    { id: "REF-HMF-02", when: "Dangerous goods are carried", question: "Are dangerous goods carried?", applies: is("Yes") },
    { id: "REF-HMF-03", when: "Vehicles travel abroad", question: "How far do vehicles usually travel?", applies: is("Abroad") },
    { id: "REF-HMF-04", when: "The operator compliance risk score is red", question: "What is the operator compliance risk score?", applies: is("Red") },
    { id: "REF-HMF-05", when: "Driving licences aren't checked every 6 months", question: "Are driving licences checked every 6 months?", applies: is("No") },
  ],
  Other: [
    { id: "REF-GEN-01", when: "More than half the work is away from the premises", question: "What share of work is away from your premises?", applies: above(50) },
    { id: "REF-GEN-02", when: "Products are made or imported", question: "Do you make or import products?", applies: is("Yes") },
    { id: "REF-GEN-03", when: "Work is done at height", question: "Is any work done at height?", applies: is("Yes") },
    { id: "REF-GEN-04", when: "No written risk assessments are kept", question: "Are written risk assessments kept?", applies: is("No") },
  ],
};

const lib = (id: string) => `Library ${id}`;

const about = (exposure: string): Row[] => [
  ["What is the legal name of the business?", "Text", lib("Q-BUS-01")],
  ["What is the company number?", "Text", lib("Q-BUS-02")],
  ["What is the main address?", "Address", lib("Q-BUS-03")],
  ["What does the business do?", "Trade list", lib("Q-BUS-04")],
  [exposure, "Number", lib("Q-EXP-02")],
  ["How long has the business been trading?", "Years", lib("Q-TRD-01")],
  ["How many people work there?", "Number", lib("Q-BUS-05")],
  ["How many offices or sites are there?", "Number", lib("Q-BUS-06")],
  ["Where are your customers based?", "UK, EU, US or Canada, elsewhere", lib("Q-TER-01")],
];
const history: Row[] = [
  ["Any claims in the last 5 years?", "None, 1, 2 or more", lib("Q-CLM-01")],
  ["What did each claim cost?", "Table", lib("Q-CLM-02")],
  ["Do you know of anything that could lead to a claim?", YES_NO, lib("Q-CLM-03")],
  ["Has an insurer ever refused or cancelled cover?", YES_NO, lib("Q-CLM-04")],
  ["Has anyone in charge been bankrupt or insolvent?", YES_NO, lib("Q-CLM-05")],
  ["Has anyone in charge been convicted of an offence?", YES_NO, lib("Q-CLM-06")],
];
const cover: Row[] = [
  ["What limit do you need?", "£1m, £2m, £5m", NEW],
  ["What excess would you like?", "£500, £1,000, £2,500", NEW],
  ["When should cover start?", "Date", lib("Q-COV-01")],
  ["Who is the insurer today?", "Text", lib("Q-COV-02")],
  ["What do you pay today?", "Amount", NEW],
  ["Are any optional covers needed?", "Choice", NEW],
];
const declaration: Row[] = [
  ["Could this customer be considered vulnerable?", YES_NO, lib("Q-VULN-01")],
  ["Is everything above true and complete?", "Confirm", lib("Q-DEC-01")],
  ["Has the customer agreed to how their data is used?", "Confirm", lib("Q-DEC-02")],
  ["Who completed this form?", "Name and email", lib("Q-DEC-03")],
];

const STATEMENTS: Row[] = [
  ["The business is based in the UK", "True or false", lib("SOF-01")],
  ["It has no customers in the US or Canada", "True or false", lib("SOF-02")],
  ["It has been trading for at least 1 year", "True or false", lib("SOF-03")],
  ["It has had no more than 1 claim in 5 years", "True or false", lib("SOF-04")],
  ["No insurer has refused or cancelled cover", "True or false", lib("SOF-05")],
  ["Nobody in charge has been bankrupt or insolvent", "True or false", NEW],
  ["Nobody in charge has been convicted of an offence", "True or false", NEW],
  ["Nothing is known that could lead to a claim", "True or false", NEW],
  ["It does only the work described in the application", "True or false", NEW],
];
export const STATEMENTS_PAGE = "Statement of facts";
/** The questions a short, automatic form keeps. */
const SHORT = ["Q-BUS-01", "Q-BUS-03", "Q-BUS-04", "Q-EXP-02", "Q-BUS-05", "Q-VULN-01", "Q-COV-01", "Q-DEC-01"].map(lib);

export const QUESTION_COLUMNS = ["Page", "Question", "Answer", "Where from"];

export function questionRows(line: InsuranceClass, trading: TradingRoute, exposure: string): string[][] {
  const pages: [string, Row[]][] = [
    ["About the business", about(exposure)],
    [line === "Other" ? "Activities" : line, CLASS_QUESTIONS[line].map(([q, a]): Row => [q, a, NEW])],
    ["Claims and history", history],
    ["Cover", cover],
    ["Declaration", declaration],
  ];
  const full = pages.flatMap(([page, rows]) => rows.map((r) => [page, ...r]));
  if (trading !== "automatic") return full;
  return [
    ...STATEMENTS.map((r) => [STATEMENTS_PAGE, ...r]),
    ...full.filter((r) => SHORT.includes(r[3]) || r[1] === cover[0][0] || r[1] === cover[1][0]),
  ];
}

export function ruleRows(line: InsuranceClass, trading: TradingRoute): string[][] {
  const decline = [
    ["DEC-01", "Customers in the US or Canada"],
    ["DEC-02", "Limit above the authority"],
    trading === "automatic" ? ["DEC-03", "Any statement of fact isn't true"] : ["DEC-03", "Business based outside the UK"],
    ["DEC-04", "Someone in charge has been bankrupt or insolvent"],
    ["DEC-05", "Unspent conviction for fraud or dishonesty"],
    ["DEC-06", "Business is larger than the authority allows"],
    ["DEC-07", "Trade is on the insurer's excluded list"],
    ["DEC-08", "Start date more than 30 days in the past"],
    ["DEC-09", "Customer or owner is on a sanctions list"],
  ].map((r) => [...r, "Decline", NEW]);
  if (trading === "automatic") return decline;
  if (trading === "manual") return [...decline, ["REF-ALL", "Every case that isn't declined", "Refer", NEW]];
  const refer = [
    ["REF-07", "2 or more claims in 5 years", "Library"],
    ["REF-VULN-01", "Customer may be vulnerable", "Library"],
    ["REF-12", "Trading less than 1 year", "Library"],
    ["REF-21", "Limit within 10% of the authority", "Library"],
    ["REF-N01", "An insurer has refused or cancelled cover", NEW],
    ["REF-N02", "Something is known that could lead to a claim", NEW],
    ["REF-N03", "Any single claim above £25,000", NEW],
    ["REF-N04", "Customers outside the UK, EU, US and Canada", NEW],
    ["REF-N05", "More than 250 people work there", NEW],
    ["REF-N06", "More than 5 offices or sites", NEW],
    ["REF-N07", "Trade needs a specialist to look at it", NEW],
    ["REF-N08", "Start date in the past, up to 30 days", NEW],
    ["REF-N09", "Limit above £2m", NEW],
    ["REF-N10", "Price is more than 25% below what they pay today", NEW],
  ].map(([id, when, from]) => [id, when, "Refer", from]);
  return [...decline, ...refer, ...CLASS_RULES[line].map((r) => [r.id, r.when, "Refer", NEW])];
}

export const MINIMUM = "Minimum premium";

export function ratingRows(exposure: string): string[][] {
  return [
    [exposure, "Sets the base premium", "Base!B4:C18"],
    ["Trade", "Low ×0.90, medium ×1.00, high ×1.40", "Trades!A2:C214"],
    ["Claims in the last 5 years", "+10% per claim", "Loadings!B3"],
    ["Limit", "£1m ×1.00, £2m ×1.30, £5m ×1.85", "Limits!B2:C4"],
    ["Excess", "£500 ×1.00, £1,000 ×0.95, £2,500 ×0.88", "Limits!B7:C9"],
    ["Territory", "EU ×1.10", "Loadings!B9"],
    ["Years trading", "Under 3 years ×1.15", "Loadings!B12"],
    ["People", "Over 50 ×1.05, over 100 ×1.12", "Loadings!B15:C16"],
    ["Optional covers", "+£45.00 each", "Loadings!B19"],
    [MINIMUM, "£250.00", "Base!B22"],
  ];
}

/** Any table of a definition, written out in full as code. */
export function asCode(name: string, columns: string[], rows: string[][]): string {
  const key = (c: string) => c.toLowerCase().replace(/[^a-z0-9]+/g, "_");
  if (!rows.length) return `${key(name)}: []`;
  return `${key(name)}:\n${rows.map((r) => r.map((cell, i) => `${i ? "    " : "  - "}${key(columns[i])}: ${JSON.stringify(cell)}`).join("\n")).join("\n")}`;
}

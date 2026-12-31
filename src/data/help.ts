import { CONCEPT_LIBRARY } from "@/data/knowledge";

/** Plain-language help: what each page is for, and the words the insurance world uses. */

export const PAGE_HELP: { path: string; title: string; what: string; how: string[] }[] = [
  { path: "/inbox", title: "To do", what: "One list of everything that needs you, from every product and change.", how: ["Work from the top: the first group is holding something up.", "Each line opens the exact place to act.", "Follow-ups lists what you need from people, with a message drafted for each of them."] },
  { path: "/add", title: "Add information", what: "The way in for anything you've been given.", how: ["Drop in several files at once, or paste an email.", "The Analyst agent says what each one is. Correct it if it's wrong.", "Nothing is used on a product until you've checked what was found."] },
  { path: "/create", title: "Create product", what: "Five short steps to start a new product.", how: ["Only the name, class, insurer and a short brief are needed.", "It saves as you go, so you can leave and come back.", "Add documents now or later."] },
  { path: "/builds/", title: "A new product", what: "Everything about one product, in six steps from brief to live.", how: ["Work from left to right. The card at the top says what it needs and what finishes the step.", "Select any step to look at it. You can't approve or test anything there until the steps before it are finished.", "Other people don't sign in. You ask for their approval, then record it here.", "Each person approves once. It covers the product and the documents they are responsible for.", "Changing something after an approval clears the approvals, so nobody has approved an old version."] },
  { path: "/builds", title: "New products", what: "Products you're building that aren't live yet.", how: ["Open one to carry on where you left it.", "Switch to By step to see where they bunch up."] },
  { path: "/products", title: "Existing products", what: "Products that brokers can already use.", how: ["Open one and select What was built to see every question, rule, price factor and document.", "To alter one, raise a change. Live products are never edited directly."] },
  { path: "/changes/new", title: "Raise a change", what: "Tell the agents what should be different on a live product.", how: ["Describe it in your own words.", "The agents work out every product and document it touches before anything is edited."] },
  { path: "/changes/", title: "A change", what: "One change to live products, in six steps from impact to release.", how: ["Resolve the points in the plan first.", "Ask people to do what the agents can't, and mark it done when they have.", "It goes to every affected product together."] },
  { path: "/changes", title: "Changes", what: "Every change to products that are already live.", how: ["Open one to carry on.", "The suggested order stops one change undoing another."] },
  { path: "/sources/", title: "A source", what: "Turn an email, conversation or note into requirements, without retyping anything.", how: ["Each item links to the exact words it came from.", "Keep or discard each thing that was found.", "Then use what you kept, and you go straight back to the product.", "Used the wrong thing? Open it and select Undo.", "For an interview, add the conversation in one way only. The questions are there to help you on the call."] },
  { path: "/sources", title: "Sources", what: "Everything you've gathered: emails, interviews, voice notes, notes and documents.", how: ["Anything that still needs checking is at the top.", "Plan an interview to get suggested questions first."] },
  { path: "/portfolio", title: "Progress reports", what: "All work on one page, and where the time goes.", how: ["All work shows dates side by side.", "Report to share is a plain version you can download and send."] },
  { path: "/watch", title: "Platform checks", what: "Live products are tested again whenever the trading platform is updated.", how: ["A failing product links to the change that fixes it.", "Suggestions come from how brokers use the products."] },
  { path: "/audit", title: "Audit trail", what: "What you and the agents did, and when. Nothing here can be edited.", how: ["Approvals show how each person gave them.", "Filter it, or download it for an audit."] },
  { path: "/knowledge", title: "Knowledge base", what: "What the agents work from: questions, rules, templates and who approves what.", how: ["Check Lessons to choose what the agents learn from your corrections."] },
  { path: "/agents", title: "AI team", what: "The seven AI agents that do the work, and the roles they replace.", how: ["Agents read, draft, test and watch. Only you approve.", "Select What it did to see everything an agent read and changed."] },
];

export const DASHBOARD_HELP = {
  title: "Dashboard",
  what: "Where to start each day. It always shows the one most useful thing to do next.",
  how: ["Do the item in the dark panel first, then the list below it.", "Add information whenever someone sends you something.", "People to follow up shows who you're waiting on, or still need to ask."],
};

export function helpFor(pathname: string) {
  return PAGE_HELP.find((p) => (p.path.endsWith("/") ? pathname.startsWith(p.path) : pathname === p.path)) ?? DASHBOARD_HELP;
}

export const WORDS: { word: string; means: string }[] = [
  { word: "Agent", means: "An AI helper that does one job a person used to do, such as reading documents or testing prices. It drafts; you approve." },
  { word: "Aggregator", means: "A partner's website where brokers compare insurers. Our product has to fit their form." },
  { word: "Bind", means: "To start the policy. The customer has said yes and is now covered." },
  { word: "Approval pack", means: "One file with everything the insurer needs. You email it, then record their approval." },
  { word: "Authority letter", means: "The insurer's permission: what we may write, and up to what limit." },
  { word: "Broker", means: "The person who buys insurance for a customer, and fills in our form." },
  { word: "Clash", means: "Two documents that say different things about the same point." },
  { word: "Class of insurance", means: "The kind of cover, such as Cyber or Property." },
  { word: "Decline", means: "The product says no automatically." },
  { word: "Definition", means: "The whole product written down: questions, rules, prices and documents." },
  { word: "Gap", means: "Something no document covers yet." },
  { word: "Rating workbook", means: "The actuary's spreadsheet that works out the price." },
  { word: "MLP", means: "Our Management Liability products: one each for companies, charities and residents' associations." },
  { word: "Referral", means: "An unusual case that an underwriter looks at before there's a price." },
  { word: "Regression test", means: "Testing everything again, to prove a change hasn't broken something else." },
  { word: "Approval", means: "A named person agreeing to one exact version. You give your own here, and record everyone else's." },
  { word: "Follow-up", means: "Something you need from a person: a document, an answer, an approval or a task." },
  { word: "Source", means: "Anything you gathered that the agents read: an email, interview, voice note or notes." },
  { word: "Trading platform", means: "The system brokers use to get quotes and buy. Ours is Insly." },
  { word: "Trading route", means: "How a product is traded: automatically, online with referrals, through an aggregator, or manually. It decides what the agents build." },
  { word: "Variant", means: "A version of the product for one kind of customer, with its own questions or trading route." },
  ...CONCEPT_LIBRARY.map((c) => ({ word: c.name, means: c.text })),
].sort((a, b) => a.word.localeCompare(b.word));

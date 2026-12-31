import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { Dialog } from "radix-ui";
import { useHelp } from "@/components/layout/helpContext";
import { WORDS } from "@/data/help";
import { QUESTION_LIBRARY, REFERRAL_LIBRARY } from "@/data/knowledge";
import { P, partyName, partyTitle } from "@/data/people";
import { SOURCE_TYPES } from "@/data/sourceTypes";
import { allBuilds, allChanges, buildPath, changePath, inbox, liveProducts, productPath } from "@/domain/studio";
import { cn } from "@/lib/cn";
import { useStudio } from "@/store/studio";

interface Hit {
  group: string;
  label: string;
  note?: string;
  /** Other words people might type for it. */
  also?: string;
  to?: string;
  word?: string;
}

const DO: Hit[] = [
  { group: "Start something", label: "Add information", note: "Documents, emails, recordings, notes", also: "upload paste voice note email file new", to: "/add" },
  { group: "Start something", label: "Create a product", note: "Brand new", also: "new add build", to: "/create" },
  { group: "Start something", label: "Change a live product", note: "Raise a change", also: "edit update new", to: "/changes/new" },
  { group: "Start something", label: "Plan an interview", note: "Get suggested questions", also: "new meeting transcript", to: "/sources?new=1" },
];

const page = (label: string, to: string, also = ""): Hit => ({ group: "Pages", label, to, also });
const PAGES: Hit[] = [
  page("Dashboard", "/", "home"),
  page("To do", "/inbox", "inbox tasks"),
  page("Follow-ups", "/inbox?tab=follow-ups", "chase overdue late waiting people"),
  page("New products", "/builds", "in progress builds"),
  page("Existing products", "/products", "live"),
  page("Changes", "/changes"),
  page("Sources", "/sources", "emails interviews voice notes meetings documents"),
  page("Progress reports", "/portfolio", "portfolio timeline"),
  page("Report to share", "/portfolio?tab=progress", "stakeholder progress update"),
  page("Platform checks", "/watch", "platform watch regression"),
  page("Suggestions", "/watch?tab=suggestions", "ideas usage"),
  page("Audit trail", "/audit", "history log"),
  page("Who approves what", "/knowledge?tab=signoffs", "sign off approval matrix contacts people"),
  page("Knowledge base", "/knowledge", "library"),
  page("Templates", "/knowledge?tab=templates", "documents"),
  page("AI team", "/agents", "agents guardrails"),
];

const ORDER = ["For you", "Start something", "New products", "Live products", "Changes", "Sources", "Documents", "People", "Pages", "Questions and rules", "What a word means"];

export function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const studio = useStudio();
  const navigate = useNavigate();
  const { openHelp } = useHelp();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (open) setQuery("");
  }, [open]);
  useEffect(() => setIndex(0), [query]);

  const all = useMemo((): Hit[] => {
    const builds = allBuilds(studio);
    const people = [P.underwriter, ...[...new Set(["AXA", "Zurich", ...builds.map((b) => b.carrier)])].map(P.insurer), P.actuary, P.compliance, P.marketing, P.training, P.aggregator];
    return [
      ...inbox(studio).map((i) => ({ group: "For you", label: i.title, note: i.workName, to: i.to })),
      ...DO,
      ...builds.filter((b) => !studio.builds[b.id].liveAt).map((b) => ({ group: "New products", label: b.name, note: b.carrier, to: buildPath(b.id) })),
      ...liveProducts(studio).map((p) => ({ group: "Live products", label: p.name, note: p.carrier, to: productPath(p.id) })),
      ...allChanges(studio).map((c) => ({ group: "Changes", label: `${c.ref} · ${c.title}`, note: studio.changes[c.id].releasedAt ? "Released" : undefined, to: changePath(c.id) })),
      ...studio.sources.map((i) => ({ group: "Sources", label: i.title, note: partyName(i.with), also: SOURCE_TYPES[i.type].label, to: `/sources/${i.id}` })),
      ...builds.flatMap((b) => b.artefacts.map((a) => ({ group: "Documents", label: a.name, note: b.name, also: studio.builds[b.id].artefacts[a.id]?.file, to: buildPath(b.id, "start") }))),
      ...people.map((p) => ({ group: "People", label: partyName(p), note: partyTitle(p), to: `/sources?person=${encodeURIComponent(partyName(p))}` })),
      ...PAGES,
      ...QUESTION_LIBRARY.map((x) => ({ group: "Questions and rules", label: x.text, note: x.id, also: "question", to: "/knowledge?tab=questions" })),
      ...REFERRAL_LIBRARY.map((x) => ({ group: "Questions and rules", label: x.text, note: `${x.id}, ${x.when.charAt(0).toLowerCase()}${x.when.slice(1)}`, also: "referral rule", to: "/knowledge?tab=referrals" })),
      ...WORDS.map((w) => ({ group: "What a word means", label: w.word, note: w.means, word: w.word })),
    ];
  }, [studio]);

  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const results = useMemo(() => {
    if (!terms.length) return [...all.filter((h) => h.group === "For you").slice(0, 3), ...DO, ...PAGES.slice(3, 6)];
    // The definition's own text isn't searched, or every common word would match one.
    const matches = all.filter((h) => {
      const text = `${h.label} ${h.word ? "" : (h.note ?? "")} ${h.also ?? ""} ${h.group}`.toLowerCase();
      return terms.every((t) => text.includes(t));
    });
    const inLabel = (h: Hit) => Number(terms.every((t) => h.label.toLowerCase().includes(t)));
    // Groups whose names match come first, then the usual order; four of each at most.
    const best = (g: string) => Math.max(...matches.filter((h) => h.group === g).map(inLabel));
    return ORDER.filter((g) => matches.some((h) => h.group === g))
      .sort((a, b) => best(b) - best(a) || ORDER.indexOf(a) - ORDER.indexOf(b))
      .flatMap((g) => matches.filter((h) => h.group === g).sort((a, b) => inLabel(b) - inLabel(a)).slice(0, 4));
    // `terms` is only the query, split.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, query]);

  useEffect(() => {
    document.getElementById(`search-${index}`)?.scrollIntoView({ block: "nearest" });
  }, [index]);

  const go = (hit: Hit) => {
    onClose();
    // After this dialog has closed and handed focus back, or that would close the panel again.
    if (hit.word) setTimeout(() => openHelp(hit.word), 0);
    else if (hit.to) navigate(hit.to);
  };

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 animate-fade-in bg-[rgb(0_0_0/0.35)]" />
        <Dialog.Content className="fixed left-1/2 top-[10vh] z-50 flex w-[min(640px,calc(100vw-2rem))] -translate-x-1/2 flex-col overflow-hidden rounded-sheet bg-bg-elevated shadow-float outline-none">
          <Dialog.Title className="sr-only">Search</Dialog.Title>
          <Dialog.Description className="sr-only">Search work, documents, people, pages and words</Dialog.Description>
          <div className="flex items-center gap-3 border-b border-separator px-4">
            <Search className="size-4 text-label-secondary" aria-hidden />
            <input
              autoFocus
              role="combobox"
              aria-expanded
              aria-controls="search-results"
              aria-activedescendant={results[index] ? `search-${index}` : undefined}
              aria-label="Search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setIndex((i) => Math.min(i + 1, results.length - 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setIndex((i) => Math.max(i - 1, 0));
                } else if (e.key === "Enter" && results[index]) go(results[index]);
              }}
              placeholder="A product, document, person, page or word"
              className="h-14 flex-1 bg-transparent text-body text-label outline-none placeholder:text-label-secondary focus-visible:shadow-none"
            />
          </div>
          <div id="search-results" role="listbox" aria-label="Results" className="max-h-[56vh] overflow-y-auto p-2">
            {results.map((r, i) => (
              <div key={`${r.group}-${r.label}-${r.note ?? ""}`} role="presentation">
                {r.group !== results[i - 1]?.group ? (
                  <p role="presentation" className="px-3 pb-1 pt-3 text-footnote font-medium text-label-secondary first:pt-1">{r.group}</p>
                ) : null}
                <div
                  id={`search-${i}`}
                  role="option"
                  aria-selected={i === index}
                  onMouseMove={() => setIndex(i)}
                  onClick={() => go(r)}
                  className={cn("flex cursor-pointer items-baseline gap-3 rounded-control px-3 py-2 text-body text-label", i === index && "bg-tint-accent")}
                >
                  <span className="shrink-0 truncate max-sm:min-w-0 max-sm:flex-1 sm:max-w-[65%]">{r.label}</span>
                  {r.note ? <span className="min-w-0 flex-1 truncate text-footnote text-label-secondary max-sm:max-w-[40%]">{r.note}</span> : null}
                </div>
              </div>
            ))}
            {results.length ? null : (
              <p className="px-3 py-6 text-center text-callout text-label-secondary">
                Nothing matches "{query}". Try fewer words, a product name or a change number.
              </p>
            )}
          </div>
          <p className="hidden border-t border-separator px-4 py-2 text-footnote text-label-secondary sm:block">
            Arrow keys to move, Enter to open, Esc to close
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

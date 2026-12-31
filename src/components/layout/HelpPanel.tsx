import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/Button";
import { Inspector } from "@/components/Overlay";
import { TextField } from "@/components/TextField";
import { HelpContext } from "@/components/layout/helpContext";
import { WORDS, helpFor } from "@/data/help";
import { BUILD_STEPS, CHANGE_STEPS } from "@/domain/rules";
import { setPrefs } from "@/store/studio";

/** Help for the page you're on, how work flows, and what the words mean. */
export function HelpProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const openHelp = useCallback((word = "") => {
    setQuery(word);
    setOpen(true);
  }, []);
  const value = useMemo(() => ({ openHelp }), [openHelp]);
  const page = helpFor(pathname);
  const q = query.trim().toLowerCase();
  const words = WORDS.filter((w) => `${w.word} ${w.means}`.toLowerCase().includes(q)).sort(
    (a, b) => Number(b.word.toLowerCase().startsWith(q)) - Number(a.word.toLowerCase().startsWith(q)),
  );

  return (
    <HelpContext.Provider value={value}>
      {children}
      <Inspector open={open} onOpenChange={setOpen} title="Help">
        <div className="flex flex-col gap-7">
          <section className="flex flex-col gap-2">
            <p className="text-footnote font-medium text-label-secondary">This page</p>
            <h3 className="text-title-3 text-label">{page.title}</h3>
            <p className="text-body text-label">{page.what}</p>
            <ul className="flex list-disc flex-col gap-1.5 pl-5 text-body text-label-secondary">
              {page.how.map((h) => <li key={h}>{h}</li>)}
            </ul>
          </section>
          <section className="flex flex-col gap-3">
            <h3 className="text-title-3 text-label">How work flows</h3>
            {[
              { name: "New product", steps: BUILD_STEPS },
              { name: "Change to a live product", steps: CHANGE_STEPS },
            ].map((flow) => (
              <div key={flow.name} className="rounded-control bg-bg-elevated-2 p-3">
                <p className="mb-1.5 text-headline text-label">{flow.name}</p>
                <ol className="flex list-decimal flex-col gap-1 pl-5 text-callout text-label">
                  {flow.steps.map((s) => (
                    <li key={s.key}>{s.label} <span className="text-label-secondary">({s.who.toLowerCase()})</span></li>
                  ))}
                </ol>
              </div>
            ))}
            <Button
              variant="secondary"
              className="self-start"
              onClick={() => {
                setPrefs({ welcomed: false });
                setOpen(false);
                navigate("/");
              }}
            >
              Show the introduction again
            </Button>
          </section>
          <section className="flex flex-col gap-3">
            <h3 className="text-title-3 text-label">What the words mean</h3>
            <TextField label="Look up a word" hideLabel placeholder="Look up a word, for example referral" value={query} onChange={(e) => setQuery(e.target.value)} />
            <dl className="flex flex-col gap-3">
              {words.map((w) => (
                <div key={w.word}>
                  <dt className="text-headline text-label">{w.word}</dt>
                  <dd className="text-callout text-label-secondary">{w.means}</dd>
                </div>
              ))}
              {words.length ? null : <p className="text-callout text-label-secondary">No word matches "{query}".</p>}
            </dl>
          </section>
        </div>
      </Inspector>
    </HelpContext.Provider>
  );
}

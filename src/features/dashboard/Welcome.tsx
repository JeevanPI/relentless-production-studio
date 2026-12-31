import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { useHelp } from "@/components/layout/helpContext";
import { setPrefs } from "@/store/studio";

const HOW = [
  { title: "You collect", text: "Gather documents, emails, interviews and voice notes, and add them here." },
  { title: "AI agents do the work", text: "They read, plan, design, build, test and document, in place of a full team." },
  { title: "You decide", text: "Answer questions and approve each part. Nothing moves on without you." },
  { title: "You get answers and approvals", text: "Send the messages we draft, then record their answers and approvals. Nobody else signs in." },
];

/** Shown until dismissed: how the whole thing works, in one glance. */
export function Welcome() {
  const { openHelp } = useHelp();
  return (
    <Card className="flex flex-col gap-4" id="welcome">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-1 basis-80 flex-col gap-1">
          <h2 className="text-title-3 text-label">New here? You run everything, with an AI team</h2>
          <p className="text-body text-label-secondary">Take a product from first idea to live from this one place.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => openHelp()}>Tell me more</Button>
          <Button variant="tinted" onClick={() => setPrefs({ welcomed: true })}>Got it</Button>
        </div>
      </div>
      <ol className="grid gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-4">
        {HOW.map((s, i) => (
          <li key={s.title} className="flex gap-3">
            <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-full bg-tint-accent text-footnote font-semibold text-accent-text">{i + 1}</span>
            <span className="flex flex-col">
              <span className="text-headline text-label">{s.title}</span>
              <span className="text-callout text-label-secondary">{s.text}</span>
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

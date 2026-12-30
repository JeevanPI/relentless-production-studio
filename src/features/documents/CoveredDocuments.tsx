import { useState } from "react";
import { Eye, FileText } from "lucide-react";
import { Button } from "@/components/Button";
import type { Artefact, Build, BuildState } from "@/data/types";
import { documentsCovered } from "@/domain/rules";
import { shortDate } from "@/lib/dates";
import { plural } from "@/lib/format";
import { DocumentViewer } from "@/features/documents/DocumentViewer";

/** Enough to see at a glance; a product with many documents stays a short page. */
const SHOWN = 5;

/** The documents one person's approval covers, each one a click from being read. */
export function CoveredDocuments({ build, state, signOffId }: { build: Build; state: BuildState; signOffId: string }) {
  const [open, setOpen] = useState<Artefact | null>(null);
  const [all, setAll] = useState(false);
  const docs = documentsCovered(build, state, signOffId);
  if (!docs.length) return null;
  const signed = Boolean(state.signedOff[signOffId]);
  return (
    <div className="w-full rounded-control bg-bg-elevated-2 px-3 py-2 md:ml-12">
      <p className="py-1 text-callout font-medium text-label">
        {signed ? "Covered" : "Also covers"} {plural(docs.length, "document")} it was built from
      </p>
      <ul>
        {(all ? docs : docs.slice(0, SHOWN)).map((a) => {
          const d = state.artefacts[a.id];
          const early = !signed && d.status === "signed_off";
          return (
            <li key={a.id} className="flex items-center gap-3 border-t border-separator py-1.5">
              <FileText className="size-4 shrink-0 text-label-tertiary" strokeWidth={1.5} aria-hidden />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-body text-label">{a.name}</span>
                <span className="truncate text-footnote text-label-secondary">
                  {[`Version ${d.version}`, d.file, d.extra?.length ? `and ${plural(d.extra.length, "more file")}` : null, early ? `already approved${d.signedAt ? ` ${shortDate(d.signedAt)}` : ""}` : null].filter(Boolean).join(" · ")}
                </span>
              </span>
              <Button size="sm" variant="ghost" leadingIcon={<Eye aria-hidden />} aria-label={`Open ${a.name}`} onClick={() => setOpen(a)}>Open</Button>
            </li>
          );
        })}
      </ul>
      {docs.length > SHOWN ? (
        <Button size="sm" variant="plain" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${docs.length}`}</Button>
      ) : null}
      {open ? <DocumentViewer build={build} state={state} doc={open} onClose={() => setOpen(null)} /> : null}
    </div>
  );
}

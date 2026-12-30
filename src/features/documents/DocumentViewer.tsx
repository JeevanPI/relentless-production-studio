import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/Button";
import { Modal } from "@/components/Modal";
import { SegmentedControl } from "@/components/Choice";
import { Facts, SimpleTable } from "@/components/Parts";
import { partyLabel } from "@/data/people";
import type { Artefact, Build, BuildState } from "@/data/types";
import { fileFor } from "@/features/documents/files";
import { documentHtml } from "@/features/products/documents";

const PICTURES = ["png", "jpg", "jpeg", "gif", "webp"];
const WORDS = ["txt", "csv", "md"];
const FRAME = "h-[55vh] w-full rounded-control border border-separator bg-white";

/** Opens a source document: the file itself when this tab still has it, and otherwise what the agents read from it. */
export function DocumentViewer({ build, state, doc, onClose }: { build: Build; state: BuildState; doc: Artefact; onClose: () => void }) {
  const d = state.artefacts[doc.id];
  const names = [d.file, ...(d.extra ?? [])].filter((n): n is string => Boolean(n));
  const [name, setName] = useState(names[0] ?? "");
  const file = fileFor(build.id, doc.id, name);
  return (
    <Modal
      open
      size="xl"
      onClose={onClose}
      title={doc.name}
      description={[`Version ${d.version}`, `from ${doc.from.role === "tpm" ? "you" : partyLabel(doc.from)}`, name].filter(Boolean).join(" · ")}
      footer={<Button variant="secondary" onClick={onClose}>Close</Button>}
    >
      <div className="flex flex-col gap-4">
        {names.length > 1 ? (
          <SegmentedControl label="File" value={name} onValueChange={setName} options={names.map((n) => ({ value: n, label: n }))} />
        ) : null}
        {file ? <RealFile key={name} file={file} /> : <WhatWasRead build={build} state={state} doc={doc} />}
      </div>
    </Modal>
  );
}

function RealFile({ file }: { file: File }) {
  const kind = file.name.split(".").pop()?.toLowerCase() ?? "";
  const [url, setUrl] = useState("");
  const [text, setText] = useState<string | null>(null);
  const words = WORDS.includes(kind);
  useEffect(() => {
    // The type is set here, not taken from the file, so nothing in it can run as a web page.
    const type = kind === "pdf" ? "application/pdf" : PICTURES.includes(kind) ? `image/${kind === "jpg" ? "jpeg" : kind}` : "application/octet-stream";
    const next = URL.createObjectURL(new Blob([file], { type }));
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file, kind]);
  useEffect(() => {
    let open = true;
    if (words) void file.text().then((t) => open && setText(t), () => open && setText("This file couldn't be read."));
    return () => { open = false; };
  }, [file, words]);
  if (!url) return null;
  return (
    <>
      {kind === "pdf" ? (
        <iframe title={file.name} src={url} className={FRAME} />
      ) : PICTURES.includes(kind) ? (
        <img src={url} alt={file.name} className="max-h-[55vh] self-start rounded-control border border-separator" />
      ) : words ? (
        <pre className={`${FRAME} overflow-auto whitespace-pre-wrap p-4 text-callout text-black`}>{text ?? "Opening it"}</pre>
      ) : (
        <p className="text-body text-label">Word and Excel files can't be shown in a browser. Download a copy to read it.</p>
      )}
      <Button className="self-start" variant="secondary" asChild>
        <a href={url} download={file.name}><Download aria-hidden /> Download a copy</a>
      </Button>
    </>
  );
}

/** Which drafted part shows what was read from each document. */
const PART: Record<string, string> = { guidelines: "rules", questions: "questions", rating: "rating" };
const SAMPLE: Record<string, string> = { wording: "Policy wording", templates: "Quote summary" };

function WhatWasRead({ build, state, doc }: { build: Build; state: BuildState; doc: Artefact }) {
  const d = state.artefacts[doc.id];
  const part = build.parts.find((p) => p.id === PART[doc.id]);
  // The mock's known values for this document, as they stand in the version being looked at.
  const facts = doc.nextVersion.map((c): [string, string] => [c.what, d.changes?.length ? c.after : c.before]);
  return (
    <>
      <p className="rounded-control bg-tint-orange px-3 py-2 text-callout text-orange-text">
        {doc.id === "brief" ? "This is the brief as you wrote it." : "The file itself isn't here. This demo keeps files only until the page is refreshed, so this shows example contents."}
      </p>
      {d.note ? <p className="text-body text-label"><span className="font-semibold">What the Analyst agent read:</span> {d.note}</p> : null}
      {d.missing.length ? (
        <ul className="list-disc pl-5 text-callout text-orange-text">{d.missing.map((m) => <li key={m}>{m}</li>)}</ul>
      ) : null}
      {doc.id === "brief" ? (
        <p className="whitespace-pre-line text-body text-label">{build.brief}</p>
      ) : part ? (
        <div className="overflow-hidden rounded-control border border-separator"><SimpleTable label={part.title} head={part.columns} rows={part.rows} /></div>
      ) : SAMPLE[doc.id] ? (
        <iframe title={`${doc.name} example`} sandbox="" srcDoc={documentHtml(SAMPLE[doc.id], { ...build, version: d.version })} className={FRAME} />
      ) : facts.length ? (
        <Facts items={facts} />
      ) : null}
    </>
  );
}

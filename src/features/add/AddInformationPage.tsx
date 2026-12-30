import { useState, type DragEvent } from "react";
import { CircleCheck, FileText, FolderInput, Mail, Mic, NotebookPen, X } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Button, IconButton } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { Modal } from "@/components/Modal";
import { AgentTag, Page, Section, Working } from "@/components/Parts";
import { Select } from "@/components/Select";
import { TextArea } from "@/components/TextArea";
import { TextField } from "@/components/TextField";
import { P, contactsFor, partyLabel, partyName } from "@/data/people";
import { SOURCE_TYPES } from "@/data/sourceTypes";
import type { Party, SourceType } from "@/data/types";
import { isRecording, parseEmail, sortFile, whoSent, type Sorted } from "@/domain/sources";
import { allBuilds, buildPath } from "@/domain/studio";
import { cn } from "@/lib/cn";
import { plural } from "@/lib/format";
import { useWorking } from "@/lib/useWorking";
import { addDocument, addSource, attachFile, getStudio, replaceDocument, useStudio } from "@/store/studio";
import { Recorder } from "@/features/sources/Recorder";
import { keepRecording } from "@/features/sources/recordings";
import { keepFile } from "@/features/documents/files";
import { TOLD } from "@/features/sources/told";

const READS = ["eml", "txt", "md", "vtt", "srt"];
const AUDIO: Sorted[] = ["interview", "voice"];

interface Item {
  key: string;
  name: string;
  title: string;
  what: Sorted;
  from: string;
  text: string;
  at?: string;
  blob?: Blob;
  told: string;
}
interface Outcome {
  key: string;
  title: string;
  text: string;
  to?: string;
  ok: boolean;
}

const keyOf = (p: Party) => `${p.role}:${p.carrier ?? ""}`;
const typeOf = (what: Sorted): SourceType => (what === "transcript" ? "interview" : (what as SourceType));

/** One way in for everything the TPM gathers. The agent says what each thing is; the TPM corrects it. */
export function AddInformationPage() {
  const studio = useStudio();
  const [params] = useSearchParams();
  const { working, run } = useWorking(1600);
  const [buildId, setBuildId] = useState(params.get("build") ?? "");
  const [items, setItems] = useState<Item[]>([]);
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [writing, setWriting] = useState<"email" | "notes" | "voice" | null>(null);
  const [text, setText] = useState("");
  const [over, setOver] = useState(false);

  const builds = allBuilds(studio).filter((b) => !studio.builds[b.id].liveAt);
  const build = builds.find((b) => b.id === buildId);
  const contacts = contactsFor(build?.carrier ?? "AXA");
  // The interview has its own route in, through its recording or transcript.
  const documents = build?.artefacts.filter((a) => a.id !== "interview") ?? [];
  const ids = documents.map((d) => d.id);

  const make = (name: string, body: string, blob?: Blob, what = sortFile(name, body, ids)): Item => {
    const email = what === "email" ? parseEmail(body) : undefined;
    const from = whoSent(email ? `${email.from} ${name}` : name, contacts) ?? (what === "notes" ? P.tpm : P.underwriter);
    const first = body.trim().split("\n").find((l) => l.trim())?.trim().slice(0, 60);
    return {
      key: Math.random().toString(36).slice(2),
      name,
      title: email?.subject || (blob || !first || what === "email" ? name.replace(/\.[^.]+$/, "") : first),
      what,
      from: keyOf(from),
      text: body,
      at: email?.sentAt,
      blob,
      told: "",
    };
  };
  const addFiles = async (files: File[]) => {
    const next = await Promise.all(
      files.map(async (file) => {
        const readable = READS.includes(file.name.split(".").pop()?.toLowerCase() ?? "");
        return make(file.name, readable ? await file.text().catch(() => "") : "", file);
      }),
    );
    setItems((now) => [...now, ...next]);
  };
  const edit = (key: string, patch: Partial<Item>) => setItems(items.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  // A document chosen for one product may not exist on another, so it's sorted again.
  const choose = (id: string) => {
    const next = builds.find((b) => b.id === id);
    const nextIds = next?.artefacts.filter((a) => a.id !== "interview").map((a) => a.id) ?? [];
    const people = contactsFor(next?.carrier ?? "AXA");
    setBuildId(id);
    setItems(
      items.map((i) => ({
        ...i,
        what: !i.what || (i.what.startsWith("doc:") && !nextIds.includes(i.what.slice(4))) ? sortFile(i.name, i.text, nextIds) : i.what,
        from: people.some((p) => keyOf(p) === i.from) || i.from === keyOf(P.tpm) ? i.from : keyOf(P.insurer(next?.carrier ?? "AXA")),
      })),
    );
  };

  const problem = (i: Item): string | null => {
    if (i.blob && !i.blob.size) return "This file is empty. Remove it, or add it again";
    const file = Boolean(i.blob) && !isRecording(i.name) && !READS.includes(i.name.split(".").pop()?.toLowerCase() ?? "");
    if (!i.what && file) return `${build ? "Choose which document this is" : "Choose the product first, then which document this is"}. If it's something else, remove it and use Write notes to paste the words`;
    if (!i.what) return build ? "Choose what this is" : "Choose the product, or say what this is";
    if (i.name.toLowerCase().endsWith(".msg")) return "This demo can't open Outlook .msg files. Paste the email instead";
    if (!i.what.startsWith("doc:") && !AUDIO.includes(i.what) && !i.text.trim()) return "We couldn't read any words in this. Paste them instead";
    if (typeOf(i.what) === "interview" && !i.told) return "Say how people were told it was recorded";
    return null;
  };
  const stuck = items.filter(problem).length;

  const submit = () =>
    run("read", () => {
      // Two files for one document, such as a wording and its endorsement, are kept together.
      const sofar = new Set<string>();
      const done = items.map((i): Outcome => {
        if (i.what.startsWith("doc:") && build) {
          const doc = documents.find((d) => d.id === i.what.slice(4))!;
          const was = getStudio().builds[build.id].artefacts[doc.id];
          if (i.blob instanceof File) keepFile(build.id, doc.id, i.blob);
          if (sofar.has(doc.id)) {
            attachFile(build.id, doc.id, i.name);
            return { key: i.key, ok: true, title: `${doc.name}: ${i.name}`, text: "Read, and kept with the other file for this document.", to: buildPath(build.id, "start") };
          }
          sofar.add(doc.id);
          if (was.status === "missing") addDocument(build.id, doc.id, i.name);
          else replaceDocument(build.id, doc.id, i.name);
          const now = getStudio().builds[build.id].artefacts[doc.id];
          const found = was.status === "missing" ? (now.missing.length ? `${plural(now.missing.length, "thing")} missing from it` : "nothing missing") : "compared with the version before";
          return { key: i.key, ok: true, title: `${doc.name}, version ${now.version}`, text: `Read. ${now.completeness}% complete, ${found}.`, to: buildPath(build.id, "start") };
        }
        const who = [P.tpm, ...contacts].find((c) => keyOf(c) === i.from) ?? P.underwriter;
        const type = typeOf(i.what);
        const { id, error } = addSource(
          { type, title: i.title.trim() || SOURCE_TYPES[type].label, with: who, buildId: build?.id, at: i.at ?? new Date().toISOString() },
          {
            method: AUDIO.includes(i.what) ? "upload" : i.what === "transcript" ? "transcript" : i.what === "email" ? "email" : "notes",
            file: i.blob ? i.name : undefined,
            text: i.text,
            notes: i.what === "notes" ? i.text : "",
            told: i.told || undefined,
          },
        );
        if (!id) return { key: i.key, ok: false, title: i.title, text: error ?? "This couldn't be added." };
        if (i.blob && AUDIO.includes(i.what)) keepRecording(id, i.blob);
        const found = getStudio().sources.find((s) => s.id === id)?.findings.length ?? 0;
        return { key: i.key, ok: true, title: i.title, text: found ? `Read. ${plural(found, "item")} for you to check.` : "Read. Nothing stood out, but you can pick lines from it yourself.", to: `/sources/${id}` };
      });
      setOutcomes([...done, ...outcomes]);
      setItems(items.filter((i) => done.some((d) => d.key === i.key && !d.ok)));
    });

  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    void addFiles([...e.dataTransfer.files]);
  };
  const close = () => {
    setWriting(null);
    setText("");
  };
  const sourceOptions = [
    { value: "email", label: "Email or message" },
    { value: "interview", label: "Interview or meeting: recording" },
    { value: "transcript", label: "Interview or meeting: transcript" },
    { value: "voice", label: "Voice note" },
    { value: "notes", label: "Notes" },
  ];
  // Only a recording can be listened to, and a recording can't be anything else.
  const optionsFor = (i: Item) =>
    i.blob && isRecording(i.name)
      ? sourceOptions.filter((o) => AUDIO.includes(o.value as Sorted))
      : [...documents.map((d) => ({ value: `doc:${d.id}`, label: d.name })), ...sourceOptions.filter((o) => !AUDIO.includes(o.value as Sorted))];

  return (
    <Page
      narrow
      title="Add information"
      intro="Add whatever you've been given, all at once if you like. The Analyst agent works out what each thing is and reads it."
      back={build ? { to: buildPath(build.id, "start"), label: build.name } : { to: "/sources", label: "Sources" }}
    >
      {outcomes.length ? (
        <Section title="Added" hint="Read by the Analyst agent. Open one to check what it found." flush>
          <ul>
            {outcomes.map((o) => (
              <li key={o.key} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-separator px-4 py-3 last:border-0 md:px-5">
                <CircleCheck className={cn("size-5 shrink-0", o.ok ? "text-green-text" : "text-label-tertiary")} aria-hidden />
                <span className="flex min-w-0 flex-1 basis-56 flex-col">
                  <span className="truncate text-body font-medium text-label">{o.title}</span>
                  <span className="text-callout text-label-secondary">{o.text}</span>
                </span>
                {o.to ? <Button size="sm" variant="secondary" asChild><Link to={o.to}>{o.to.startsWith("/sources") ? "Check it" : "See documents"}</Link></Button> : null}
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      <Section title={outcomes.length ? "Add something else" : "Add your files, emails or notes"}>
        <div className="flex flex-col gap-5">
          <Select
            label="Which product is it for?"
            value={buildId}
            onChange={(e) => choose(e.target.value)}
            helperText={build ? undefined : "Documents need a product. Emails, recordings and notes can be linked later."}
            options={[{ value: "", label: "Not sure yet, or something new" }, ...builds.map((b) => ({ value: b.id, label: b.name }))]}
          />
          <label
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={drop}
            className={cn(
              "flex cursor-pointer flex-col items-center gap-2 rounded-card border-2 border-dashed px-4 py-8 text-center focus-within:shadow-focus",
              over ? "border-accent bg-tint-accent" : "border-control-border hover:bg-fill",
            )}
          >
            <FolderInput className="size-8 text-accent-text" strokeWidth={1.5} aria-hidden />
            <span className="text-headline text-label">Drop files here, or select to choose them</span>
            <span className="max-w-md text-callout text-label-secondary">Documents, spreadsheets, saved emails, call recordings, voice notes and transcripts</span>
            <input
              type="file"
              multiple
              className="sr-only"
              aria-label="Choose files"
              onChange={(e) => {
                const files = [...(e.target.files ?? [])];
                e.target.value = "";
                void addFiles(files);
              }}
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-callout text-label-secondary">No file?</span>
            <Button size="sm" variant="secondary" leadingIcon={<Mail aria-hidden />} onClick={() => setWriting("email")}>Paste an email or message</Button>
            <Button size="sm" variant="secondary" leadingIcon={<Mic aria-hidden />} onClick={() => setWriting("voice")}>Record a voice note</Button>
            <Button size="sm" variant="secondary" leadingIcon={<NotebookPen aria-hidden />} onClick={() => setWriting("notes")}>Write notes</Button>
          </div>
        </div>
      </Section>

      {items.length ? (
        <Section title="Is this right?" hint="Change anything that isn't, then add it." action={<AgentTag id="analyst" />} flush>
          <ul>
            {items.map((i) => {
              const Icon = i.what && !i.what.startsWith("doc:") ? SOURCE_TYPES[typeOf(i.what)].icon : FileText;
              const doc = i.what.startsWith("doc:");
              // A document only needs naming, so it takes one line.
              const short = doc || !i.what;
              const exists = doc && build && studio.builds[build.id].artefacts[i.what.slice(4)]?.status !== "missing";
              const why = problem(i);
              const together = doc && items.find((x) => x.what === i.what) !== i;
              return (
                <li key={i.key} className={cn("relative flex flex-col gap-3 border-b border-separator px-4 py-4 last:border-0 md:px-5", short && "sm:flex-row sm:flex-wrap sm:items-center sm:py-3")}>
                  <div className="flex min-w-0 flex-1 items-start gap-3 pr-10">
                    <Icon className="mt-0.5 size-5 shrink-0 text-label-secondary" strokeWidth={1.5} aria-hidden />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="break-words text-body font-medium text-label">{short ? i.name : i.title}</span>
                      {short ? (together ? <span className="text-callout text-label-secondary">Kept together with the other {documents.find((d) => `doc:${d.id}` === i.what)?.name.toLowerCase()} file.</span> : exists ? <span className="text-callout text-label-secondary">Replaces the version you have. You'll see what changed.</span> : null) : i.blob && i.title !== i.name ? <span className="truncate text-callout text-label-secondary">{i.name}</span> : null}
                    </span>
                    <IconButton className="absolute right-3 top-3" size="sm" label={`Remove ${i.name}`} icon={<X aria-hidden />} onClick={() => setItems(items.filter((x) => x.key !== i.key))} />
                  </div>
                  <div className={short ? "sm:mr-10 sm:w-72" : "grid gap-3 sm:grid-cols-2 md:pl-8"}>
                    <Select
                      id={`what-${i.key}`}
                      label="What it is"
                      hideLabel={short}
                      value={i.what}
                      placeholder="Choose what it is"
                      onChange={(e) => edit(i.key, { what: e.target.value as Sorted })}
                      options={optionsFor(i)}
                    />
                    {short ? null : (
                      <Select
                        id={`from-${i.key}`}
                        label="Who it's from"
                        value={i.from}
                        onChange={(e) => edit(i.key, { from: e.target.value })}
                        options={[P.tpm, ...contacts].map((c) => ({ value: keyOf(c), label: partyLabel(c) }))}
                      />
                    )}
                    {i.what && typeOf(i.what) === "interview" ? (
                      <Select id={`told-${i.key}`} label="How were people told it was recorded?" value={i.told} placeholder="Choose one" onChange={(e) => edit(i.key, { told: e.target.value })} options={TOLD.map((t) => ({ value: t, label: t }))} />
                    ) : null}
                    {short ? null : <TextField id={`title-${i.key}`} label="What it's about" value={i.title} onChange={(e) => edit(i.key, { title: e.target.value })} />}
                  </div>
                  {why ? <p className="text-callout text-orange-text sm:basis-full md:pl-8">{why}.</p> : null}
                </li>
              );
            })}
          </ul>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-separator px-4 py-4 md:px-5">
            {working ? (
              <Working>The Analyst agent is reading {items.length === 1 ? "it" : `all ${items.length}`}</Working>
            ) : (
              <>
                <Button disabled={stuck > 0} onClick={submit}>{items.length === 1 ? "Add it" : `Add all ${items.length}`}</Button>
                {stuck ? <span className="text-callout text-label-secondary">{plural(stuck, "thing still needs", "things still need")} an answer above.</span> : null}
              </>
            )}
          </div>
        </Section>
      ) : outcomes.length ? null : (
        <EmptyState title="Nothing added yet" description="Once you add something, you'll see here what the agent thinks it is." />
      )}

      <Modal
        open={writing !== null}
        onClose={close}
        title={writing === "email" ? "Paste an email or message" : writing === "voice" ? "Record a voice note" : "Write notes"}
        description={
          writing === "email"
            ? "Copy all of it, with the From and Subject lines if you can. Older replies underneath are ignored."
            : writing === "voice"
              ? "Say what you've learned, for example straight after a call."
              : "One point per line. Start a line with Decision, Question or Action to sort it yourself."
        }
        footer={
          writing === "voice" ? undefined : (
            <>
              <Button variant="secondary" onClick={close}>Cancel</Button>
              <Button
                disabled={!text.trim()}
                onClick={() => {
                  setItems([...items, make(writing === "email" ? "Email" : "Notes", text, undefined, writing === "email" ? "email" : "notes")]);
                  close();
                }}
              >
                Continue
              </Button>
            </>
          )
        }
      >
        {writing === "voice" ? (
          <Recorder
            disabled={false}
            onDone={(blob) => {
              setItems([...items, { ...make(`voice-note-${new Date().toISOString().slice(0, 10)}.webm`, "", blob, "voice"), title: "Voice note", from: keyOf(P.tpm) }]);
              close();
            }}
          />
        ) : (
          <TextArea
            label={writing === "email" ? "Email or message" : "Notes"}
            rows={10}
            autoFocus
            value={text}
            placeholder={writing === "email" ? `From: ${partyName(P.underwriter)}\nSubject: Referrals\n\nRefer anyone with two claims in five years.` : "Refer firms with 3 or more offices\nAction: ask AXA about flood"}
            onChange={(e) => setText(e.target.value)}
          />
        )}
      </Modal>
    </Page>
  );
}

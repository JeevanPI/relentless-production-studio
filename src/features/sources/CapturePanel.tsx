import { useState } from "react";
import { Captions, Copy, Mic, NotebookPen, Upload, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/Button";
import { FilePick } from "@/components/FilePick";
import { Section, Working } from "@/components/Parts";
import { Select } from "@/components/Select";
import { TextArea } from "@/components/TextArea";
import { useToast } from "@/components/toastContext";
import type { CaptureMethod, Source } from "@/data/types";
import { isRecording } from "@/domain/sources";
import { cn } from "@/lib/cn";
import { useWorking } from "@/lib/useWorking";
import { captureSource, editSource } from "@/store/studio";
import { Recorder } from "@/features/sources/Recorder";
import { keepRecording } from "@/features/sources/recordings";
import { TOLD } from "@/features/sources/told";

const METHODS: { value: CaptureMethod; label: string; hint: string; icon: LucideIcon }[] = [
  { value: "record", label: "Record now", hint: "Use this laptop or phone", icon: Mic },
  { value: "upload", label: "Upload a recording", hint: "Audio or video file", icon: Upload },
  { value: "transcript", label: "From a note-taker", hint: "Teams, Otter, Fireflies and others", icon: Captions },
  { value: "notes", label: "Write notes", hint: "If it wasn't recorded", icon: NotebookPen },
];

const NOTICE =
  "I'd like to record our conversation so I don't have to take notes. AI will turn it into a transcript and a list of requirements, which I'll check. I'm the only one who will use it. Is that all right with you?";

export function CapturePanel({ source }: { source: Source }) {
  const showToast = useToast();
  const { working, run } = useWorking(1800);
  const [method, setMethod] = useState<CaptureMethod>("record");
  const [told, setTold] = useState("");
  const [file, setFile] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const recorded = method !== "notes";

  const pickMedia = (blob: Blob, name: string) => {
    if (!blob.size) return setError("That file is empty. Choose another one.");
    if (!isRecording(name)) return setError("That isn't a recording. Choose an audio or video file, or use another way above.");
    keepRecording(source.id, blob);
    setFile(name);
    setError("");
  };

  const ready =
    method === "notes" ? source.notes.trim() : told && (method === "transcript" ? text.trim() : file);

  const submit = () => {
    setError("");
    run("read", () => {
      const problem = captureSource(source.id, {
        method,
        file: method === "notes" ? undefined : file || "Pasted transcript",
        text,
        notes: source.notes,
        told: recorded ? told : undefined,
      });
      if (problem) setError(problem);
      else showToast("Ready for you to check");
    });
  };

  return (
    <Section title="Add the conversation" hint="Choose one way. The Analyst agent reads it and lists what it found for you to check.">
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4" role="radiogroup" aria-label="How to bring it in">
          {METHODS.map((m) => (
            <button
              key={m.value}
              type="button"
              role="radio"
              aria-checked={method === m.value}
              disabled={Boolean(working)}
              onClick={() => {
                setMethod(m.value);
                setFile("");
                setText("");
                setError("");
              }}
              className={cn(
                "flex flex-col items-start gap-1 rounded-control border p-3 text-left",
                method === m.value ? "border-accent bg-tint-accent" : "border-separator hover:bg-fill",
              )}
            >
              <m.icon className={cn("size-5", method === m.value ? "text-accent-text" : "text-label-secondary")} strokeWidth={1.75} aria-hidden />
              <span className="text-headline text-label">{m.label}</span>
              <span className="text-footnote text-label-secondary">{m.hint}</span>
            </button>
          ))}
        </div>

        {recorded ? (
          <div className="flex flex-col gap-3 rounded-control bg-bg-elevated-2 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 basis-60 flex-col gap-1">
                <p className="text-headline text-label">Tell people before you record</p>
                <p className="text-callout text-label-secondary">"{NOTICE}"</p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                leadingIcon={<Copy aria-hidden />}
                onClick={() => void navigator.clipboard.writeText(NOTICE).then(() => showToast("Copied"), () => showToast("Couldn't copy. Select the text instead."))}
              >
                Copy
              </Button>
            </div>
            <Select
              label="How did you tell them it's being recorded?"
              containerClassName="max-w-xs"
              value={told}
              placeholder="Choose one"
              onChange={(e) => setTold(e.target.value)}
              options={TOLD.map((t) => ({ value: t, label: t }))}
            />
          </div>
        ) : null}

        {method === "record" ? (
          file ? (
            <p className="flex flex-wrap items-center gap-3 text-body text-label">
              Recorded: {file}
              <Button size="sm" variant="plain" onClick={() => setFile("")}>Record again</Button>
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              <Recorder
                disabled={!told}
                onDone={(blob) => pickMedia(blob, `recording-${new Date().toISOString().slice(0, 10)}.webm`)}
              />
              {told ? null : <p className="text-footnote text-label-secondary">Say how they were told first.</p>}
              <p className="text-callout text-label-secondary">
                Meeting in person without a laptop? Record with your phone's voice recorder, then upload the file.
              </p>
            </div>
          )
        ) : null}

        {method === "upload" ? (
          <div className="flex flex-wrap items-center gap-3">
            <FilePick
              label="Choose a recording"
              size="md"
              accept=".mp3,.m4a,.wav,.mp4,.webm,.mov,audio/*,video/*"
              onPick={(f) => pickMedia(f, f.name)}
            >
              {file ? "Choose a different file" : "Choose a recording"}
            </FilePick>
            <span className="text-callout text-label-secondary">{file || "MP3, M4A, WAV, MP4, MOV or WEBM"}</span>
          </div>
        ) : null}

        {method === "transcript" ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <FilePick
                label="Choose a transcript"
                size="md"
                accept=".vtt,.srt,.txt,text/plain,text/vtt"
                onPick={(f) => {
                  setFile(f.name);
                  void f.text().then(setText, () => setError("We couldn't read that file."));
                }}
              >
                Choose a transcript
              </FilePick>
              <span className="text-callout text-label-secondary">{file || "VTT, SRT or TXT, or paste it below"}</span>
            </div>
            <TextArea
              label="Transcript"
              rows={7}
              value={text}
              placeholder={"Priya Nair  0:12\nRefer anyone with two claims in five years."}
              helperText="Speaker names and times are picked up if they're there. From Word, copy and paste the text."
              onChange={(e) => setText(e.target.value)}
            />
            <p className="text-callout text-label-secondary">
              A note-taker that joins calls and sends transcripts here by itself isn't connected yet.{" "}
              <Link to="/knowledge?tab=platform" className="font-medium text-accent-text hover:underline">See what's to confirm</Link>
            </p>
          </div>
        ) : null}

        <TextArea
          label={recorded ? "Your own notes (optional)" : "Your notes"}
          rows={recorded ? 3 : 8}
          value={source.notes}
          placeholder={"One point per line. For example:\nRefer if one contract is over 40% of fee income\nAction: ask Zurich how long run-off lasts"}
          helperText={recorded ? "Read together with the recording, and kept separate from what the AI found." : "Start a line with Decision, Question or Action to sort it yourself."}
          onChange={(e) => editSource(source.id, { notes: e.target.value })}
        />

        {error ? <p role="alert" className="text-callout text-red-text">{error}</p> : null}
        <div className="border-t border-separator pt-4">
          {working ? (
            <Working>The Analyst agent is reading the conversation</Working>
          ) : (
            <Button disabled={!ready} onClick={submit}>
              Find requirements and actions
            </Button>
          )}
        </div>
      </div>
    </Section>
  );
}

import { useState } from "react";
import { Button } from "@/components/Button";
import { Checkbox } from "@/components/Choice";
import { FilePick } from "@/components/FilePick";
import { Modal } from "@/components/Modal";
import { Select } from "@/components/Select";
import { TextField } from "@/components/TextField";
import { inputDate, shortDate } from "@/lib/dates";

const HOW = ["Email", "Phone call", "Meeting", "Signed document"];

/** Approvals are given outside Product Studio, so each one is kept with how, when and what was said. */
export function EvidenceModal({
  title,
  covers = [],
  also = [],
  onClose,
  onSave,
}: {
  title: string;
  /** Documents this approval includes, so it's clear what is being recorded. */
  covers?: string[];
  /** Other things the same person may have approved in the same message. */
  also?: { id: string; label: string }[];
  onClose: () => void;
  onSave: (evidence: string, alsoIds: string[]) => void;
}) {
  const today = inputDate(new Date().toISOString());
  const [form, setForm] = useState({ how: "Email", date: today, said: "", file: "" });
  const [ids, setIds] = useState<string[]>([]);
  const set = (patch: Partial<typeof form>) => setForm({ ...form, ...patch });
  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      description="They don't need to sign in. Note how they told you, and it's kept in the audit trail."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button
            disabled={!form.said.trim() && !form.file}
            onClick={() => {
              const when = shortDate(new Date(`${form.date}T12:00:00`).toISOString());
              onSave([`${form.how}, ${when}`, form.said.trim() ? `: "${form.said.trim()}"` : "", form.file ? ` (${form.file})` : ""].join(""), ids);
              onClose();
            }}
          >
            Record approval
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {covers.length ? (
          <div className="rounded-control bg-bg-elevated-2 px-3 py-2.5 text-callout text-label-secondary">
            <p className="font-medium text-label">This covers the finished product and:</p>
            <ul className="mt-1 list-disc pl-5">{covers.map((c) => <li key={c}>{c}</li>)}</ul>
            <p className="mt-2">If they say one is wrong, don't record it yet. Replace the document in Collect, and the agents rebuild what it affects.</p>
          </div>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="How they approved it" value={form.how} onChange={(e) => set({ how: e.target.value })} options={HOW.map((h) => ({ value: h, label: h }))} />
          <TextField label="When" type="date" max={today} value={form.date} onChange={(e) => e.target.value && set({ date: e.target.value })} />
        </div>
        <TextField label="What they said" placeholder="For example: approved, no changes" value={form.said} onChange={(e) => set({ said: e.target.value })} />
        <div className="flex flex-wrap items-center gap-3">
          <FilePick label="Attach the email or document" accept=".eml,.msg,.pdf,.doc,.docx,.png,.jpg,.jpeg,.txt" onPick={(f) => set({ file: f.name })}>
            {form.file ? "Choose a different file" : "Attach the email or document"}
          </FilePick>
          <span className="text-callout text-label-secondary">{form.file || "Instead of, or as well as, what they said"}</span>
        </div>
        {also.length ? (
          <fieldset className="flex flex-col gap-2.5 border-t border-separator pt-4">
            <legend className="float-left mb-2.5 w-full text-callout font-medium text-label">Did they approve these at the same time?</legend>
            {also.map((a) => (
              <Checkbox key={a.id} label={a.label} checked={ids.includes(a.id)} onCheckedChange={(on) => setIds(on ? [...ids, a.id] : ids.filter((x) => x !== a.id))} />
            ))}
          </fieldset>
        ) : null}
      </div>
    </Modal>
  );
}

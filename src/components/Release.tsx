import { useState } from "react";
import { CircleCheck, CircleDashed, Rocket } from "lucide-react";
import { Button } from "@/components/Button";
import { Modal } from "@/components/Modal";
import { Section, Working } from "@/components/Parts";
import { TextField } from "@/components/TextField";
import type { ReleaseCheck } from "@/domain/rules";
import { inputDate, longDate, daysUntil } from "@/lib/dates";
import { useWorking } from "@/lib/useWorking";

/** The date, the list of what must be true, and the one button that releases. */
export function ReleaseCard({
  title,
  checks,
  date,
  onDate,
  onRelease,
  confirm,
}: {
  title: string;
  checks: ReleaseCheck[];
  date?: string;
  onDate: (iso: string) => void;
  onRelease: () => void;
  confirm: string;
}) {
  const { working, run } = useWorking(1500);
  const [asking, setAsking] = useState(false);
  const left = checks.filter((c) => !c.done).length;
  const early = date ? daysUntil(date) > 0 : false;
  return (
    <Section title={title} hint={left ? `${left} of ${checks.length} still to do. The release is held until then.` : "Everything is done. It's ready when you are."}>
      <div className="flex flex-col gap-5">
        <ul className="flex flex-col gap-2.5">
          {checks.map((c) => (
            <li key={c.id} className="flex items-start gap-2.5 text-body">
              {c.done ? (
                <CircleCheck className="mt-0.5 size-4 shrink-0 text-green-text" aria-label="Done" />
              ) : (
                <CircleDashed className="mt-0.5 size-4 shrink-0 text-orange-text" aria-label="Still to do" />
              )}
              <span className="flex flex-col">
                <span className="text-label">{c.label}</span>
                {c.detail && !c.done ? <span className="text-footnote text-label-secondary">{c.detail}</span> : null}
              </span>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-end gap-3 border-t border-separator pt-4">
          <TextField
            label="Release date"
            type="date"
            className="w-44"
            min={inputDate(new Date().toISOString())}
            value={date ? inputDate(date) : ""}
            onChange={(e) => e.target.value && onDate(new Date(`${e.target.value}T09:00:00`).toISOString())}
          />
          {working ? (
            <Working>Releasing to the live platform</Working>
          ) : (
            <Button className="min-h-10" disabled={left > 0} leadingIcon={<Rocket aria-hidden />} onClick={() => setAsking(true)}>
              {early ? "Release early" : "Release now"}
            </Button>
          )}
        </div>
      </div>
      <Modal
        open={asking}
        onClose={() => setAsking(false)}
        title="Release to the live platform?"
        description={confirm}
        footer={
          <>
            <Button variant="secondary" onClick={() => setAsking(false)}>Not yet</Button>
            <Button onClick={() => { setAsking(false); run("release", onRelease); }}>Release</Button>
          </>
        }
      >
        <p className="text-callout text-label-secondary">
          {early && date ? `It's planned for ${longDate(date)}. Releasing now brings it forward. ` : ""}
          This is a demo: no trading platform is connected.
        </p>
      </Modal>
    </Section>
  );
}

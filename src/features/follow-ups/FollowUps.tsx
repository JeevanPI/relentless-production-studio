import { CheckCheck, Mail } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Avatar } from "@/components/Content";
import { EmptyState } from "@/components/EmptyState";
import { partyName, partyTitle } from "@/data/people";
import { followUpsByPerson, isLate, type FollowUp, type PersonFollowUps } from "@/domain/studio";
import { cn } from "@/lib/cn";
import { ago, daysUntil, shortDate } from "@/lib/dates";
import { plural } from "@/lib/format";
import { useStudio } from "@/store/studio";
import { RecordButton } from "@/features/follow-ups/RecordButton";
import { useFollowUp } from "@/features/follow-ups/useFollowUp";

function when(f: FollowUp): string {
  const asked = f.askedAt ? `Asked ${ago(f.askedAt).toLowerCase()}` : "Not asked yet";
  if (!f.due) return asked;
  return `${asked} · ${daysUntil(f.due) < 0 ? "was due" : "due"} ${shortDate(f.due)}`;
}

/** Everything the TPM needs from people, one card each, with one message that covers all of it. */
export function FollowUps() {
  const people = followUpsByPerson(useStudio());
  const { ask, record, dialogs } = useFollowUp();
  if (!people.length) return <EmptyState icon={CheckCheck} title="Nothing to follow up" description="You have everything you need from people." />;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-body text-label-secondary">
        What you need from people outside Product Studio. Send the drafted message, then record what comes back.
      </p>
      {people.map(({ party, items }) => {
        // One message covers what hasn't been asked for and what is overdue. With neither, it's a reminder.
        const due = items.filter((i) => !i.askedAt || isLate(i));
        const send = due.length ? due : items;
        const name = partyName(party);
        return (
          <Card key={party.role + (party.carrier ?? "")} padded={false} aria-label={name} role="group">
            <div className="flex flex-wrap items-center gap-3 border-b border-separator px-4 py-3 md:px-5">
              <Avatar name={name} />
              <div className="flex min-w-0 flex-1 basis-48 flex-col">
                <h2 className="text-headline text-label">{name}</h2>
                <p className="text-callout text-label-secondary">{partyTitle(party)} · {plural(items.length, "thing")} needed</p>
              </div>
              <Button size="sm" variant={due.length ? "primary" : "secondary"} leadingIcon={<Mail aria-hidden />} onClick={() => ask(send)}>
                {due.length > 1 ? `Get one message for ${due.length}` : due.length ? "Get the message" : "Send a reminder"}
              </Button>
            </div>
            <ul>
              {items.map((f) => (
                <li key={f.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-separator px-4 py-3 last:border-0 md:px-5">
                  <div className="flex min-w-0 flex-1 basis-64 flex-col">
                    <span className="text-body text-label">{f.text}</span>
                    <Link to={f.to} className="truncate text-callout text-label-secondary hover:underline">{f.workName}</Link>
                    <span className={cn("text-footnote", isLate(f) ? "font-semibold text-orange-text" : "text-label-secondary")}>{when(f)}</span>
                  </div>
                  <RecordButton item={f} onRecord={record} />
                </li>
              ))}
            </ul>
          </Card>
        );
      })}
      {dialogs}
    </div>
  );
}

/** The same people in a few lines, for the dashboard and reports. */
export function FollowUpSummary({ people }: { people: PersonFollowUps[] }) {
  return (
    <ul>
      {people.map(({ party, items }) => {
        const late = items.filter(isLate).length;
        const fresh = items.filter((i) => !i.askedAt).length;
        return (
          <li key={party.role + (party.carrier ?? "")} className="border-b border-separator last:border-0">
            <Link to="/inbox?tab=follow-ups" className="flex items-center gap-3 px-4 py-3 hover:bg-fill md:px-5">
              <Avatar name={partyName(party)} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-body text-label"><span className="font-medium">{partyName(party)}</span><span className="text-label-secondary"> · {partyTitle(party)}</span></span>
                <span className="truncate text-callout text-label-secondary">{items.map((i) => i.text).join(", ")}</span>
              </span>
              <span className={cn("shrink-0 text-footnote", late ? "font-semibold text-orange-text" : fresh ? "font-semibold text-accent-text" : "text-label-secondary")}>
                {late ? `${late} overdue` : fresh ? `${fresh} to ask` : "Asked"}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

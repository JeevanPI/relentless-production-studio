import { Bell } from "lucide-react";
import { Link } from "react-router-dom";
import { useState } from "react";
import { IconButton } from "@/components/Button";
import { Popover } from "@/components/Overlay";
import { EventIcon, eventLink } from "@/components/EventRow";
import { ago } from "@/lib/dates";
import { markSeen, useStudio } from "@/store/studio";

/** What the agents did since the TPM last looked. */
export function Notifications() {
  const { events, seenAt } = useStudio();
  const [open, setOpen] = useState(false);
  const others = events.filter((e) => e.agent).reverse();
  const unseen = others.filter((e) => e.at > seenAt).length;
  return (
    <span className="relative inline-flex">
    <Popover
      align="end"
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next && unseen) markSeen();
      }}
      className="w-[min(380px,calc(100vw-24px))] p-0"
      trigger={
        <IconButton
          label={unseen ? `Notifications, ${unseen} new` : "Notifications"}
          icon={<Bell aria-hidden />}
          variant="secondary"
        />
      }
    >
      <p className="border-b border-separator px-4 py-3 text-headline">What your AI team did</p>
      <ul className="max-h-[60vh] overflow-y-auto">
        {others.slice(0, 8).map((e) => (
          <li key={e.id} className="border-b border-separator last:border-0">
            <Link
              to={eventLink(e)}
              onClick={() => setOpen(false)}
              className="flex items-start gap-3 px-4 py-3 hover:bg-fill"
            >
              <EventIcon event={e} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-callout text-label">{e.text}</span>
                <span className="text-footnote text-label-secondary">{ago(e.at)}</span>
              </span>
              {e.at > seenAt ? <span className="mt-1.5 size-2 rounded-full bg-accent" aria-label="New" /> : null}
            </Link>
          </li>
        ))}
      </ul>
    </Popover>
      {unseen ? (
        <span aria-hidden className="pointer-events-none absolute -right-1 -top-1 size-2.5 rounded-full bg-accent ring-2 ring-white" />
      ) : null}
    </span>
  );
}

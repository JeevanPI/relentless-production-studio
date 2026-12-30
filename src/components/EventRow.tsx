import { Avatar } from "@/components/Content";
import { AgentIcon } from "@/components/Parts";
import { agent } from "@/data/people";
import type { StudioEvent } from "@/data/types";
import { dateTime } from "@/lib/dates";

export function EventIcon({ event }: { event: StudioEvent }) {
  return event.agent ? <AgentIcon id={event.agent} /> : <Avatar name={event.person ?? "Someone"} />;
}

// eslint-disable-next-line react-refresh/only-export-components
export function eventLink(event: StudioEvent): string {
  if (!event.workId) return "/audit";
  return event.workId.startsWith("ch-") ? `/changes/${event.workId}` : `/builds/${event.workId}`;
}

// eslint-disable-next-line react-refresh/only-export-components
export const eventWho = (event: StudioEvent) =>
  event.agent ? `${agent(event.agent).name} agent` : (event.person ?? "Someone");

/** One thing that happened: who, what, when, and for agents what they read and changed. */
export function EventRow({ event, work }: { event: StudioEvent; work?: string }) {
  return (
    <li className="flex items-start gap-3 border-b border-separator px-4 py-3 last:border-0 md:px-5">
      <EventIcon event={event} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-body text-label">{event.text}</p>
        <p className="text-footnote text-label-secondary">
          {eventWho(event)} · {dateTime(event.at)}
          {work ? ` · ${work}` : ""}
        </p>
        {event.read?.length || event.changed?.length ? (
          <p className="text-footnote text-label-secondary">
            {event.read?.length ? <>Read: {event.read.join(", ")}. </> : null}
            {event.changed?.length ? <>Changed: {event.changed.join(", ")}.</> : null}
          </p>
        ) : null}
      </div>
    </li>
  );
}

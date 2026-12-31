import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { StatusPill } from "@/components/StatusPill";
import { partyName } from "@/data/people";
import { SOURCE_TYPES } from "@/data/sourceTypes";
import type { Source } from "@/data/types";
import { openFindingsIn } from "@/domain/sources";
import { shortDate } from "@/lib/dates";
import { plural } from "@/lib/format";

/** Something the TPM gathered: what it is, who it came from, and whether it still needs checking. */
export function SourceRow({ source, product }: { source: Source; product?: string }) {
  const { icon: Icon, short } = SOURCE_TYPES[source.type];
  const open = openFindingsIn(source).length;
  return (
    <li className="border-b border-separator last:border-0">
      <Link to={`/sources/${source.id}`} className="group flex items-center gap-3 px-4 py-3 hover:bg-fill md:px-5">
        <Icon className="size-5 shrink-0 text-label-secondary" strokeWidth={1.5} aria-hidden />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-body font-medium text-label">{source.title}</span>
          <span className="truncate text-callout text-label-secondary">
            {[short, source.with.role === "tpm" ? null : partyName(source.with), shortDate(source.at), product].filter(Boolean).join(" · ")}
          </span>
        </span>
        {source.status === "planned" ? (
          <StatusPill status="planned" tone="neutral" label="Planned" />
        ) : source.status === "review" ? (
          <StatusPill status="review" tone="warning" label={open ? `${plural(open, "item")} to check` : "Ready to use"} />
        ) : (
          <StatusPill status="filed" tone="success" label="Used" />
        )}
        <ArrowRight className="size-4 shrink-0 text-label-tertiary transition-transform group-hover:translate-x-0.5 max-sm:hidden" aria-hidden />
      </Link>
    </li>
  );
}

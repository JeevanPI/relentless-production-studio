import type { Build } from "@/data/types";
import { BUILD_STEPS } from "@/domain/rules";
import { SimpleTable } from "@/components/Parts";
import { Disclosure } from "@/components/Content";

// Checked for colour blindness; amber is light on white, so every bar also carries its figure.
const WORKING = "#2a78d6";
const WAITING = "#eda100";
const days = (n: number) => `${n.toFixed(1)} ${n.toFixed(1) === "1.0" ? "day" : "days"}`;

/** Average days per step, split into working and waiting. */
export function TimeChart({ builds }: { builds: Build[] }) {
  const rows = BUILD_STEPS.map((s) => {
    const all = builds.flatMap((b) => b.time.filter((t) => t.step === s.key));
    const avg = (key: "working" | "waiting") => (all.length ? all.reduce((n, t) => n + t[key], 0) / all.length : 0);
    return { label: s.label, count: all.length, working: avg("working"), waiting: avg("waiting") };
  }).filter((r) => r.count);
  if (!rows.length) return <p className="text-body text-label-secondary">Times appear as products finish their first step.</p>;
  const max = Math.max(...rows.map((r) => r.working + r.waiting));
  const total = rows.reduce((n, r) => ({ working: n.working + r.working, waiting: n.waiting + r.waiting }), { working: 0, waiting: 0 });
  const share = Math.round((total.waiting / (total.working + total.waiting)) * 100);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-body text-label"><span className="font-semibold">{share}% of the time is waiting</span> for people to reply, send or sign.</p>
      <ul className="flex gap-5 text-callout text-label-secondary" aria-label="Legend">
        <li className="flex items-center gap-2"><span className="size-3 rounded-[3px]" style={{ background: WORKING }} /> Working</li>
        <li className="flex items-center gap-2"><span className="size-3 rounded-[3px]" style={{ background: WAITING }} /> Waiting</li>
      </ul>
      <ul className="flex flex-col gap-3">
        {rows.map((r) => (
          <li key={r.label} className="group relative grid grid-cols-[6.5rem_minmax(0,1fr)_4rem] items-center gap-3 py-1 text-callout" tabIndex={0} aria-label={`${r.label}: working ${days(r.working)}, waiting ${days(r.waiting)}`}>
            <span className="text-label">{r.label}</span>
            <span className="flex h-4 gap-0.5" aria-hidden>
              <span style={{ width: `${(r.working / max) * 100}%`, background: WORKING }} />
              <span className="rounded-r-[4px]" style={{ width: `${(r.waiting / max) * 100}%`, background: WAITING }} />
            </span>
            <span className="text-right tabular text-label-secondary">{days(r.working + r.waiting)}</span>
            <span role="tooltip" className="pointer-events-none absolute -top-8 left-28 z-10 hidden whitespace-nowrap rounded-control border border-separator bg-bg-elevated px-2.5 py-1 text-footnote text-label shadow-card-lift group-hover:block group-focus:block">
              Working {days(r.working)} · Waiting {days(r.waiting)}
            </span>
          </li>
        ))}
      </ul>
      <Disclosure summary="Show as a table">
        <SimpleTable
          label="Average days per step"
          minWidth={320}
          head={["Step", "Working", "Waiting"]}
          rows={rows.map((r) => [r.label, days(r.working), days(r.waiting)])}
        />
      </Disclosure>
    </div>
  );
}

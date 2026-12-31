import { CircleCheck, CircleDashed, CircleX, Lock, Wrench } from "lucide-react";
import { Button } from "@/components/Button";
import { Section, SimpleTable, Working } from "@/components/Parts";
import type { TestCheck, WorkState } from "@/data/types";
import { failingNow, lastRun, testStatus, totalCases } from "@/domain/rules";
import { dateTime } from "@/lib/dates";
import { csv, download } from "@/lib/download";
import { cn } from "@/lib/cn";
import { money, plural } from "@/lib/format";

const STATUS_TEXT = {
  not_run: "Not run yet",
  stale: "This version hasn't been tested yet",
  failed: "Some tests are failing",
  passed: "Every test passes",
};

// eslint-disable-next-line react-refresh/only-export-components
export function testRecordRows(name: string, tests: TestCheck[], state: WorkState): string[][] {
  return [
    ["Test record", name],
    ["Version", "Run at", "Group", "Test", "Cases", "Result"],
    ...state.runs.flatMap((r) =>
      tests.map((t) => [`v${r.version}`, dateTime(r.at), t.group, t.name, String(t.cases), r.failed.includes(t.id) ? "Failed" : "Passed"]),
    ),
  ];
}

/** Results for the current version, with failures first, plus the record of every run. */
export function TestResults({
  name,
  tests,
  state,
  working,
  onRun,
  onFix,
  locked,
  runBlock,
}: {
  name: string;
  tests: TestCheck[];
  state: WorkState;
  working: string | null;
  onRun: () => void;
  onFix: (id: string) => void;
  locked: boolean;
  runBlock?: string | null;
}) {
  const status = testStatus(state);
  const run = lastRun(state);
  const failed = new Set(status === "failed" ? run?.failed : []);
  const fresh = status === "passed" || status === "failed";
  const fixable = new Set(failingNow(tests, state.fixed));
  const sorted = [...tests].sort((a, b) => Number(failed.has(b.id)) - Number(failed.has(a.id)));
  const examples = tests.find((t) => t.examples)?.examples;
  const pricing = tests.find((t) => t.examples);
  const wrongNow = pricing ? failed.has(pricing.id) : false;
  const isSwap = examples?.some((e) => e.before !== undefined);

  return (
    <div className="flex flex-col gap-6">
      <Section
        title={STATUS_TEXT[status]}
        hint={`${plural(totalCases(tests), "check")} on version ${state.version}${run && fresh ? `, last run ${dateTime(run.at)}` : ""}`}
        flush
        action={
          locked ? null : working === "run" ? (
            <Working>Running {totalCases(tests).toLocaleString("en-GB")} checks</Working>
          ) : (
            <div className="flex items-center gap-3">
              {runBlock ? <span className="inline-flex items-center gap-1.5 text-footnote text-label-secondary"><Lock className="size-3.5 shrink-0" aria-hidden /> {runBlock}</span> : null}
              <Button variant={status === "passed" || failed.size ? "secondary" : "primary"} disabled={Boolean(runBlock)} onClick={onRun}>
                {run ? "Run again" : "Run all tests"}
              </Button>
            </div>
          )
        }
      >
        <ul>
          {sorted.map((t) => {
            const bad = failed.has(t.id);
            const Icon = !fresh ? CircleDashed : bad ? CircleX : CircleCheck;
            return (
              <li key={t.id} className="flex flex-wrap items-start gap-x-4 gap-y-2 border-b border-separator px-4 py-3 last:border-0 md:px-5">
                <Icon
                  className={cn("mt-0.5 size-5 shrink-0", !fresh ? "text-label-tertiary" : bad ? "text-red-text" : "text-green-text")}
                  aria-label={!fresh ? "Not tested" : bad ? "Failed" : "Passed"}
                />
                <div className="flex min-w-0 flex-1 basis-60 flex-col">
                  <span className="text-body text-label">{t.name}</span>
                  {bad && t.failsFirst ? <span className="text-callout text-red-text">{t.failsFirst.failure}</span> : null}
                  {!bad && t.failsFirst && state.fixed.includes(t.id) ? (
                    <span className="text-callout text-label-secondary">Fixed: {t.failsFirst.fix}</span>
                  ) : null}
                  <span className="text-footnote text-label-secondary">
                    {t.group} · {plural(t.cases, "case")}
                  </span>
                </div>
                {bad && !locked && !runBlock && fixable.has(t.id) ? (
                  working === t.id ? (
                    <Working>The Builder agent is fixing it</Working>
                  ) : (
                    <Button size="sm" leadingIcon={<Wrench aria-hidden />} onClick={() => onFix(t.id)}>
                      Send to the Builder agent
                    </Button>
                  )
                ) : null}
              </li>
            );
          })}
        </ul>
      </Section>

      {examples ? (
        <Section
          title={isSwap ? "Prices before and after" : "Prices against the workbook"}
          hint="The actuary's own worked examples. The AI never judges a price."
          flush
        >
          <SimpleTable
            label="Price examples"
            head={isSwap ? ["Example", "Old price", "New workbook", "Our price", "Result"] : ["Example", "Workbook", "Our price", "Result"]}
            rows={examples.map((e) => {
              const ours = wrongNow && e.wrong !== undefined ? e.wrong : e.expected;
              const ok = ours === e.expected;
              return [
                e.name,
                ...(isSwap ? [<span key="b" className="tabular text-label-secondary">{money(e.before ?? 0)}</span>] : []),
                <span key="w" className="tabular">{money(e.expected)}</span>,
                <span key="o" className={cn("tabular", fresh && !ok && "font-semibold text-red-text")}>{fresh ? money(ours) : "Not tested"}</span>,
                fresh ? (
                  <span key="r" className={ok ? "text-green-text" : "font-semibold text-red-text"}>
                    {ok ? "Match" : `${money(Math.abs(ours - e.expected))} out`}
                  </span>
                ) : (
                  "–"
                ),
              ];
            })}
          />
        </Section>
      ) : null}

      <Section
        title="Test record"
        hint="What ran, when, and the result. It goes in the approval pack."
        flush={state.runs.length > 0}
        action={
          state.runs.length ? (
            <Button size="sm" variant="secondary" onClick={() => download("test-record.csv", csv(testRecordRows(name, tests, state)), "text/csv")}>
              Download record
            </Button>
          ) : null
        }
      >
        {state.runs.length ? (
          <SimpleTable
            label="Test runs"
            minWidth={420}
            head={["Version", "Run", "Result"]}
            rows={[...state.runs].reverse().map((r) => [
              `Version ${r.version}`,
              dateTime(r.at),
              r.failed.length ? <span key="f" className="text-red-text">{r.failed.length} of {tests.length} tests failed</span> : <span key="p" className="text-green-text">All {tests.length} tests passed</span>,
            ])}
          />
        ) : (
          <p className="text-callout text-label-secondary">The first run will appear here.</p>
        )}
      </Section>
    </div>
  );
}

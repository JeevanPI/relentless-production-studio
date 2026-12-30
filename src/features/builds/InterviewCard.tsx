import { ArrowRight, Mic } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { useToast } from "@/components/toastContext";
import { P, partyName } from "@/data/people";
import type { Build, BuildState, Source } from "@/data/types";
import { draftGuide } from "@/domain/sources";
import { longDate } from "@/lib/dates";
import { plural } from "@/lib/format";
import { markNotNeeded } from "@/store/studio";

const SHOWN = 3;

/** The interview while it's still to do. It stands out because only the TPM can get it, and it settles what the documents leave open. */
export function InterviewCard({ build, state, linked }: { build: Build; state: BuildState; linked?: Source }) {
  const showToast = useToast();
  const who = partyName(linked?.with ?? P.underwriter);
  const checking = linked?.status === "review";
  const questions = linked ? linked.guide : draftGuide(P.underwriter, build, state);
  const gaps = questions.filter((q) => q.issueId).length;
  return (
    <Card padded={false} className="border-accent bg-tint-accent">
      <section aria-labelledby="interview-title" className="flex flex-wrap items-start gap-x-4 gap-y-4 p-4 md:p-5">
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-fill text-on-accent">
          <Mic className="size-5" strokeWidth={1.75} />
        </span>
        <div className="flex min-w-0 flex-1 basis-72 flex-col gap-1">
          <p className="text-footnote font-semibold text-accent-text">
            {checking ? "Ready for you to check" : linked ? `Planned for ${longDate(linked.at)}` : "Recommended"}
          </p>
          <h2 id="interview-title" className="text-title-3 text-label">Interview with the lead underwriter</h2>
          <p className="max-w-2xl text-body text-label">
            {checking
              ? "The Analyst agent has read it. Keep what's right, and it goes on the product."
              : `Documents don't say everything. ${who} can tell you what isn't written down${gaps ? `, and settle ${plural(gaps, "gap")} the agents found in your documents` : ""}.`}
          </p>
          {!checking && questions.length ? (
            <div className="mt-2 text-callout text-label-secondary">
              <p className="font-medium text-label">{plural(questions.length, "question")} ready to ask</p>
              <ul className="list-disc pl-5">
                {questions.slice(0, SHOWN).map((q) => <li key={q.id}>{q.text}</li>)}
              </ul>
              {questions.length > SHOWN ? <p className="pl-5">and {questions.length - SHOWN} more</p> : null}
            </div>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            onClick={() => {
              markNotNeeded(build.id, "interview", true);
              showToast("Carrying on without an interview");
            }}
          >
            Carry on without it
          </Button>
          <Button asChild>
            <Link to={linked ? `/sources/${linked.id}` : `/sources?new=1&build=${build.id}`}>
              {checking ? "Check what was found" : linked ? "Open interview" : "Plan interview"} <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>
      </section>
    </Card>
  );
}

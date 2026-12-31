import { Binoculars, FileText } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/Button";
import { Facts, Section } from "@/components/Parts";
import { ReleaseCard } from "@/components/Release";
import { useToast } from "@/components/toastContext";
import { partyTitle } from "@/data/people";
import { buildReadiness, totalCases } from "@/domain/rules";
import { productPath } from "@/domain/studio";
import { longDate } from "@/lib/dates";
import { goLive, setBuildDate } from "@/store/studio";
import type { StepProps } from "@/features/builds/BuildWorkspacePage";

export function LiveStep({ build, state }: StepProps) {
  const showToast = useToast();
  const notReady = buildReadiness(build, state);
  if (state.liveAt) {
    return (
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Section title={`Live since ${longDate(state.liveAt)}`} hint={`Version ${state.version} on Insly, the trading platform`}>
          <Facts
            className="lg:grid-cols-2"
            items={[
              ["Quoting", "On"],
              ["Binding", "On"],
              ["Documents", `${build.parts.find((p) => p.id === "documents")?.rows.length ?? 0} templates live`],
              ["Regression pack", `${totalCases(build.tests)} checks added`],
            ]}
          />
          <Button className="mt-5" asChild>
            <Link to={`${productPath(build.id)}?tab=definition`}>See what was built</Link>
          </Button>
        </Section>
        <Section title="First 14 days">
          <ul className="flex flex-col gap-3 text-body">
            <li className="flex gap-2.5">
              <Binoculars className="mt-0.5 size-4 shrink-0 text-indigo-text" aria-hidden /> The Watch agent checks quotes, referrals and documents every day, and after every platform release.
            </li>
            <li className="flex gap-2.5">
              <FileText className="mt-0.5 size-4 shrink-0 text-indigo-text" aria-hidden /> The Writer agent published the documentation to match version {state.version}.
            </li>
          </ul>
        </Section>
      </div>
    );
  }
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <ReleaseCard
        title="Release"
        date={state.releaseDate}
        onDate={(iso) => setBuildDate(build.id, iso)}
        onRelease={() => { if (goLive(build.id)) showToast(`${build.name} is live`); }}
        confirm="Brokers will be able to quote, bind and receive documents straight away."
        checks={[
          { id: "ready", label: "Documents, drafts and tests", detail: notReady ?? undefined, done: !notReady },
          ...build.signOffs.map((s) => ({ id: s.id, label: s.party.role === "tpm" ? "Your approval" : `${partyTitle(s.party)}'s approval`, done: Boolean(state.signedOff[s.id]) })),
          { id: "date", label: "Release date", done: Boolean(state.releaseDate) },
        ]}
      />
      <Section title="What happens on the day">
        <ol className="flex list-decimal flex-col gap-2 pl-5 text-body text-label">
          <li>The approved version is released to Insly, the trading platform.</li>
          <li>Brokers can quote, bind and receive documents.</li>
          <li>The Writer agent publishes the documentation for that version.</li>
          <li>The Watch agent adds it to the regression pack and starts watching.</li>
        </ol>
        <p className="mt-4 text-callout text-label-secondary">
          How the product gets into Insly is still to confirm. See <Link className="font-medium text-accent-text hover:underline" to="/knowledge?tab=platform">platform set-up</Link>.
        </p>
      </Section>
    </div>
  );
}

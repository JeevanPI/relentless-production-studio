import type { ReactNode } from "react";
import {
  ArrowRight,
  Ban,
  Calculator,
  CircleAlert,
  CircleCheck,
  ClipboardCheck,
  EyeOff,
  FileText,
  FlaskConical,
  GitPullRequestArrow,
  Lightbulb,
  ListChecks,
  MessageCircleQuestion,
  UserRoundSearch,
  type LucideIcon,
} from "lucide-react";
import { Link } from "react-router-dom";
import { ProgressBar } from "@/components/Content";
import { Facts, Section } from "@/components/Parts";
import { partyLabel } from "@/data/people";
import { ROUTES } from "@/data/products";
import type { LiveProduct } from "@/data/types";
import { builtParts } from "@/domain/built";
import { allBuilds, buildDay, classOf } from "@/domain/studio";
import { cn } from "@/lib/cn";
import { longDate } from "@/lib/dates";
import { plural } from "@/lib/format";
import { useStudio } from "@/store/studio";

const ICONS: Record<string, LucideIcon> = {
  "Statements of fact": ListChecks,
  Questions: MessageCircleQuestion,
  "Decline rules": Ban,
  "Referral rules": UserRoundSearch,
  "Rating factors": Calculator,
  Documents: FileText,
  "Hidden fields": EyeOff,
};

/** What a broker's case goes through, in the order it happens. */
function journey(p: LiveProduct): { icon: LucideIcon; title: string; text: string }[] {
  const asked = {
    automatic: `The broker confirms the statement of facts and answers ${plural(p.questions, "question")}`,
    referrals: `The broker answers ${plural(p.questions, "question")} online`,
    aggregator: `The answers to ${plural(p.questions, "question")} are matched to the aggregator's fields`,
    manual: `The broker completes a fact finder of ${plural(p.questions, "question")}`,
  }[p.trading];
  const manual = p.trading === "manual";
  return [
    { icon: MessageCircleQuestion, title: "Asked", text: asked },
    { icon: Ban, title: "Declined", text: `${plural(p.declineRules, "rule")} turn away what it can't cover` },
    ...(manual
      ? [{ icon: UserRoundSearch, title: "Reviewed", text: "Every other case goes to an underwriter" }]
      : [
          ...(p.referralRules ? [{ icon: UserRoundSearch, title: "Referred", text: `${plural(p.referralRules, "rule")} send unusual cases to an underwriter` }] : []),
          { icon: CircleCheck, title: "Quoted", text: "Everyone else gets a price straight away" },
        ]),
  ];
}

function Notice({ tone, icon: Icon, to, link, children }: { tone: "red" | "accent" | "green"; icon: LucideIcon; to?: string; link?: string; children: ReactNode }) {
  return (
    <li
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-1 rounded-control px-4 py-3 text-body",
        { red: "bg-tint-red text-red-text", accent: "bg-tint-accent text-accent-text", green: "bg-tint-green text-green-text" }[tone],
      )}
    >
      <Icon className="size-5 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1 basis-52">{children}</span>
      {to ? (
        <Link to={to} className="inline-flex items-center gap-1 font-semibold hover:underline">
          {link} <ArrowRight className="size-4" aria-hidden />
        </Link>
      ) : null}
    </li>
  );
}

function Share({ label, n, of, tone }: { label: string; n: number; of: number; tone: "accent" | "green" | "orange" }) {
  const pct = Math.round((n / of) * 100);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-callout text-label-secondary">{label}</span>
        <span className="tabular text-body text-label">
          <span className="font-semibold">{n.toLocaleString("en-GB")}</span> <span className="text-label-secondary">({pct}%)</span>
        </span>
      </div>
      <ProgressBar label={label} value={n} max={of} tone={tone} />
    </div>
  );
}

/** The live product on one page: is it all right, what's in it, how it works, and how it's doing. */
export function ProductOverview({ product: p, failing, changes, suggestions, versions }: {
  product: LiveProduct;
  failing: number;
  changes: number;
  suggestions: number;
  versions: { version: string; at: string; text: string }[];
}) {
  const studio = useStudio();
  const counts = builtParts(studio, p).flatMap((x) => x.counts.map(([label, n]) => ({ part: x.id, label, n: Number(n) }))).filter((x) => x.n > 0);
  const tiles = [...counts, { part: "proof", label: "Tests", n: p.checks }];
  const build = allBuilds(studio).find((b) => b.id === p.fromBuild);
  const state = build && studio.builds[build.id];
  const { quotes, bound, referred } = p.usage;

  return (
    <div className="flex flex-col gap-6">
      <ul className="flex flex-col gap-2" aria-label="How it is now">
        {failing ? (
          <Notice tone="red" icon={CircleAlert} to="?tab=tests" link="See what failed">{plural(failing, "test is", "tests are")} failing on this product.</Notice>
        ) : (
          <Notice tone="green" icon={CircleCheck}>Working as it should. Every test passes.</Notice>
        )}
        {changes ? <Notice tone="accent" icon={GitPullRequestArrow} to="?tab=changes" link="See changes">{plural(changes, "change")} in progress.</Notice> : null}
        {suggestions ? <Notice tone="accent" icon={Lightbulb} to="?tab=suggestions" link="Look at them">{plural(suggestions, "suggestion")} from the Watch agent.</Notice> : null}
      </ul>

      <section aria-labelledby="whats-in-it" className="flex flex-col gap-3">
        <h2 id="whats-in-it" className="text-title-3 text-label">What's in it</h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]">
          {tiles.map(({ part, label, n }) => {
            const Icon = ICONS[label] ?? FlaskConical;
            return (
              <li key={label}>
                <Link
                  to={`?tab=definition&part=${part}`}
                  className="flex h-full flex-col gap-2 rounded-card border border-card-edge bg-bg-elevated p-4 shadow-card transition-colors hover:border-accent hover:bg-tint-accent"
                >
                  <Icon className="size-5 text-accent-text" strokeWidth={1.75} aria-hidden />
                  <span className="flex flex-col">
                    <span className="tabular text-title-1 text-label">{n.toLocaleString("en-GB")}</span>
                    <span className="text-callout text-label-secondary">{label}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <Section title="How it works" hint={`${ROUTES[p.trading].label}. What happens to each case, in order.`}>
            <ol className="flex flex-col">
              {journey(p).map((s, i, all) => (
                <li key={s.title} className="relative flex gap-4 pb-5 last:pb-0">
                  {i < all.length - 1 ? <span aria-hidden className="absolute bottom-0 left-[1.0625rem] top-9 w-0.5 bg-separator" /> : null}
                  <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-tint-accent text-accent-text">
                    <s.icon className="size-[1.125rem]" strokeWidth={1.75} />
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="text-headline text-label">{s.title}</span>
                    <span className="text-body text-label-secondary">{s.text}</span>
                  </span>
                </li>
              ))}
            </ol>
          </Section>
          <Section title="Details">
            <Facts
              className="lg:grid-cols-2"
              items={[
                ["Class of insurance", classOf(p)],
                ["Insurer", p.carrier],
                ["Wording", p.wording],
                ["Prices from", p.ratingVersion],
              ]}
            />
          </Section>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Section title="Last 30 days">
            {quotes ? (
              <div className="flex flex-col gap-4">
                <p className="flex items-baseline gap-2">
                  <span className="tabular text-title-1 text-label">{quotes.toLocaleString("en-GB")}</span>
                  <span className="text-body text-label-secondary">quotes</span>
                </p>
                <Share label="Became policies" n={bound} of={quotes} tone="green" />
                <Share label="Went to an underwriter" n={referred} of={quotes} tone="orange" />
              </div>
            ) : (
              <p className="text-body text-label-secondary">Just launched. Quotes, policies and referrals show here after the first quotes.</p>
            )}
          </Section>
          {build && state?.liveAt ? (
            <Section title="Who approved it" hint={`Built in ${plural(buildDay(build, state), "day")}, from brief to live`}>
              <ul className="flex flex-col gap-3">
                {build.signOffs.map((x) => (
                  <li key={x.id} className="flex items-start gap-3">
                    <ClipboardCheck className="mt-0.5 size-5 shrink-0 text-green-text" strokeWidth={1.75} aria-hidden />
                    <span className="flex min-w-0 flex-col">
                      <span className="text-body font-medium text-label">{x.party.role === "tpm" ? "You" : partyLabel(x.party)}</span>
                      {state.signedOff[x.id] ? <span className="text-callout text-label-secondary">{longDate(state.signedOff[x.id])}</span> : null}
                    </span>
                  </li>
                ))}
              </ul>
            </Section>
          ) : (
            <Section
              title="Latest versions"
              action={<Link to="?tab=versions" className="text-callout font-medium text-accent-text hover:underline">See all</Link>}
            >
              <ul className="flex flex-col gap-3">
                {versions.slice(0, 3).map((v) => (
                  <li key={v.version} className="flex flex-col">
                    <span className="text-body font-medium text-label">{v.text}</span>
                    <span className="text-callout text-label-secondary">{v.version} · {longDate(v.at)}</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}

import { ArrowRight, CircleCheck, Mic, Plus, Rocket, TriangleAlert, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { EventRow } from "@/components/EventRow";
import { Page, Section } from "@/components/Parts";
import { TPM_NAME, partyName } from "@/data/people";
import { allBuilds, buildPath, expectedLive, followUpsByPerson, inbox, isLate, liveProducts } from "@/domain/studio";
import { cn } from "@/lib/cn";
import { shortDate } from "@/lib/dates";
import { plural } from "@/lib/format";
import { useStudio } from "@/store/studio";
import { BuildRows } from "@/features/builds/BuildRows";
import { Welcome } from "@/features/dashboard/Welcome";
import { InboxRow } from "@/features/inbox/InboxRow";
import { FollowUpSummary } from "@/features/follow-ups/FollowUps";

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

/** One line on something worth knowing, linking to the page that has the rest. */
function Glance({ icon: Icon, tone, title, text, to }: { icon: LucideIcon; tone: "ok" | "bad" | "plain"; title: string; text: string; to: string }) {
  return (
    <Link to={to} className="flex items-start gap-3 rounded-card border border-card-edge bg-bg-elevated p-4 shadow-card transition-shadow hover:shadow-card-lift">
      <Icon className={cn("mt-0.5 size-5 shrink-0", tone === "ok" ? "text-green-text" : tone === "bad" ? "text-red-text" : "text-label-secondary")} aria-hidden />
      <span className="flex min-w-0 flex-col">
        <span className="text-headline text-label">{title}</span>
        <span className="text-callout text-label-secondary">{text}</span>
      </span>
    </Link>
  );
}

export function DashboardPage() {
  const studio = useStudio();
  const items = inbox(studio);
  const [first, ...others] = items;
  const builds = allBuilds(studio).filter((b) => !studio.builds[b.id].liveAt);
  const products = liveProducts(studio);
  const lastRun = studio.runs[0];
  const broken = new Set(
    lastRun.failures.filter((f) => !f.changeId || !studio.changes[f.changeId]?.releasedAt).map((f) => f.productId),
  );
  const people = followUpsByPerson(studio);
  const slow = people.reduce((n, p) => n + p.items.filter(isLate).length, 0);
  const nextInterview = studio.sources.filter((i) => i.status === "planned").sort((a, b) => a.at.localeCompare(b.at))[0];
  const latest = studio.events.filter((e) => e.agent).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 4);
  const nextLive = [...builds].sort((a, b) => expectedLive(a, studio.builds[a.id]).localeCompare(expectedLive(b, studio.builds[b.id])))[0];
  const more = "text-callout font-medium text-accent-text hover:underline";

  return (
    <Page
      title={`${greeting()}, ${TPM_NAME.split(" ")[0]}`}
      intro={
        items.length ? (
          <>
            {plural(items.length, "thing needs", "things need")} you.{" "}
            {slow ? `${plural(slow, "reply is", "replies are")} overdue.` : "No replies are overdue."}
          </>
        ) : undefined
      }
      actions={
        <Button variant="secondary" asChild>
          <Link to="/add"><Plus aria-hidden /> Add information</Link>
        </Button>
      }
    >
      {studio.prefs?.welcomed ? null : <Welcome />}

      {first ? (
        <section className="hero-band flex flex-wrap items-center gap-x-8 gap-y-4 rounded-sheet p-5 md:p-6">
          <div className="flex min-w-0 flex-1 basis-72 flex-col gap-1">
            <h2 className="text-callout font-medium text-hero-accent-text">Do this next</h2>
            <p className="text-title-2">{first.title}</p>
            <p className="text-body text-hero-label-secondary">{first.workName}</p>
            <p className="text-body text-hero-label-secondary">{first.why}</p>
          </div>
          <Link
            to={first.to}
            className="inline-flex min-h-11 items-center gap-2 rounded-control bg-white px-5 text-headline text-hero hover:bg-tint-accent"
          >
            {first.action} <ArrowRight className="size-4" aria-hidden />
          </Link>
        </section>
      ) : (
        <Card>
          <EmptyState icon={CircleCheck} title="You're all caught up" description="The agents will bring you the next decision." />
        </Card>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Section title="Then these" flush action={<Link to="/inbox" className={more}>See all {items.length}</Link>}>
          {others.length ? (
            <ul>{others.slice(0, 4).map((i) => <InboxRow key={i.id} item={i} />)}</ul>
          ) : (
            <EmptyState icon={CircleCheck} title="Nothing else today" />
          )}
        </Section>
        <Section title="People to follow up" flush action={<Link to="/inbox?tab=follow-ups" className={more}>See all {people.length}</Link>}>
          {people.length ? <FollowUpSummary people={people.slice(0, 4)} /> : <EmptyState title="Nothing needed from anyone" />}
        </Section>
      </div>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-title-3 text-label">New products in progress</h2>
          <Link to="/builds" className={more}>See all {builds.length}</Link>
        </div>
        {builds.length ? <BuildRows builds={builds.slice(0, 5)} /> : <Card><EmptyState title="No products being built" /></Card>}
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Section title="What your AI team did" flush action={<Link to="/agents" className={more}>Meet the team</Link>}>
          <ul>{latest.map((e) => <EventRow key={e.id} event={e} />)}</ul>
        </Section>
      <section className="flex flex-col gap-3">
        <h2 className="text-title-3 text-label">Good to know</h2>
        <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-1">
          <Glance
            icon={broken.size ? TriangleAlert : CircleCheck}
            tone={broken.size ? "bad" : "ok"}
            title={broken.size ? `${broken.size} of ${plural(products.length, "live product")} failing a test` : `All ${products.length} live products pass`}
            text={broken.size ? products.filter((p) => broken.has(p.id)).map((p) => p.short).join(" and ") : "Tested after every platform release"}
            to="/watch"
          />
          <Glance
            icon={Mic}
            tone="plain"
            title={nextInterview ? `Next interview: ${shortDate(nextInterview.at)}` : "No interviews planned"}
            text={nextInterview ? `${partyName(nextInterview.with)}, ${nextInterview.title}` : "Plan one to get suggested questions"}
            to={nextInterview ? `/sources/${nextInterview.id}` : "/sources?new=1"}
          />
          <Glance
            icon={Rocket}
            tone="plain"
            title={nextLive ? `Next due live: ${shortDate(expectedLive(nextLive, studio.builds[nextLive.id]))}` : "Nothing due to go live"}
            text={nextLive?.name ?? "Create a product to start"}
            to={nextLive ? buildPath(nextLive.id, "live") : "/create"}
          />
        </div>
      </section>
      </div>
    </Page>
  );
}

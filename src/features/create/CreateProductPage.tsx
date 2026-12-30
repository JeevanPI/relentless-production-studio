import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, FileText, Sparkles } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FilePick } from "@/components/FilePick";
import { Modal } from "@/components/Modal";
import { Chip, Facts, Page, Working } from "@/components/Parts";
import { Select } from "@/components/Select";
import { Stepper } from "@/components/Stepper";
import { TextArea } from "@/components/TextArea";
import { TextField } from "@/components/TextField";
import { VariantEditor } from "@/components/VariantEditor";
import { useToast } from "@/components/toastContext";
import { CLASSES, briefDocument, documentsFor, makeVariant } from "@/data/buildTemplate";
import { partyLabel } from "@/data/people";
import { ROUTES } from "@/data/products";
import type { CreateDraft, InsuranceClass, TradingRoute } from "@/data/types";
import { cn } from "@/lib/cn";
import { addDays, longDate } from "@/lib/dates";
import { useWorking } from "@/lib/useWorking";
import { DRAFT, claimDraftFiles, keepFile } from "@/features/documents/files";
import { createProduct, saveDraft, useStudio } from "@/store/studio";
import { addedClasses, buildPath, classOf, matchClass } from "@/domain/studio";

const STEPS: { label: string; ask: string; hint: string; optional?: boolean }[] = [
  { label: "Basics", ask: "What are you making?", hint: "The name, the kind of insurance, the insurer and the trading route." },
  { label: "Variants", ask: "Which variants does it need?", hint: "A variant is a version of the product for one kind of customer. Add another only if some customers need different questions or a different trading route. You can change this later." },
  { label: "Brief", ask: "What do you know about it so far?", hint: "A few sentences is enough. The agents plan from this." },
  { label: "Documents", ask: "Which documents do you have?", hint: "Add what you have and skip the rest. Emails, recordings and notes can go in as soon as it's created.", optional: true },
  { label: "Review", ask: "Ready to create it?", hint: "Check the details. Everything can still be changed afterwards." },
];

/** Marks a class the TPM added before, so it can't be mistaken for one in the list. */
const OWN = "own:";

const empty = (): CreateDraft => ({
  step: 0,
  name: "",
  line: "",
  carrier: "",
  trading: "referrals",
  variants: [makeVariant("Standard", "referrals")],
  brief: "",
  files: {},
});

const PLAN = [
  { step: "Collect", days: "Days 1 to 4", text: "You add documents, emails and interviews; agents read them" },
  { step: "Read and check", days: "Days 3 to 6", text: "Agents find gaps and clashes; you decide" },
  { step: "Draft and build", days: "Days 5 to 9", text: "Agents draft each part; you approve it" },
  { step: "Test", days: "Days 9 to 10", text: "Agents check every price, rule, form and document" },
  { step: "Approve", days: "Days 11 to 13", text: "You approve, then record the underwriter's and insurer's approval" },
  { step: "Go live and watch", days: "Day 14", text: "Released on the date you set" },
];

export function CreateProductPage() {
  const studio = useStudio();
  const navigate = useNavigate();
  const showToast = useToast();
  const [params] = useSearchParams();
  const { working, run } = useWorking(1400);
  const [draft, setDraft] = useState<CreateDraft>(() => studio.draft ?? empty());
  const [tried, setTried] = useState(false);
  const [clearing, setClearing] = useState(false);

  // Started from an email, interview or note: its summary becomes the first draft of the brief.
  const fromId = params.get("source");
  useEffect(() => {
    const source = studio.sources.find((i) => i.id === fromId);
    if (source && draft.sourceId !== source.id) {
      setDraft((d) => ({ ...d, sourceId: source.id, brief: d.brief || source.summary.join(" ") }));
    }
    // Only when arriving from a source.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromId]);

  const added = addedClasses(studio);
  const naming = draft.line === "Other" && draft.newClass !== false;

  const change = (patch: Partial<CreateDraft>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    saveDraft(next);
  };

  const errors = {
    name: draft.name.trim() ? undefined : "Give the product a name",
    line: draft.line ? undefined : "Choose a class of insurance",
    customClass: draft.line !== "Other" || (draft.customClass?.trim() && draft.customClass.trim().toLowerCase() !== "other") ? undefined : "Give the class a name",
    carrier: draft.carrier.trim() ? undefined : "Enter the insurer",
    variants: draft.variants.every((v) => v.name.trim()) ? undefined : "Give every variant a name",
    brief: draft.brief.trim() ? undefined : "Write at least a sentence, so the agents can plan",
  };
  const blocked =
    draft.step === 0
      ? errors.name || errors.line || errors.customClass || errors.carrier
      : draft.step === 1
        ? errors.variants
        : draft.step === 2
          ? errors.brief
          : undefined;

  const go = (step: number) => {
    if (step > draft.step && blocked) {
      setTried(true);
      return;
    }
    setTried(false);
    // Typing "cyber" means the Cyber that's already in the list.
    const typed = step > draft.step && draft.line === "Other" ? matchClass(draft.customClass ?? "", added) : undefined;
    change({ step, ...typed, ...(typed && { newClass: typed.line === "Other" && !added.includes(typed.customClass!) }) });
    window.scrollTo(0, 0);
  };

  const docs = documentsFor(draft.carrier, draft.trading);
  const filesAdded = Object.keys(draft.files).length;
  const briefScore = briefDocument(draft.brief).completeness;
  const source = studio.sources.find((i) => i.id === draft.sourceId);

  const create = () =>
    run("create", () => {
      const id = createProduct(
        {
          name: draft.name,
          line: draft.line as InsuranceClass,
          customClass: draft.customClass,
          carrier: draft.carrier,
          trading: draft.trading,
          variants: draft.variants,
          brief: draft.brief,
        },
        draft.files,
        draft.sourceId,
      );
      claimDraftFiles(id, draft.files);
      showToast("Product created. Here's its workspace.");
      navigate(buildPath(id), { replace: true });
    });

  return (
    <Page
      narrow
      title="Create product"
      intro="Tell the agents what you know so far. It doesn't have to be complete: they'll find what's missing."
    >
      <Stepper
        label="Progress"
        viewing={STEPS[draft.step].label}
        steps={STEPS.map((s, i) => ({
          key: s.label,
          label: s.label,
          status: i < draft.step ? "done" : i === draft.step ? "you" : "later",
          note: i < draft.step ? "Done" : i === draft.step ? "Now" : s.optional ? "Optional" : "To come",
          onClick: i < draft.step ? () => go(i) : undefined,
        }))}
      />

      <Card className="flex flex-col gap-5 md:p-6">
        <div className="flex flex-col gap-1">
          <p className="text-footnote font-medium text-label-secondary">Step {draft.step + 1} of {STEPS.length}</p>
          <h2 className="text-title-2 text-label">{STEPS[draft.step].ask}</h2>
          <p className="text-body text-label-secondary">{STEPS[draft.step].hint}</p>
        </div>
        {draft.step === 0 ? (
          <>
            <TextField
              label="Product name"
              required
              autoFocus
              value={draft.name}
              placeholder="For example: Cyber · Charities"
              error={tried ? errors.name : undefined}
              onChange={(e) => change({ name: e.target.value })}
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <Select
                label="Class of insurance"
                required
                value={draft.line === "Other" && !naming ? OWN + draft.customClass : draft.line}
                placeholder="Choose a class"
                error={tried ? errors.line : undefined}
                onChange={(e) => {
                  const v = e.target.value;
                  change(
                    v.startsWith(OWN)
                      ? { line: "Other", customClass: v.slice(OWN.length), newClass: false }
                      : { line: v as InsuranceClass, customClass: undefined, newClass: v === "Other" },
                  );
                }}
                options={[
                  ...CLASSES.filter((c) => c !== "Other").map((c) => ({ value: c as string, label: c as string })),
                  ...added.map((c) => ({ value: OWN + c, label: c })),
                  { value: "Other", label: "Add another class…" },
                ]}
              />
              <TextField
                label="Insurer"
                required
                list="insurers"
                value={draft.carrier}
                placeholder="For example: AXA"
                helperText="The company that covers the claims and sets what we can offer."
                error={tried ? errors.carrier : undefined}
                onChange={(e) => change({ carrier: e.target.value })}
              />
              <datalist id="insurers">
                <option value="AXA" />
                <option value="Zurich" />
              </datalist>
              {naming ? (
                <TextField
                  containerClassName="sm:col-span-2"
                  label="Name of the class"
                  required
                  maxLength={60}
                  value={draft.customClass ?? ""}
                  placeholder="For example: Marine Cargo"
                  helperText="It starts with general questions and referral rules, and a price based on annual turnover. Your documents and the underwriter then make it specific. It will be in the list next time."
                  error={tried ? errors.customClass : undefined}
                  onChange={(e) => change({ customClass: e.target.value })}
                />
              ) : null}
            </div>
            <fieldset className="flex flex-col gap-2">
              <legend className="text-subheadline font-medium text-label">Trading route</legend>
              <p className="mb-1 text-callout text-label-secondary">
                This tells the agents what to build: which questions, rules and documents the product needs.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {(Object.entries(ROUTES) as [TradingRoute, (typeof ROUTES)[TradingRoute]][]).map(([value, r]) => (
                  <label
                    key={value}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-control border p-3 focus-within:shadow-focus",
                      draft.trading === value ? "border-accent bg-tint-accent" : "border-separator hover:bg-fill",
                    )}
                  >
                    <input
                      type="radio"
                      name="trading"
                      className="mt-0.5 size-4 accent-[var(--accent)] focus-visible:shadow-none"
                      checked={draft.trading === value}
                      onChange={() =>
                        change({
                          trading: value,
                          // Untouched default variant follows the main route.
                          variants:
                            draft.variants.length === 1 && draft.variants[0].name === "Standard"
                              ? [makeVariant("Standard", value)]
                              : draft.variants,
                        })
                      }
                    />
                    <span className="flex flex-col gap-0.5">
                      <span className="text-headline text-label">{r.label}</span>
                      <span className="text-callout text-label-secondary">{r.explain}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </>
        ) : null}

        {draft.step === 1 ? (
          <>
            <VariantEditor variants={draft.variants} defaultRoute={draft.trading} onChange={(variants) => change({ variants })} />
            {tried && errors.variants ? <p role="alert" className="text-footnote text-red-text">{errors.variants}</p> : null}
          </>
        ) : null}

        {draft.step === 2 ? (
          <>
            {source ? (
              <p className="flex items-center gap-2 rounded-control bg-tint-indigo px-3 py-2 text-callout text-indigo-text">
                <Sparkles className="size-4 shrink-0" aria-hidden /> Drafted from "{source.title}". Change anything you like.
              </p>
            ) : null}
            <TextArea
              label="Brief"
              required
              autoFocus
              rows={7}
              value={draft.brief}
              error={tried ? errors.brief : undefined}
              placeholder="The customers, the limits, what's agreed with the insurer, and when it should launch"
              onChange={(e) => change({ brief: e.target.value })}
            />
            <div className="flex flex-wrap items-center gap-2 text-callout text-label-secondary">
              <span>A good brief covers:</span>
              <Chip>Customers</Chip>
              <Chip>Limits</Chip>
              <Chip>What's agreed</Chip>
              <Chip>Launch date</Chip>
              {draft.brief.trim() ? <span className="ml-auto font-medium text-label">{briefScore}% complete</span> : null}
            </div>
          </>
        ) : null}

        {draft.step === 3 ? (
          <>
            <ul className="flex flex-col divide-y divide-separator border-y border-separator">
              {docs.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                  <FileText className="size-5 shrink-0 text-label-tertiary" strokeWidth={1.5} aria-hidden />
                  <span className="flex min-w-0 flex-1 basis-56 flex-col">
                    <span className="flex flex-wrap items-center gap-2 text-body font-medium text-label">
                      {d.name}
                      {d.need === "depends" ? <Chip>Only if needed</Chip> : null}
                    </span>
                    <span className="text-callout text-label-secondary">
                      {draft.files[d.id] ?? `Usually from ${partyLabel(d.from)}`}
                    </span>
                  </span>
                  {d.id === "interview" ? (
                    <span className="text-callout text-label-secondary">
                      {source?.type === "interview" ? "Linked" : "Plan or add it once created"}
                    </span>
                  ) : draft.files[d.id] ? (
                    <span className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-callout font-medium text-green-text">
                        <Check className="size-4" aria-hidden /> Added
                      </span>
                      <Button
                        size="sm"
                        variant="plain"
                        onClick={() => {
                          const files = { ...draft.files };
                          delete files[d.id];
                          change({ files });
                        }}
                      >
                        Remove
                      </Button>
                    </span>
                  ) : (
                    <FilePick label={`Add ${d.name}`} onPick={(f) => { keepFile(DRAFT, d.id, f); change({ files: { ...draft.files, [d.id]: f.name } }); }}>
                      Add file
                    </FilePick>
                  )}
                </li>
              ))}
            </ul>
          </>
        ) : null}

        {draft.step === 4 ? (
          <>
            <Facts
              items={[
                ["Product", draft.name],
                ["Class", classOf(draft)],
                ["Insurer", draft.carrier],
                ["Trading route", ROUTES[draft.trading].label],
                ["Variants", draft.variants.map((v) => v.name).join(", ")],
                ["Documents", `${filesAdded} of ${docs.length} added`],
              ]}
            />
            <div className="flex flex-col gap-1">
              <h3 className="text-headline">Brief</h3>
              <p className="whitespace-pre-line text-body text-label-secondary">{draft.brief}</p>
            </div>
            <div className="flex flex-col gap-3 rounded-control bg-bg-elevated-2 p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-headline">The Planner agent's plan</h3>
                <span className="text-callout text-label-secondary">
                  Target: live by {longDate(addDays(new Date().toISOString(), 14))}
                </span>
              </div>
              <ol className="flex flex-col gap-2">
                {PLAN.map((p) => (
                  <li key={p.step} className="grid gap-x-4 text-callout sm:grid-cols-[110px_150px_1fr]">
                    <span className="text-label-secondary">{p.days}</span>
                    <span className="font-medium text-label">{p.step}</span>
                    <span className="text-label-secondary">{p.text}</span>
                  </li>
                ))}
              </ol>
            </div>
          </>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-separator pt-5">
          {draft.step > 0 ? (
            <Button variant="secondary" leadingIcon={<ArrowLeft aria-hidden />} onClick={() => go(draft.step - 1)}>
              Back
            </Button>
          ) : (
            <Button variant="ghost" disabled={!draft.name && !draft.line && !draft.carrier && !draft.brief} onClick={() => setClearing(true)}>
              Start over
            </Button>
          )}
          {working ? (
            <Working>The Planner agent is setting up the workspace</Working>
          ) : draft.step < 4 ? (
            <Button onClick={() => go(draft.step + 1)}>
              {draft.step === 3 && !added ? "Skip for now" : `Next: ${STEPS[draft.step + 1].label}`} <ArrowRight aria-hidden />
            </Button>
          ) : (
            <Button onClick={create}>Create product</Button>
          )}
        </div>
      </Card>
      <p className="text-callout text-label-secondary">
        Saved as you go. If you leave, it waits for you in your to-do list.
      </p>
      <Modal
        open={clearing}
        onClose={() => setClearing(false)}
        title="Start over?"
        description="Everything you've entered for this product will be cleared."
        footer={
          <>
            <Button variant="secondary" onClick={() => setClearing(false)}>Keep it</Button>
            <Button
              variant="destructive"
              onClick={() => {
                setDraft(empty());
                saveDraft(null);
                setTried(false);
                setClearing(false);
              }}
            >
              Start over
            </Button>
          </>
        }
      >
        <p className="text-callout text-label-secondary">Products you've already created aren't affected.</p>
      </Modal>
    </Page>
  );
}

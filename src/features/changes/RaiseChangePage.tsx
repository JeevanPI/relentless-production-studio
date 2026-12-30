import { useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Checkbox } from "@/components/Choice";
import { Page, Working } from "@/components/Parts";
import { Select } from "@/components/Select";
import { TextArea } from "@/components/TextArea";
import { TextField } from "@/components/TextField";
import { useToast } from "@/components/toastContext";
import { CHANGE_KINDS } from "@/data/changeTemplate";
import { TPM_NAME, partyName } from "@/data/people";
import { SUGGESTIONS } from "@/data/products";
import type { ChangeKind, ChangeSource } from "@/data/types";
import { changePath, liveProducts } from "@/domain/studio";
import { cn } from "@/lib/cn";
import { useWorking } from "@/lib/useWorking";
import { linkSourceToChange, raiseChange, useStudio } from "@/store/studio";

const SOURCES: ChangeSource[] = ["Authority change", "Platform release", "Pricing review", "Compliance request", "Usage suggestion"];

export function RaiseChangePage() {
  const studio = useStudio();
  const navigate = useNavigate();
  const showToast = useToast();
  const [params] = useSearchParams();
  const { working, run } = useWorking(1600);
  const products = liveProducts(studio);
  const suggestion = SUGGESTIONS.find((s) => s.id === params.get("suggestion"));
  const source = studio.sources.find((s) => s.id === params.get("source"));
  const [form, setForm] = useState({
    title: suggestion?.title ?? source?.title.replace(/^(re|fwd?):\s*/i, "") ?? "",
    summary: suggestion ? `${suggestion.suggestion} ${suggestion.evidence}` : (source?.summary.join(" ") ?? ""),
    source: (suggestion ? "Usage suggestion" : "") as ChangeSource | "",
    kind: (suggestion?.kind ?? "") as ChangeKind | "",
    raisedBy: suggestion ? "Watch agent" : source ? partyName(source.with) : TPM_NAME,
  });
  const preset = suggestion?.productId ?? params.get("product");
  const [ids, setIds] = useState<string[]>(preset ? [preset] : []);
  const [tried, setTried] = useState(false);
  const set = (patch: Partial<typeof form>) => setForm({ ...form, ...patch });
  const missing = (value: string, text: string) => (tried && !value.trim() ? text : undefined);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!form.title.trim() || !form.source || !form.kind || !ids.length) return;
    run("raise", () => {
      const id = raiseChange({ ...form, source: form.source as ChangeSource, kind: form.kind as ChangeKind, productIds: ids }, suggestion?.id);
      if (source) linkSourceToChange(source.id, id);
      showToast("Impact checked. Here's what it affects.");
      navigate(changePath(id, "assess"), { replace: true });
    });
  };

  return (
    <Page narrow back={{ to: "/changes", label: "Changes" }} title="Raise a change" intro="Say what's changing and why. The Analyst agent checks the impact across everything it touches.">
      <form noValidate onSubmit={submit}>
        <Card className="flex flex-col gap-5 md:p-6">
          <TextField label="What's changing?" required autoFocus value={form.title} placeholder="For example: raise the referral threshold for offices" error={missing(form.title, "Say what's changing")} onChange={(e) => set({ title: e.target.value })} />
          <div className="grid gap-5 sm:grid-cols-2">
            <Select label="Where it came from" required value={form.source} placeholder="Choose a source" error={missing(form.source, "Choose where it came from")} onChange={(e) => set({ source: e.target.value as ChangeSource })} options={SOURCES.map((s) => ({ value: s, label: s }))} />
            <TextField label="Who asked for it" value={form.raisedBy} onChange={(e) => set({ raisedBy: e.target.value })} />
          </div>
          <fieldset>
            <legend className="mb-2 text-subheadline font-medium text-label">What kind of change is it?</legend>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {CHANGE_KINDS.map((k) => (
                <label key={k.value} className={cn("flex cursor-pointer items-start gap-3 rounded-control border p-3 focus-within:shadow-focus", form.kind === k.value ? "border-accent bg-tint-accent" : "border-separator hover:bg-fill")}>
                  <input type="radio" name="kind" className="mt-0.5 size-4 accent-[var(--accent)] focus-visible:shadow-none" checked={form.kind === k.value} onChange={() => set({ kind: k.value })} />
                  <span className="flex flex-col">
                    <span className="text-headline text-label">{k.label}</span>
                    <span className="text-footnote text-label-secondary">{k.explain}</span>
                  </span>
                </label>
              ))}
            </div>
            {tried && !form.kind ? <p role="alert" className="mt-1.5 text-footnote text-red-text">Choose the kind of change</p> : null}
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-subheadline font-medium text-label">Which products?</legend>
            <Checkbox className="mb-3" label="Every live product" checked={ids.length === products.length} onCheckedChange={(on) => setIds(on ? products.map((p) => p.id) : [])} />
            <div className="grid gap-2.5 sm:grid-cols-2">
              {products.map((p) => (
                <Checkbox key={p.id} label={p.name} checked={ids.includes(p.id)} onCheckedChange={(on) => setIds(on ? [...ids, p.id] : ids.filter((x) => x !== p.id))} />
              ))}
            </div>
            {tried && !ids.length ? <p role="alert" className="mt-1.5 text-footnote text-red-text">Choose at least one product</p> : null}
          </fieldset>
          <TextArea label="Anything the agents should know (optional)" rows={3} value={form.summary} onChange={(e) => set({ summary: e.target.value })} />
          <div className="border-t border-separator pt-5">
            {working ? <Working>The Analyst agent is checking the impact</Working> : <Button type="submit">Check the impact</Button>}
          </div>
        </Card>
      </form>
    </Page>
  );
}

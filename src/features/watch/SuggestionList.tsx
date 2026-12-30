import { useState } from "react";
import { Lightbulb } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { Modal } from "@/components/Modal";
import { StatusPill } from "@/components/StatusPill";
import { TextField } from "@/components/TextField";
import type { Suggestion } from "@/data/types";
import { liveProducts } from "@/domain/studio";
import { dismissSuggestion, useStudio } from "@/store/studio";

/** What the Watch agent noticed from how products are used, with the figures behind it. */
export function SuggestionList({ items }: { items: Suggestion[] }) {
  const studio = useStudio();
  const navigate = useNavigate();
  const [dismissing, setDismissing] = useState<Suggestion | null>(null);
  const [note, setNote] = useState("");
  const products = liveProducts(studio);
  if (!items.length)
    return <EmptyState icon={Lightbulb} title="No suggestions yet" description="The Watch agent adds them when it spots a pattern." />;
  return (
    <div className="flex flex-col gap-4">
      {items.map((s) => {
        const done = studio.suggestions[s.id];
        return (
          <Card key={s.id} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-headline text-label">{s.title}</h3>
                <p className="text-callout text-label-secondary">{products.find((p) => p.id === s.productId)?.name}</p>
              </div>
              {done ? (
                <StatusPill status={done.outcome} tone={done.outcome === "raised" ? "success" : "neutral"} label={done.outcome === "raised" ? `Raised as ${done.note}` : "Dismissed"} />
              ) : null}
            </div>
            <p className="text-body text-label">{s.evidence}</p>
            <p className="text-body text-label"><span className="font-semibold">Suggested: </span>{s.suggestion}</p>
            {done ? (
              done.outcome === "dismissed" ? <p className="text-callout text-label-secondary">Why: {done.note}</p> : null
            ) : (
              <div className="flex gap-2">
                <Button size="sm" onClick={() => navigate(`/changes/new?suggestion=${s.id}`)}>Raise as a change</Button>
                <Button size="sm" variant="ghost" onClick={() => { setNote(""); setDismissing(s); }}>Dismiss</Button>
              </div>
            )}
          </Card>
        );
      })}
      <Modal
        open={dismissing !== null}
        onClose={() => setDismissing(null)}
        title="Dismiss this suggestion?"
        description={dismissing?.title}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDismissing(null)}>Cancel</Button>
            <Button disabled={!note.trim()} onClick={() => { dismissSuggestion(dismissing!.id, note.trim()); setDismissing(null); }}>Dismiss</Button>
          </>
        }
      >
        <TextField label="Why not?" value={note} onChange={(e) => setNote(e.target.value)} helperText="Kept in the audit trail." />
      </Modal>
    </div>
  );
}

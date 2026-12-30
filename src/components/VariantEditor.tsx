import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button, IconButton } from "@/components/Button";
import { Select } from "@/components/Select";
import { TextField } from "@/components/TextField";
import { makeVariant } from "@/data/buildTemplate";
import { ROUTES } from "@/data/products";
import type { TradingRoute, Variant } from "@/data/types";

/** Add, change and remove a product's variants. */
export function VariantEditor({
  variants,
  onChange,
  defaultRoute = "referrals",
}: {
  variants: Variant[];
  onChange: (variants: Variant[]) => void;
  defaultRoute?: TradingRoute;
}) {
  const [focusId, setFocusId] = useState<string | null>(null);
  const edit = (id: string, patch: Partial<Variant>) =>
    onChange(variants.map((v) => (v.id === id ? { ...v, ...patch } : v)));
  return (
    <div className="flex flex-col gap-3">
      {variants.map((v, i) => (
        <div key={v.id} className="flex flex-col gap-3 rounded-control border border-separator p-4">
          <div className="grid items-start gap-3 sm:grid-cols-[1fr_220px_auto]">
            <TextField
              id={`variant-name-${v.id}`}
              label={`Variant ${i + 1} name`}
              value={v.name}
              autoFocus={focusId === v.id}
              placeholder="For example: Small charities"
              onChange={(e) => edit(v.id, { name: e.target.value })}
            />
            <Select
              id={`variant-route-${v.id}`}
              label="Trading route"
              value={v.route}
              onChange={(e) => {
                const route = e.target.value as TradingRoute;
                edit(v.id, { route, questions: makeVariant(v.name, route).questions });
              }}
              options={Object.entries(ROUTES).map(([value, r]) => ({ value, label: r.label }))}
            />
            <IconButton
              label={`Remove ${v.name || `variant ${i + 1}`}`}
              icon={<Trash2 aria-hidden />}
              disabled={variants.length === 1}
              className="sm:mt-6"
              onClick={() => onChange(variants.filter((x) => x.id !== v.id))}
            />
          </div>
          <TextField
            id={`variant-audience-${v.id}`}
            label="Customers this variant covers (optional)"
            value={v.audience}
            placeholder="For example: charities with income under £250k"
            onChange={(e) => edit(v.id, { audience: e.target.value })}
          />
        </div>
      ))}
      <Button
        variant="secondary"
        className="self-start"
        leadingIcon={<Plus aria-hidden />}
        onClick={() => {
          const next = makeVariant("", defaultRoute);
          setFocusId(next.id);
          onChange([...variants, next]);
        }}
      >
        Add a variant
      </Button>
    </div>
  );
}

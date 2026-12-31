import { useState } from "react";
import { PackageSearch, Search } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/Button";
import { SegmentedControl } from "@/components/Choice";
import { DataTable } from "@/components/Content";
import { EmptyState } from "@/components/EmptyState";
import { Page } from "@/components/Parts";
import { Select } from "@/components/Select";
import { StatusPill } from "@/components/StatusPill";
import { TextField } from "@/components/TextField";
import { ROUTES } from "@/data/products";
import type { LiveProduct } from "@/data/types";
import { classOf, liveProducts, openChangesFor, productPath } from "@/domain/studio";
import { longDate } from "@/lib/dates";
import { plural } from "@/lib/format";
import { useStudio } from "@/store/studio";
import { failingOn } from "@/features/products/health";

export function ProductsPage() {
  const studio = useStudio();
  const [view, setView] = useState<"grid" | "table">("grid");
  const [query, setQuery] = useState("");
  const [line, setLine] = useState("");
  const [carrier, setCarrier] = useState("");
  // Anything failing comes first.
  const all = [...liveProducts(studio)].sort((a, b) => failingOn(studio, b.id).length - failingOn(studio, a.id).length);
  const rows = all.filter(
    (p) =>
      (!line || classOf(p) === line) &&
      (!carrier || p.carrier === carrier) &&
      `${p.name} ${p.carrier} ${ROUTES[p.trading].label}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const health = (p: LiveProduct) =>
    failingOn(studio, p.id).length ? (
      <StatusPill status="failing" tone="danger" label="Test failing" />
    ) : (
      <StatusPill status="ok" tone="success" label="Healthy" />
    );
  const unique = (values: string[]) => [...new Set(values)].map((v) => ({ value: v, label: v }));

  return (
    <Page
      title="Existing products"
      intro={`${plural(all.length, "product")} live, so brokers can already use them. To alter one, raise a change.`}
      actions={
        <Button variant="secondary" asChild>
          <Link to="/changes/new">Raise a change</Link>
        </Button>
      }
    >
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-52 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 z-10 size-4 -translate-y-1/2 text-label-tertiary" aria-hidden />
          <TextField label="Search products" hideLabel placeholder="Search products" className="pl-9" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <Select label="Class" hideLabel value={line} onChange={(e) => setLine(e.target.value)} options={[{ value: "", label: "All classes" }, ...unique(all.map(classOf))]} />
        <Select label="Insurer" hideLabel value={carrier} onChange={(e) => setCarrier(e.target.value)} options={[{ value: "", label: "All insurers" }, ...unique(all.map((p) => p.carrier))]} />
        <SegmentedControl
          label="View"
          className="ml-auto"
          value={view}
          onValueChange={setView}
          options={[{ value: "grid", label: "Cards" }, { value: "table", label: "Table" }]}
        />
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={PackageSearch}
          title="No products match"
          action={<Button variant="secondary" onClick={() => { setQuery(""); setLine(""); setCarrier(""); }}>Clear filters</Button>}
        />
      ) : view === "grid" ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((p) => {
            const open = openChangesFor(studio, p.id);
            return (
              <Link
                key={p.id}
                to={productPath(p.id)}
                className="flex flex-col gap-4 rounded-card border border-card-edge bg-bg-elevated p-5 shadow-card transition-shadow hover:shadow-card-lift"
              >
                <span className="flex items-start justify-between gap-3">
                  <span className="flex min-w-0 flex-col">
                    <span className="text-footnote text-label-secondary">{classOf(p)} · {p.carrier}</span>
                    <span className="text-title-3 text-label">{p.short}</span>
                  </span>
                  {health(p)}
                </span>
                <span className="text-callout text-label-secondary">{ROUTES[p.trading].label}. Live since {longDate(p.liveSince)}.</span>
                <span className="mt-auto flex flex-wrap justify-between gap-2 border-t border-separator pt-3 text-callout">
                  <span className="text-label-secondary">Version {p.version}</span>
                  <span className={open.length ? "font-medium text-accent-text" : "text-label-secondary"}>
                    {open.length ? `${open.map((c) => c.ref).join(", ")} in progress` : "No changes in progress"}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      ) : (
        <DataTable
          caption="Existing products"
          rows={rows}
          rowKey={(p) => p.id}
          columns={[
            { key: "name", header: "Product", cell: (p) => <Link to={productPath(p.id)} className="font-semibold text-accent-text hover:underline">{p.name}</Link> },
            { key: "carrier", header: "Insurer", hideBelow: "md", cell: (p) => p.carrier },
            { key: "route", header: "Trading route", hideBelow: "lg", cell: (p) => ROUTES[p.trading].label },
            { key: "version", header: "Version", hideBelow: "md", align: "end", numeric: true, cell: (p) => p.version },
            { key: "changes", header: "Changes in progress", hideBelow: "md", cell: (p) => openChangesFor(studio, p.id).map((c) => c.ref).join(", ") || "None" },
            { key: "health", header: "Tests", cell: health },
          ]}
        />
      )}
    </Page>
  );
}

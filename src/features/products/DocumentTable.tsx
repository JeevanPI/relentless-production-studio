import { useState } from "react";
import { Download, Eye } from "lucide-react";
import { Button } from "@/components/Button";
import { Modal } from "@/components/Modal";
import { SimpleTable } from "@/components/Parts";
import type { DocumentSubject } from "@/domain/built";
import { documentHtml, downloadDocument } from "@/features/products/documents";

/** A product's documents, each one a click away from being seen as the broker would see it. */
export function DocumentTable({ columns, rows, subject }: { columns: string[]; rows: string[][]; subject: DocumentSubject }) {
  const [name, setName] = useState<string | null>(null);
  return (
    <>
      <SimpleTable
        label="Documents"
        head={[...columns, <span key="p" className="sr-only">Preview</span>]}
        rows={rows.map((r) => [
          <span key="n" className="font-medium">{r[0]}</span>,
          ...r.slice(1),
          <Button key="b" size="sm" variant="secondary" leadingIcon={<Eye aria-hidden />} aria-label={`Preview ${r[0]}`} onClick={() => setName(r[0])}>
            Preview
          </Button>,
        ])}
      />
      <Modal
        open={name !== null}
        onClose={() => setName(null)}
        size="lg"
        title={name ?? ""}
        description="Filled in with a made-up customer, to show how it looks."
        footer={
          <Button variant="secondary" leadingIcon={<Download aria-hidden />} onClick={() => name && downloadDocument(name, subject)}>
            Download example
          </Button>
        }
      >
        {name ? <iframe title={`${name} preview`} sandbox="" srcDoc={documentHtml(name, subject)} className="h-[60vh] w-full rounded-control border border-separator bg-white" /> : null}
      </Modal>
    </>
  );
}

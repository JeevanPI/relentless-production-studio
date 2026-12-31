/** Added documents stay in this tab's memory so they can be opened again. They're never uploaded or saved. */
const files = new Map<string, File>();
const key = (buildId: string, docId: string, name: string) => `${buildId}/${docId}/${name}`;

/** Documents added while a product is still being created, before it has an id. */
export const DRAFT = "draft";

export const keepFile = (buildId: string, docId: string, file: File) => void files.set(key(buildId, docId, file.name), file);

export const fileFor = (buildId: string, docId: string, name?: string) => (name ? files.get(key(buildId, docId, name)) : undefined);

/** Hands the files added during creation to the product, once it exists. `chosen` is document id to file name. */
export function claimDraftFiles(buildId: string, chosen: Record<string, string>) {
  for (const [docId, name] of Object.entries(chosen)) {
    const file = fileFor(DRAFT, docId, name);
    if (file) keepFile(buildId, docId, file);
  }
  for (const k of [...files.keys()]) if (k.startsWith(`${DRAFT}/`)) files.delete(k);
}

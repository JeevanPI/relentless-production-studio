import { Link } from "react-router-dom";
import type { Source } from "@/data/types";

/** Which of the TPM's sources something on a product came from. Shows nothing if none did. */
export function CameFrom({ sources }: { sources: Source[] }) {
  if (!sources.length) return null;
  return (
    <span className="text-callout text-label-secondary">
      Came from:{" "}
      {sources.map((s, i) => (
        <span key={s.id}>
          {i ? ", " : ""}
          <Link to={`/sources/${s.id}`} className="font-medium text-accent-text hover:underline">{s.title}</Link>
        </span>
      ))}
    </span>
  );
}

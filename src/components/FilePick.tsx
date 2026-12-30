import { useRef, type ReactNode } from "react";
import { Button, type ButtonVariant } from "@/components/Button";

/** A button that opens the file picker. Only the file's name is kept: nothing leaves the browser. */
export function FilePick({
  onPick,
  children,
  accept = ".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt",
  variant = "secondary",
  size = "sm",
  label,
}: {
  onPick: (file: File) => void;
  children: ReactNode;
  accept?: string;
  variant?: ButtonVariant;
  size?: "sm" | "md";
  label: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button variant={variant} size={size} onClick={() => input.current?.click()} aria-label={label}>
        {children}
      </Button>
      <input
        ref={input}
        type="file"
        accept={accept}
        className="hidden"
        aria-hidden
        tabIndex={-1}
        data-testid={label}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onPick(file);
        }}
      />
    </>
  );
}

import { AudioLines, Mail, Mic, NotebookPen, type LucideIcon } from "lucide-react";
import type { SourceType } from "@/data/types";

export const SOURCE_TYPES: Record<SourceType, { label: string; short: string; icon: LucideIcon }> = {
  email: { label: "Email or message", short: "Email", icon: Mail },
  interview: { label: "Interview or meeting", short: "Interview", icon: Mic },
  voice: { label: "Voice note", short: "Voice note", icon: AudioLines },
  notes: { label: "Your notes", short: "Notes", icon: NotebookPen },
};

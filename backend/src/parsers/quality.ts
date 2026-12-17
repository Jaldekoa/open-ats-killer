import type { FormatSignals } from "@open-ats-killer/shared";

export interface Parsed {
  text: string;
  signals: FormatSignals;
}

export function qualityOf(text: string): FormatSignals["extraction_quality"] {
  const t = text.trim();
  if (!t) return "empty";
  if (t.length < 200) return "poor";
  return "good";
}

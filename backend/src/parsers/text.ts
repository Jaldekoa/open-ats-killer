import { FormatSignalsSchema } from "@open-ats-killer/shared";
import { qualityOf, type Parsed } from "./quality";

export function parseText(data: Uint8Array, fileType: string): Parsed {
  // Como `decode("utf-8", errors="replace")`: los bytes inválidos pasan a U+FFFD.
  const text = new TextDecoder("utf-8").decode(data).replace(/^\uFEFF/, "").trim();
  const pipes = text.split("|").length - 1;
  return {
    text,
    signals: FormatSignalsSchema.parse({
      file_type: fileType,
      page_count: 1,
      has_tables: pipes > 8,
      has_images: false,
      has_multi_column: false,
      char_count: text.length,
      extraction_quality: qualityOf(text),
    }),
  };
}

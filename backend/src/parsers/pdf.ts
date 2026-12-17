import { FormatSignalsSchema, type FormatSignals } from "@open-ats-killer/shared";
import { log } from "../log";
import { groupLines, looksMulticolumn, readPdfLayout } from "./pdf-layout";
import { qualityOf, type Parsed } from "./quality";

function startsWithPdfMagic(data: Uint8Array): boolean {
  let i = 0;
  while (i < data.length && i < 1024 && /\s/.test(String.fromCharCode(data[i]))) i++;
  return String.fromCharCode(...data.subarray(i, i + 4)) === "%PDF";
}

function signals(partial: Partial<FormatSignals>): FormatSignals {
  return FormatSignalsSchema.parse({ file_type: "pdf", ...partial });
}

export async function parsePdf(data: Uint8Array): Promise<Parsed> {
  if (!startsWithPdfMagic(data)) {
    log.warn("Upload named PDF but magic bytes are not %PDF");
    return { text: "", signals: signals({ extraction_quality: "empty" }) };
  }

  let text = "";
  let pageCount = 0;
  let hasTables = false;
  let hasImages = false;
  let hasMultiColumn = false;
  try {
    const layout = await readPdfLayout(data);
    pageCount = layout.pages.length;
    const pagesText: string[] = [];
    for (const page of layout.pages) {
      pagesText.push(groupLines(page.runs).join("\n"));
      hasTables ||= page.hasTables;
      hasImages ||= page.hasImages;
      hasMultiColumn ||= looksMulticolumn(page);
    }
    text = pagesText
      .map((t) => t.trim())
      .filter(Boolean)
      .join("\n\n")
      .trim();
  } catch (err) {
    log.error(`pdfjs failed on ${data.length}-byte PDF`, err);
  }

  const quality = qualityOf(text);
  log.info(`PDF parsed bytes=${data.length} pages=${pageCount} chars=${text.length} quality=${quality}`);
  return {
    text,
    signals: signals({
      page_count: pageCount,
      has_tables: hasTables,
      has_images: hasImages,
      has_multi_column: hasMultiColumn,
      char_count: text.length,
      extraction_quality: quality,
    }),
  };
}

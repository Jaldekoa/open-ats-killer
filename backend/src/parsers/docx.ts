import { FormatSignalsSchema } from "@open-ats-killer/shared";
import mammoth from "mammoth";
import { qualityOf, type Parsed } from "./quality";

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (whole, code: string) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? Number.parseInt(code.slice(2), 16) : Number(code.slice(1));
      return Number.isFinite(n) ? String.fromCodePoint(n) : whole;
    }
    return ENTITIES[code.toLowerCase()] ?? whole;
  });
}

/** HTML de mammoth → una línea por párrafo, título, elemento de lista o celda. */
function htmlToLines(html: string): string[] {
  const withBreaks = html.replace(/<\/(p|h[1-6]|li|td|th|tr)>|<br\s*\/?>/gi, "\n");
  return decodeEntities(withBreaks.replace(/<[^>]+>/g, ""))
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

export async function parseDocx(data: Uint8Array): Promise<Parsed> {
  let images = 0;
  // `buffer` para Node, `arrayBuffer` para la build de navegador/Workers de mammoth.
  const bytes = new Uint8Array(data);
  const input = { buffer: bytes, arrayBuffer: bytes.buffer } as unknown as { arrayBuffer: ArrayBuffer };
  const { value: html } = await mammoth.convertToHtml(input, {
    convertImage: mammoth.images.imgElement(async () => {
      images++;
      return { src: "" };
    }),
  });

  const text = htmlToLines(html).join("\n");
  const hasTables = /<table[\s>]/i.test(html) && /<tr[\s>]/i.test(html);
  return {
    text,
    signals: FormatSignalsSchema.parse({
      file_type: "docx",
      page_count: 0,
      has_tables: hasTables,
      has_images: images > 0,
      has_multi_column: false,
      char_count: text.length,
      extraction_quality: qualityOf(text),
    }),
  };
}

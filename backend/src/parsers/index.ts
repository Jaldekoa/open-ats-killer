import { maxUploadBytes, type Settings } from "../config";
import { ApiError } from "../errors";
import { log } from "../log";
import { parseDocx } from "./docx";
import { parsePdf } from "./pdf";
import type { Parsed } from "./quality";
import { parseText } from "./text";

export type { Parsed } from "./quality";

type Kind = "pdf" | "docx" | "txt" | "md";

const ALLOWED: [string, Kind][] = [
  [".pdf", "pdf"],
  [".docx", "docx"],
  [".txt", "txt"],
  [".md", "md"],
  [".markdown", "md"],
];

const MIME_TO_KIND: Record<string, Kind> = {
  "application/pdf": "pdf",
  "application/x-pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "text/plain": "txt",
  "text/markdown": "md",
  "text/x-markdown": "md",
};

export function kindOf(filename: string, contentType?: string | null): Kind | "" {
  const name = (filename || "").toLowerCase();
  for (const [ext, kind] of ALLOWED) if (name.endsWith(ext)) return kind;
  const mime = (contentType || "").split(";")[0].trim().toLowerCase();
  return MIME_TO_KIND[mime] ?? "";
}

/** Lee un archivo subido con su límite de tamaño. */
export async function readUpload(file: File, settings: Settings): Promise<Uint8Array> {
  if (file.size > maxUploadBytes(settings)) {
    throw new ApiError(400, `El archivo supera ${settings.maxUploadMb} MB.`);
  }
  const data = new Uint8Array(await file.arrayBuffer());
  if (!data.length) throw new ApiError(400, "El archivo está vacío.");
  return data;
}

export async function parseUpload(file: File, settings: Settings): Promise<Parsed> {
  const name = (file.name || "").toLowerCase();
  if (name.endsWith(".doc")) {
    throw new ApiError(400, "El .doc antiguo no está soportado. Guárdalo como .docx o PDF.");
  }
  const kind = kindOf(file.name, file.type);
  if (!kind) throw new ApiError(400, "Formato no soportado. Usa PDF, DOCX, TXT o MD.");

  const data = await readUpload(file, settings);
  log.info(`parseUpload kind=${kind} bytes=${data.length}`);

  let parsed: Parsed;
  if (kind === "pdf") parsed = await parsePdf(data);
  else if (kind === "docx") {
    try {
      parsed = await parseDocx(data);
    } catch (err) {
      throw new ApiError(422, "No se pudo leer el DOCX. ¿Está dañado o protegido?", { cause: err });
    }
  } else parsed = parseText(data, kind);

  if (parsed.signals.extraction_quality === "empty" && kind === "pdf" && parsed.signals.has_images) {
    throw new ApiError(
      422,
      "Este PDF es solo una imagen: no tiene texto que se pueda leer, y un ATS tampoco podría. " +
        "Si lo descargaste del editor de Open ATS Killer antes de esta versión, abre el editor (tu borrador sigue " +
        "en este navegador) y vuelve a pulsar «Descargar PDF»: ahora el PDF lleva texto real. " +
        "Si no, sube el DOCX o el PDF original.",
    );
  }
  if (parsed.signals.extraction_quality === "empty") {
    throw new ApiError(
      422,
      "No se pudo extraer texto. Si es un PDF escaneado, necesitarás OCR en una versión posterior.",
    );
  }
  return parsed;
}

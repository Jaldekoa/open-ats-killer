import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { HumanMessage, type BaseMessage } from "@langchain/core/messages";
import { log } from "../log";

const FENCE_HEAD = /^```(?:json)?\s*/i;
const FENCE_TAIL = /\s*```$/;
const TRAILING_COMMA = /,(\s*[}\]])/g;

export function contentText(raw: unknown): string {
  if (raw === null || raw === undefined) return "";
  if (typeof raw === "string") return raw;
  if (Array.isArray(raw)) {
    return raw
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object") {
          const block = item as { type?: string; text?: unknown };
          if ((block.type === undefined || block.type === "text") && typeof block.text === "string") return block.text;
        }
        return "";
      })
      .join("");
  }
  return String(raw);
}

export function closeTruncatedJson(snippet: string): string {
  let inStr = false;
  let escape = false;
  const stack: string[] = [];
  for (const ch of snippet) {
    if (inStr) {
      if (escape) escape = false;
      else if (ch === "\\") escape = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === "{") stack.push("}");
    else if (ch === "[") stack.push("]");
    else if ((ch === "}" || ch === "]") && stack.length) stack.pop();
  }
  let out = snippet;
  if (inStr) out += '"';
  out = out.replace(/([{,])\s*"(?:[^"\\]|\\.)*"\s*:\s*$/, (_, sep: string) => (sep === "{" ? "{" : ""));
  out = out.replace(TRAILING_COMMA, "$1").replace(/,\s*$/, "");
  while (stack.length) out += stack.pop();
  return out;
}

export function parseJsonContent(raw: unknown): Record<string, unknown> {
  let text = contentText(raw).trim();
  text = text.replace(FENCE_HEAD, "").replace(FENCE_TAIL, "").trim();
  const start = text.indexOf("{");
  if (start === -1) throw new Error("El modelo no devolvió JSON.");
  const snippet = text.slice(start).replace(TRAILING_COMMA, "$1");
  const candidates = [snippet];
  const end = snippet.lastIndexOf("}");
  if (end !== -1) candidates.push(snippet.slice(0, end + 1));
  candidates.push(closeTruncatedJson(snippet));

  let lastError: unknown = null;
  for (const candidate of candidates) {
    try {
      const data: unknown = JSON.parse(candidate);
      if (data && typeof data === "object" && !Array.isArray(data)) return data as Record<string, unknown>;
      lastError = new Error("El JSON no es un objeto.");
    } catch (err) {
      lastError = err;
    }
  }
  throw new Error(`El modelo no devolvió JSON. (${lastError instanceof Error ? lastError.message : lastError})`);
}

export async function invokeJson(
  model: BaseChatModel,
  messages: BaseMessage[],
  { timeoutMs, attempts = 3 }: { timeoutMs: number; attempts?: number },
): Promise<Record<string, unknown>> {
  const extra = new HumanMessage(
    "Responde SOLO un objeto JSON válido, sin markdown ni texto extra. " +
      "Si el informe es largo, limita improvements a 5 objetos.",
  );
  let lastError: unknown = null;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const pending = attempt === 0 ? messages : [...messages, extra];
    const response = await model.invoke(pending, { signal: AbortSignal.timeout(timeoutMs) });
    const content = response.content;
    try {
      return parseJsonContent(content);
    } catch (err) {
      lastError = err;
      log.warn(`JSON attempt ${attempt + 1} failed (${contentText(content).length} chars)`);
    }
  }
  throw new Error(`JSON inválido tras reintentos (${attempts} intentos)`, { cause: lastError });
}

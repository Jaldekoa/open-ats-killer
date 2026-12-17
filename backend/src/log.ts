/**
 * Logger mínimo sobre `console` (funciona igual en Node y en Workers).
 * Nunca registres cabeceras ni API keys.
 */
const stamp = () => new Date().toISOString().slice(11, 19);

export const log = {
  info: (msg: string) => console.log(`${stamp()} INFO  ${msg}`),
  warn: (msg: string) => console.warn(`${stamp()} WARN  ${msg}`),
  error: (msg: string, err?: unknown) => console.error(`${stamp()} ERROR ${msg}`, err ?? ""),
};

/** Los .md se importan como texto al empaquetar para Workers (regla `Text` de wrangler). */
declare module "*.md" {
  const content: string;
  export default content;
}

/** Paleta de la nota ATS. */
export function scoreColor(value: number): string {
  if (value > 90) return "#15803d";
  if (value >= 80) return "#4ade80";
  if (value >= 70) return "#eab308";
  if (value >= 60) return "#fb923c";
  if (value >= 50) return "#ea580c";
  return "#dc2626";
}

export function scoreColorClass(value: number): string {
  if (value > 90) return "text-[#15803d]";
  if (value >= 80) return "text-[#16a34a]";
  if (value >= 70) return "text-[#ca8a04]";
  if (value >= 60) return "text-[#ea580c]";
  if (value >= 50) return "text-[#c2410c]";
  return "text-[#dc2626]";
}

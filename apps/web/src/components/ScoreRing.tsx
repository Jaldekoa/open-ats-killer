function ringColor(value: number): string {
  if (value >= 75) return "#0f766e";
  if (value >= 55) return "#ea580c";
  return "#e11d48";
}

export default function ScoreRing({ value, size = 118 }: { value: number; size?: number }) {
  const r = 44;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.max(0, Math.min(100, value)) / 100) * c;
  const color = ringColor(value);
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" className="shrink-0">
      <circle cx="60" cy="60" r={r} fill="none" stroke="#e8edf4" strokeWidth="10" />
      <circle
        cx="60"
        cy="60"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        transform="rotate(-90 60 60)"
      />
      <text x="60" y="56" textAnchor="middle" fontSize="32" fontWeight="700" fill="#152033">
        {value}
      </text>
      <text x="60" y="74" textAnchor="middle" fontSize="11" fill="#5b6575">
        /100
      </text>
    </svg>
  );
}

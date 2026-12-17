import { scoreColor } from "../lib/scoreColor";

export default function ScoreRing({ value, size = 118 }: { value: number; size?: number }) {
  const r = 44;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.max(0, Math.min(100, value)) / 100) * c;
  const color = scoreColor(value);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 120 120" className="block">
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
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="text-[32px] font-bold tracking-tight text-ink">{value}</span>
        <span className="mt-0.5 text-[11px] text-muted">/100</span>
      </div>
    </div>
  );
}

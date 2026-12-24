import type { Range } from '@scorepath/engine';
import { span } from '@/lib/format';

const MIN = 300;
const MAX = 900;
const RADIUS = 100;

const point = (score: number, radius = RADIUS) => {
  const angle = Math.PI * (1 - (score - MIN) / (MAX - MIN));
  return [120 + radius * Math.cos(angle), 115 - radius * Math.sin(angle)] as const;
};
const arc = (from: number, to: number) => {
  const [x1, y1] = point(from);
  const [x2, y2] = point(to);
  return `M ${x1} ${y1} A ${RADIUS} ${RADIUS} 0 0 1 ${x2} ${y2}`;
};

/** Current score with a marker, and optionally the estimated range. */
export function Gauge({
  score,
  projected,
  caption,
}: {
  score: number;
  projected?: Range;
  caption: string;
}) {
  const [x, y] = point(score);
  const label = `Score ${score} out of 900${projected ? `, estimated ${span(projected)}` : ''}`;
  return (
    <svg viewBox="0 0 240 136" role="img" aria-label={label} className="w-full max-w-sm">
      <g fill="none" strokeWidth="16">
        <path d={arc(300, 598)} stroke="#e58a9b" />
        <path d={arc(602, 748)} stroke="var(--color-gold)" />
        <path d={arc(752, 900)} stroke="var(--color-sage)" />
        {projected ? (
          <path
            d={arc(projected.low - 2, Math.min(900, projected.high + 2))}
            stroke="#fff"
            strokeWidth="7"
          />
        ) : null}
      </g>
      <circle cx={x} cy={y} r="10" fill="var(--color-ink)" stroke="#fff" strokeWidth="4" />
      <text x="120" y="98" textAnchor="middle" fontSize="50" fontWeight="700" fill="currentColor">
        {score}
      </text>
      <text x="120" y="120" textAnchor="middle" fontSize="12" fill="currentColor" opacity="0.85">
        {caption}
      </text>
      <text x="20" y="133" textAnchor="middle" fontSize="11" fill="currentColor" opacity="0.85">
        300
      </text>
      <text x="220" y="133" textAnchor="middle" fontSize="11" fill="currentColor" opacity="0.85">
        900
      </text>
    </svg>
  );
}

import { useState } from "react";
import type { ProcessedMatch, SplitKey } from "../types/mcsr";
import { SPLIT_KEYS, SPLIT_LABELS } from "../types/mcsr";
import { formatTime } from "../lib/stats";

interface SplitTrendProps {
  matches: ProcessedMatch[];
}

export function SplitTrend({ matches }: SplitTrendProps) {
  const [activePhase, setActivePhase] = useState<SplitKey>("total");

  const sorted = [...matches]
    .filter((m) => m.completed && m.splits[activePhase] != null)
    .sort((a, b) => a.date - b.date);

  const values = sorted.map((m) => m.splits[activePhase]!);
  if (values.length === 0) return null;

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  const WINDOW = Math.min(10, Math.floor(sorted.length / 2));
  const rollingAvg = values.map((_, i) => {
    const start = Math.max(0, i - WINDOW + 1);
    const slice = values.slice(start, i + 1);
    return slice.reduce((s, v) => s + v, 0) / slice.length;
  });

  const W = 600;
  const H = 200;
  const PAD = 40;
  const chartW = W - PAD * 2;
  const chartH = H - PAD * 2;

  function toX(i: number) {
    return PAD + (i / (values.length - 1 || 1)) * chartW;
  }
  function toY(v: number) {
    return PAD + chartH - ((v - min) / range) * chartH;
  }

  const pointsPath = values
    .map((v, i) => `${i === 0 ? "M" : "L"} ${toX(i)} ${toY(v)}`)
    .join(" ");

  const avgPath = rollingAvg
    .map((v, i) => `${i === 0 ? "M" : "L"} ${toX(i)} ${toY(v)}`)
    .join(" ");

  return (
    <div className="split-trend">
      <div className="section-header">
        <h2>Split Trends</h2>
        <p className="subtitle">Performance over time with rolling average</p>
      </div>

      <div className="phase-tabs">
        {SPLIT_KEYS.map((key) => (
          <button
            key={key}
            className={`phase-tab ${activePhase === key ? "active" : ""}`}
            onClick={() => setActivePhase(key)}
          >
            {SPLIT_LABELS[key]}
          </button>
        ))}
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="trend-chart">
        {[0, 0.25, 0.5, 0.75, 1].map((pct) => {
          const y = PAD + chartH * (1 - pct);
          const val = min + range * pct;
          return (
            <g key={pct}>
              <line
                x1={PAD} y1={y} x2={W - PAD} y2={y}
                stroke="currentColor" strokeOpacity={0.1}
              />
              <text
                x={PAD - 4} y={y + 4}
                textAnchor="end" fontSize="10" fill="currentColor" opacity={0.5}
              >
                {formatTime(val)}
              </text>
            </g>
          );
        })}

        <path d={pointsPath} fill="none" stroke="currentColor" strokeOpacity={0.2} strokeWidth={1} />
        {values.map((v, i) => (
          <circle key={i} cx={toX(i)} cy={toY(v)} r={2.5} fill="currentColor" opacity={0.3} />
        ))}

        <path
          d={avgPath}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <div className="trend-stats">
        <div className="stat">
          <span className="stat-label">Best</span>
          <span className="stat-value">{formatTime(min)}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Average</span>
          <span className="stat-value">
            {formatTime(values.reduce((s, v) => s + v, 0) / values.length)}
          </span>
        </div>
        <div className="stat">
          <span className="stat-label">Last 10</span>
          <span className="stat-value">
            {formatTime(
              values.slice(-10).reduce((s, v) => s + v, 0) /
                Math.min(10, values.length)
            )}
          </span>
        </div>
        <div className="stat">
          <span className="stat-label">Matches</span>
          <span className="stat-value">{values.length}</span>
        </div>
      </div>
    </div>
  );
}

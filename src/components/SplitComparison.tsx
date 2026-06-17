import type { ProcessedMatch, EloBracketStats, SplitKey } from "../types/mcsr";
import { SPLIT_KEYS, SPLIT_LABELS } from "../types/mcsr";
import {
  formatTime,
  formatDelta,
  deltaClass,
  getEloBracket,
} from "../lib/stats";

interface SplitComparisonProps {
  matches: ProcessedMatch[];
  eloBrackets: EloBracketStats[];
  playerElo: number;
}

function averageSplit(matches: ProcessedMatch[], key: SplitKey): number | null {
  const vals = matches
    .map((m) => m.splits[key])
    .filter((v): v is number => v != null && v > 0);
  if (vals.length < 3) return null;
  return vals.reduce((s, v) => s + v, 0) / vals.length;
}

export function SplitComparison({
  matches,
  eloBrackets,
  playerElo,
}: SplitComparisonProps) {
  const bracket = getEloBracket(playerElo);
  const bracketStats = eloBrackets.find(
    (b) => b.min === bracket.min && b.max === bracket.max
  );

  const completedMatches = matches.filter((m) => m.completed);

  return (
    <div className="split-comparison">
      <div className="section-header">
        <h2>Split Comparison</h2>
        <p className="subtitle">
          Your averages ({completedMatches.length} completions) vs.{" "}
          {bracket.label} Elo bracket
          {bracketStats ? ` (${bracketStats.matchCount} sampled)` : ""}
        </p>
      </div>

      <div className="split-table">
        <div className="split-row header">
          <span className="split-label">Phase</span>
          <span className="split-value">You</span>
          <span className="split-value">Bracket Avg</span>
          <span className="split-delta">Delta</span>
        </div>

        {SPLIT_KEYS.map((key) => {
          const yours = averageSplit(completedMatches, key);
          const theirs = bracketStats?.averageSplits[key] ?? null;
          const dc = deltaClass(yours, theirs);

          return (
            <div key={key} className={`split-row ${dc}`}>
              <span className="split-label">{SPLIT_LABELS[key]}</span>
              <span className="split-value">{formatTime(yours)}</span>
              <span className="split-value">{formatTime(theirs)}</span>
              <span className={`split-delta ${dc}`}>
                {formatDelta(yours, theirs)}
              </span>
            </div>
          );
        })}
      </div>

      <div className="split-legend">
        <span className="legend-item faster">● Faster than bracket</span>
        <span className="legend-item slower">● Slower than bracket</span>
      </div>
    </div>
  );
}

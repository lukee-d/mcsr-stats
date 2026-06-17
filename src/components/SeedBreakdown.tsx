import { useState } from "react";
import type { ProcessedMatch, SplitKey } from "../types/mcsr";
import { SPLIT_KEYS, SPLIT_LABELS } from "../types/mcsr";
import { formatTime } from "../lib/stats";

interface SeedBreakdownProps {
  matches: ProcessedMatch[];
}

type GroupBy = "bastion" | "overworld";

function getBastionType(m: ProcessedMatch): string {
  return m.seed?.nether ?? "Unknown";
}

function getOverworldType(m: ProcessedMatch): string {
  return m.seed?.overworld ?? "Unknown";
}

function avg(values: number[]): number | null {
  if (values.length < 2) return null;
  return values.reduce((s, v) => s + v, 0) / values.length;
}

function formatLabel(raw: string): string {
  return raw
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

interface GroupStats {
  label: string;
  count: number;
  splits: Record<SplitKey, number | null>;
  winRate: number;
  avgTotal: number | null;
}

function computeGroups(
  matches: ProcessedMatch[],
  groupFn: (m: ProcessedMatch) => string
): GroupStats[] {
  const groups = new Map<string, ProcessedMatch[]>();

  for (const m of matches) {
    const key = groupFn(m);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(m);
  }

  return Array.from(groups.entries())
    .map(([label, groupMatches]) => {
      const completed = groupMatches.filter((m) => m.completed);
      const splits: Record<string, number | null> = {};

      for (const key of SPLIT_KEYS) {
        const vals = completed
          .map((m) => m.splits[key])
          .filter((v): v is number => v != null && v > 0);
        splits[key] = avg(vals);
      }

      const wins = groupMatches.filter((m) => m.won).length;

      return {
        label: formatLabel(label),
        count: groupMatches.length,
        splits: splits as Record<SplitKey, number | null>,
        winRate: groupMatches.length > 0 ? (wins / groupMatches.length) * 100 : 0,
        avgTotal: splits.total ?? null,
      };
    })
    .sort((a, b) => b.count - a.count);
}

// Color based on relative performance within the groups
function heatClass(
  value: number | null,
  allValues: (number | null)[],
): string {
  if (value == null) return "";
  const valid = allValues.filter((v): v is number => v != null);
  if (valid.length < 2) return "";
  const min = Math.min(...valid);
  const max = Math.max(...valid);
  const range = max - min;
  if (range === 0) return "";
  const pct = (value - min) / range;
  if (pct <= 0.33) return "heat-fast";
  if (pct >= 0.67) return "heat-slow";
  return "heat-mid";
}

export function SeedBreakdown({ matches }: SeedBreakdownProps) {
  const [groupBy, setGroupBy] = useState<GroupBy>("bastion");
  const [sortKey, setSortKey] = useState<SplitKey | "count" | "winRate">("count");

  const groupFn = groupBy === "bastion" ? getBastionType : getOverworldType;
  const groups = computeGroups(matches, groupFn);

  const sorted = [...groups].sort((a, b) => {
    if (sortKey === "count") return b.count - a.count;
    if (sortKey === "winRate") return b.winRate - a.winRate;
    const aVal = a.splits[sortKey];
    const bVal = b.splits[sortKey];
    if (aVal == null && bVal == null) return 0;
    if (aVal == null) return 1;
    if (bVal == null) return -1;
    return aVal - bVal; // faster first
  });

  return (
    <div className="seed-breakdown">
      <div className="section-header">
        <h2>Seed Breakdown</h2>
        <p className="subtitle">
          Average splits by {groupBy === "bastion" ? "bastion" : "overworld"} type
          — green is your fastest, red is your slowest
        </p>
      </div>

      <div className="seed-controls">
        <div className="phase-tabs">
          <button
            className={`phase-tab ${groupBy === "bastion" ? "active" : ""}`}
            onClick={() => setGroupBy("bastion")}
          >
            By Bastion
          </button>
          <button
            className={`phase-tab ${groupBy === "overworld" ? "active" : ""}`}
            onClick={() => setGroupBy("overworld")}
          >
            By Overworld
          </button>
        </div>
      </div>

      <div className="seed-table-wrapper">
        <div className="seed-table">
          <div className="seed-row header">
            <span
              className="seed-cell type-col clickable"
              onClick={() => setSortKey("count")}
            >
              {groupBy === "bastion" ? "Bastion" : "Overworld"}
              {sortKey === "count" ? " ▼" : ""}
            </span>
            <span className="seed-cell num-col clickable" onClick={() => setSortKey("count")}>
              #
            </span>
            <span className="seed-cell num-col clickable" onClick={() => setSortKey("winRate")}>
              Win%{sortKey === "winRate" ? " ▼" : ""}
            </span>
            {SPLIT_KEYS.map((key) => (
              <span
                key={key}
                className="seed-cell split-col clickable"
                onClick={() => setSortKey(key)}
              >
                {SPLIT_LABELS[key].replace("Find ", "").slice(0, 6)}
                {sortKey === key ? " ▲" : ""}
              </span>
            ))}
          </div>

          {sorted.map((group) => (
            <div key={group.label} className="seed-row">
              <span className="seed-cell type-col">{group.label}</span>
              <span className="seed-cell num-col">{group.count}</span>
              <span className="seed-cell num-col">
                {group.winRate.toFixed(0)}%
              </span>
              {SPLIT_KEYS.map((key) => {
                const allVals = sorted.map((g) => g.splits[key]);
                return (
                  <span
                    key={key}
                    className={`seed-cell split-col ${heatClass(group.splits[key], allVals)}`}
                  >
                    {formatTime(group.splits[key])}
                  </span>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

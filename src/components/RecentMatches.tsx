import { useState } from "react";
import type { ProcessedMatch } from "../types/mcsr";
import { SPLIT_KEYS, SPLIT_LABELS } from "../types/mcsr";
import { formatTime } from "../lib/stats";

interface RecentMatchesProps {
  matches: ProcessedMatch[];
  allMatches: ProcessedMatch[]; // unfiltered, for looking up opponent names
}

function formatDate(epoch: number): string {
  const d = new Date(epoch * 1000);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffDays === 0) {
    return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

const PAGE_SIZE = 15;

export function RecentMatches({ matches }: RecentMatchesProps) {
  const [expanded, setExpanded] = useState<number | null>(null);
  const [page, setPage] = useState(0);

  const sorted = [...matches].sort((a, b) => b.date - a.date);
  const totalPages = Math.ceil(sorted.length / PAGE_SIZE);
  const visible = sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  return (
    <div className="recent-matches">
      <div className="section-header">
        <h2>Recent Matches</h2>
        <p className="subtitle">
          {sorted.length} matches — tap a row to expand splits
        </p>
      </div>

      <div className="matches-list">
        {visible.map((m) => {
          const isExpanded = expanded === m.matchId;
          return (
            <div key={m.matchId} className="match-item-wrapper">
              <div
                className={`match-item ${m.won ? "win" : "loss"} ${isExpanded ? "expanded" : ""}`}
                onClick={() =>
                  setExpanded(isExpanded ? null : m.matchId)
                }
              >
                <span className={`match-result ${m.won ? "win" : "loss"}`}>
                  {m.won ? "W" : "L"}
                </span>
                <span className="match-time">
                  {m.completed ? formatTime(m.splits.total) : m.forfeited ? "Forfeit" : "DNF"}
                </span>
                <span className="match-elo">
                  {m.playerElo}
                  <span className="match-elo-delta">
                    {" "}vs {m.opponentElo}
                  </span>
                </span>
                <span className="match-date">{formatDate(m.date)}</span>
                <span className="match-chevron">{isExpanded ? "▾" : "›"}</span>
              </div>

              {isExpanded && m.completed && (
                <div className="match-splits">
                  {SPLIT_KEYS.filter((k) => k !== "total").map((key) => (
                    <div key={key} className="match-split-item">
                      <span className="match-split-label">
                        {SPLIT_LABELS[key]}
                      </span>
                      <span className="match-split-value">
                        {formatTime(m.splits[key])}
                      </span>
                    </div>
                  ))}
                  {m.seed && (
                    <div className="match-seed-info">
                      {m.seed.overworld && (
                        <span className="seed-tag">
                          {m.seed.overworld.toLowerCase().replace(/_/g, " ")}
                        </span>
                      )}
                      {m.seed.nether && (
                        <span className="seed-tag">
                          {m.seed.nether.toLowerCase().replace(/_/g, " ")}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {totalPages > 1 && (
        <div className="matches-pagination">
          <button
            className="page-btn"
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
          >
            ← Prev
          </button>
          <span className="page-info">
            {page + 1} / {totalPages}
          </span>
          <button
            className="page-btn"
            disabled={page >= totalPages - 1}
            onClick={() => setPage(page + 1)}
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}

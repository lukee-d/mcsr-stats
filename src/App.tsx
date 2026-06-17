import { useState, useMemo } from "react";
import { useMCSRData } from "./hooks/useMCSRData";
import { SplitComparison } from "./components/SplitComparison";
import { SplitTrend } from "./components/SplitTrend";
import { SeedBreakdown } from "./components/SeedBreakdown";
import { RecentMatches } from "./components/RecentMatches";
import "./App.css";

type TimeRange = "7d" | "30d" | "90d" | "all";

const TIME_RANGES: { key: TimeRange; label: string; days: number | null }[] = [
  { key: "7d", label: "7 days", days: 7 },
  { key: "30d", label: "30 days", days: 30 },
  { key: "90d", label: "3 months", days: 90 },
  { key: "all", label: "All time", days: null },
];

export default function App() {
  const [username, setUsername] = useState("");
  const [timeRange, setTimeRange] = useState<TimeRange>("30d");
  const {
    player,
    eloBrackets,
    loading,
    error,
    loadPlayer,
    loadEloBrackets,
    bracketDataAge,
  } = useMCSRData();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (username.trim()) {
      loadPlayer(username.trim());
    }
  };

  // Apply time filter globally
  const filtered = useMemo(() => {
    const all = player?.matches ?? [];
    const range = TIME_RANGES.find((r) => r.key === timeRange);
    if (!range?.days) return all;
    const cutoff = Date.now() / 1000 - range.days * 86400;
    return all.filter((m) => m.date >= cutoff);
  }, [player?.matches, timeRange]);

  const completedMatches = filtered.filter((m) => m.completed);
  const wins = filtered.filter((m) => m.won).length;
  const winRate =
    filtered.length > 0
      ? ((wins / filtered.length) * 100).toFixed(1)
      : "0";

  // Count how many matches exist per range so we can show it
  const rangeCounts = useMemo(() => {
    const all = player?.matches ?? [];
    const now = Date.now() / 1000;
    return Object.fromEntries(
      TIME_RANGES.map((r) => [
        r.key,
        r.days ? all.filter((m) => m.date >= now - r.days! * 86400).length : all.length,
      ])
    ) as Record<TimeRange, number>;
  }, [player?.matches]);

  return (
    <div className="app">
      <header className="app-header">
        <h1>
          <span className="logo-mc">MC</span>
          <span className="logo-sr">SR</span>
          <span className="logo-stats"> Stats</span>
        </h1>
        <p className="tagline">Split analysis & Elo bracket comparison</p>
      </header>

      <form className="search-form" onSubmit={handleSearch}>
        <input
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Enter MCSR Ranked username..."
          className="search-input"
          disabled={loading != null}
        />
        <button type="submit" className="search-btn" disabled={loading != null}>
          Analyze
        </button>
      </form>

      {loading && (
        <div className="loading">
          <div className="loading-spinner" />
          <span>
            {loading.phase}
            {loading.total
              ? ` (${loading.progress}/${loading.total})`
              : loading.progress > 0
              ? ` (${loading.progress})`
              : ""}
          </span>
        </div>
      )}

      {error && <div className="error">{error}</div>}

      {player && !loading && (
        <div className="dashboard">
          {/* Time range filter */}
          <div className="time-filter">
            {TIME_RANGES.map((r) => (
              <button
                key={r.key}
                className={`time-btn ${timeRange === r.key ? "active" : ""}`}
                onClick={() => setTimeRange(r.key)}
              >
                {r.label}
                <span className="time-btn-count">{rangeCounts[r.key]}</span>
              </button>
            ))}
          </div>

          {/* Overview cards */}
          <div className="overview">
            <div className="card">
              <span className="card-label">Player</span>
              <span className="card-value">{player.nickname}</span>
            </div>
            <div className="card">
              <span className="card-label">Elo</span>
              <span className="card-value">{player.elo ?? "Unranked"}</span>
            </div>
            <div className="card">
              <span className="card-label">Matches</span>
              <span className="card-value">
                {filtered.length}
                <span className="card-sub">
                  {" "}({completedMatches.length} completed)
                </span>
              </span>
            </div>
            <div className="card">
              <span className="card-label">Win Rate</span>
              <span className="card-value">
                {winRate}%
                <span className="card-sub">
                  {" "}({wins}W / {filtered.length - wins}L)
                </span>
              </span>
            </div>
          </div>

          {eloBrackets && player.elo ? (
            <SplitComparison
              matches={completedMatches}
              eloBrackets={eloBrackets}
              playerElo={player.elo}
            />
          ) : (
            <div className="bracket-prompt">
              <p>
                {bracketDataAge != null
                  ? `Bracket data is ${bracketDataAge}h old.`
                  : "No Elo bracket data yet."}{" "}
                Load comparison data to see how your splits stack up against
                players at your Elo.
              </p>
              <button
                className="search-btn"
                onClick={() => loadEloBrackets(400)}
                disabled={loading != null}
              >
                Build Bracket Data (~2 min)
              </button>
            </div>
          )}

          {completedMatches.length > 1 && (
            <SeedBreakdown matches={filtered} />
          )}

          {completedMatches.length > 1 && (
            <SplitTrend matches={completedMatches} />
          )}

          {filtered.length > 0 && (
            <RecentMatches matches={filtered} allMatches={player.matches} />
          )}
        </div>
      )}
    </div>
  );
}

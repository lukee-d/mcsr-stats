import { useState, useCallback } from "react";
import type { ProcessedMatch, EloBracketStats } from "../types/mcsr";
import {
  fetchAllUserRankedMatches,
  fetchMatchDetails,
  fetchGlobalMatchSample,
  getUser,
} from "../lib/api";
import {
  processMatch,
  processAllPlayers,
  computeEloBrackets,
} from "../lib/stats";

export interface PlayerData {
  uuid: string;
  nickname: string;
  elo: number | null;
  matches: ProcessedMatch[];
}

export interface LoadingState {
  phase: string;
  progress: number;
  total?: number;
}

const BRACKETS_KEY = "mcsr-elo-brackets";
const BRACKETS_TS_KEY = "mcsr-elo-brackets-ts";

export function useMCSRData() {
  const [player, setPlayer] = useState<PlayerData | null>(null);
  const [eloBrackets, setEloBrackets] = useState<EloBracketStats[] | null>(
    () => {
      try {
        const cached = localStorage.getItem(BRACKETS_KEY);
        if (cached) return JSON.parse(cached);
      } catch {}
      return null;
    }
  );
  const [loading, setLoading] = useState<LoadingState | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadPlayer = useCallback(async (identifier: string) => {
    setError(null);
    setLoading({ phase: "Fetching profile", progress: 0 });

    try {
      const user = await getUser(identifier);
      const uuid = user.uuid;

      setLoading({ phase: "Fetching match history", progress: 0 });
      const matchList = await fetchAllUserRankedMatches(
        identifier,
        300,
        (n) => setLoading({ phase: "Fetching match history", progress: n })
      );

      // Fetch details for non-forfeited matches (they have timelines)
      const nonForfeited = matchList.filter((m) => !m.forfeited);
      const matchIds = nonForfeited.map((m) => m.id);

      setLoading({
        phase: "Fetching split data",
        progress: 0,
        total: matchIds.length,
      });

      const detailed = await fetchMatchDetails(matchIds, (done, total) =>
        setLoading({ phase: "Fetching split data", progress: done, total })
      );

      const processed = detailed
        .map((m) => processMatch(m, uuid))
        .filter((m): m is ProcessedMatch => m != null);

      // Also include forfeited matches for win/loss tracking
      const forfeitedMatches: ProcessedMatch[] = matchList
        .filter((m) => m.forfeited)
        .map((m) => {
          const playerChange = m.changes.find((c) => c.uuid === uuid);
          const opponentChange = m.changes.find((c) => c.uuid !== uuid);
          return {
            matchId: m.id,
            date: m.date,
            playerUuid: uuid,
            playerElo: playerChange?.eloRate ?? 0,
            opponentElo: opponentChange?.eloRate ?? 0,
            won: m.result.uuid === uuid,
            forfeited: true,
            completed: false,
            splits: {
              overworld: null, find_bastion: null, find_fortress: null,
              blind_travel: null, stronghold: null, end_fight: null, total: null,
            },
            seed: m.seed,
          };
        })
        .filter((m) => m.playerElo > 0);

      setPlayer({
        uuid,
        nickname: user.nickname,
        elo: user.eloRate,
        matches: [...processed, ...forfeitedMatches].sort(
          (a, b) => b.date - a.date
        ),
      });
      setLoading(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load player");
      setLoading(null);
    }
  }, []);

  const loadEloBrackets = useCallback(async (sampleSize = 400) => {
    setError(null);
    setLoading({ phase: "Building Elo bracket data", progress: 0 });

    try {
      const detailed = await fetchGlobalMatchSample(sampleSize, (phase, n) =>
        setLoading({ phase, progress: n })
      );

      const allProcessed = processAllPlayers(detailed);
      const brackets = computeEloBrackets(allProcessed);

      setEloBrackets(brackets);

      try {
        localStorage.setItem(BRACKETS_KEY, JSON.stringify(brackets));
        localStorage.setItem(BRACKETS_TS_KEY, String(Date.now()));
      } catch {}

      setLoading(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to build bracket data"
      );
      setLoading(null);
    }
  }, []);

  const bracketDataAge = (() => {
    try {
      const ts = localStorage.getItem(BRACKETS_TS_KEY);
      if (!ts) return null;
      return Math.round((Date.now() - Number(ts)) / (1000 * 60 * 60));
    } catch {
      return null;
    }
  })();

  return {
    player,
    eloBrackets,
    loading,
    error,
    loadPlayer,
    loadEloBrackets,
    bracketDataAge,
  };
}

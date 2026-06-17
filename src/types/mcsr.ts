// MCSR Ranked API Types
// Docs: https://docs.mcsrranked.com

export interface UserProfile {
  uuid: string;
  nickname: string;
  roleType: number;
  eloRate: number | null;
  eloRank: number | null;
  country: string | null;
}

export interface MatchSeed {
  id: string | null;
  overworld: string | null;
  nether: string | null;
  endTowers: number[];
  variations: string[];
}

export interface MatchChange {
  uuid: string;
  change: number | null;
  eloRate: number | null;
}

export interface CompletionEntry {
  uuid: string;
  time: number;
}

export interface TimelineEntry {
  uuid: string;
  time: number;
  type: string; // e.g. "story.enter_the_nether", "projectelo.timeline.blind_travel"
}

export interface MatchResult {
  uuid: string | null;
  time: number;
}

export interface MatchInfo {
  id: number;
  type: number;
  season: number;
  category: string | null;
  gameMode: string | null;
  date: number;
  players: UserProfile[];
  spectators: UserProfile[];
  seed: MatchSeed | null;
  seedType: string | null;
  bastionType: string | null;
  result: MatchResult;
  forfeited: boolean;
  decayed: boolean;
  rank: { season: number | null; allTime: number | null };
  changes: MatchChange[];
  tag: string | null;
  beginner: boolean;
  completions?: CompletionEntry[];
  timelines?: TimelineEntry[];
  replayExist?: boolean;
}

// ---- Derived types for our analytics ----

export interface SplitTimes {
  overworld: number | null;
  find_bastion: number | null;
  find_fortress: number | null;
  blind_travel: number | null;
  stronghold: number | null;
  end_fight: number | null;
  total: number | null;
}

export type SplitKey = keyof SplitTimes;

export const SPLIT_KEYS: SplitKey[] = [
  "overworld",
  "find_bastion",
  "find_fortress",
  "blind_travel",
  "stronghold",
  "end_fight",
  "total",
];

export const SPLIT_LABELS: Record<SplitKey, string> = {
  overworld: "Overworld",
  find_bastion: "Find Bastion",
  find_fortress: "Find Fortress",
  blind_travel: "Blind Travel",
  stronghold: "Stronghold",
  end_fight: "End Fight",
  total: "Total",
};

export interface ProcessedMatch {
  matchId: number;
  date: number;
  playerUuid: string;
  playerElo: number;
  opponentElo: number;
  won: boolean;
  forfeited: boolean;
  completed: boolean; // player killed the dragon (has dragon_death timeline)
  splits: SplitTimes;
  seed: MatchSeed | null;
}

export interface EloBracketStats {
  min: number;
  max: number;
  label: string;
  matchCount: number;
  averageSplits: SplitTimes;
  medianSplits: SplitTimes;
}

export const ELO_BRACKETS = [
  { min: 0, max: 599, label: "0–599" },
  { min: 600, max: 799, label: "600–799" },
  { min: 800, max: 999, label: "800–999" },
  { min: 1000, max: 1199, label: "1000–1199" },
  { min: 1200, max: 1499, label: "1200–1499" },
  { min: 1500, max: 1999, label: "1500–1999" },
  { min: 2000, max: 9999, label: "2000+" },
];

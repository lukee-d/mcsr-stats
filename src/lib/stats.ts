import type {
  MatchInfo,
  TimelineEntry,
  SplitTimes,
  SplitKey,
  ProcessedMatch,
  EloBracketStats,
} from "../types/mcsr";
import { ELO_BRACKETS, SPLIT_KEYS } from "../types/mcsr";

// Maps actual API timeline type strings to our internal phase names.
// The API uses full Minecraft advancement names + projectelo custom events.
const TIMELINE_TYPE_MAP: Record<string, string> = {
  "story.enter_the_nether": "enter_nether",
  "nether.root": "enter_nether_alt",
  "nether.find_bastion": "find_bastion",
  "nether.find_fortress": "find_fortress",
  "projectelo.timeline.blind_travel": "blind_travel",
  "story.follow_ender_eye": "follow_eye",
  "story.enter_the_end": "enter_end",
  "end.root": "enter_end_alt",
  "projectelo.timeline.dragon_death": "dragon_death",
};

/**
 * Extract split times from a match's timeline entries for a given player.
 * Returns the duration of each phase (time between events), not cumulative.
 */
export function extractSplits(
  timelines: TimelineEntry[],
  playerUuid: string
): SplitTimes {
  const playerEvents = timelines.filter((t) => t.uuid === playerUuid);
  const eventMap = new Map<string, number>();

  for (const event of playerEvents) {
    const normalized = TIMELINE_TYPE_MAP[event.type] ?? event.type;
    if (!eventMap.has(normalized)) {
      eventMap.set(normalized, event.time);
    }
  }

  const enterNether = eventMap.get("enter_nether") ?? eventMap.get("enter_nether_alt") ?? null;
  const findBastion = eventMap.get("find_bastion") ?? null;
  const findFortress = eventMap.get("find_fortress") ?? null;
  const blindTravel = eventMap.get("blind_travel") ?? null;
  const enterEnd = eventMap.get("enter_end") ?? eventMap.get("enter_end_alt") ?? null;
  const dragonDeath = eventMap.get("dragon_death") ?? null;

  return {
    overworld: enterNether,
    find_bastion:
      enterNether != null && findBastion != null
        ? findBastion - enterNether
        : null,
    find_fortress:
      findBastion != null && findFortress != null
        ? findFortress - findBastion
        : null,
    blind_travel:
      findFortress != null && blindTravel != null
        ? blindTravel - findFortress
        : null,
    stronghold:
      blindTravel != null && enterEnd != null
        ? enterEnd - blindTravel
        : null,
    end_fight:
      enterEnd != null && dragonDeath != null
        ? dragonDeath - enterEnd
        : null,
    total: dragonDeath ?? null,
  };
}

/**
 * Process a detailed match into a ProcessedMatch for a given player.
 */
export function processMatch(
  match: MatchInfo,
  playerUuid: string
): ProcessedMatch | null {
  if (!match.timelines || match.timelines.length === 0) return null;

  const playerChange = match.changes.find((c) => c.uuid === playerUuid);
  const opponentChange = match.changes.find((c) => c.uuid !== playerUuid);

  if (!playerChange?.eloRate) return null;

  const splits = extractSplits(match.timelines, playerUuid);

  // "completed" = the player killed the dragon (has a total split time)
  // This is different from "won" — you can win by opponent forfeit without completing.
  const completed = splits.total != null;

  return {
    matchId: match.id,
    date: match.date,
    playerUuid,
    playerElo: playerChange.eloRate,
    opponentElo: opponentChange?.eloRate ?? 0,
    won: match.result.uuid === playerUuid,
    forfeited: match.forfeited,
    completed,
    splits,
    seed: match.seed,
  };
}

/**
 * Process all players from a batch of detailed matches.
 * Used for building the Elo bracket dataset.
 */
export function processAllPlayers(matches: MatchInfo[]): ProcessedMatch[] {
  const results: ProcessedMatch[] = [];

  for (const match of matches) {
    if (!match.timelines || match.forfeited) continue;

    for (const player of match.players) {
      const processed = processMatch(match, player.uuid);
      if (processed && processed.completed) {
        results.push(processed);
      }
    }
  }

  return results;
}

// ---- Aggregation helpers ----

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((s, v) => s + v, 0) / values.length;
}

function aggregateSplits(
  matches: ProcessedMatch[],
  fn: (vals: number[]) => number
): SplitTimes {
  const result: Record<string, number | null> = {};

  for (const key of SPLIT_KEYS) {
    const values = matches
      .map((m) => m.splits[key])
      .filter((v): v is number => v != null && v > 0);
    result[key] = values.length >= 3 ? fn(values) : null;
  }

  return result as unknown as SplitTimes;
}

/**
 * Compute Elo bracket statistics from a set of processed matches.
 */
export function computeEloBrackets(
  matches: ProcessedMatch[]
): EloBracketStats[] {
  return ELO_BRACKETS.map((bracket) => {
    const inBracket = matches.filter(
      (m) => m.playerElo >= bracket.min && m.playerElo <= bracket.max
    );

    return {
      ...bracket,
      matchCount: inBracket.length,
      averageSplits: aggregateSplits(inBracket, average),
      medianSplits: aggregateSplits(inBracket, median),
    };
  });
}

/**
 * Get the Elo bracket for a given Elo rating.
 */
export function getEloBracket(elo: number) {
  return ELO_BRACKETS.find((b) => elo >= b.min && elo <= b.max) ?? ELO_BRACKETS[0];
}

// ---- Formatting helpers ----

export function formatTime(ms: number | null): string {
  if (ms == null) return "—";
  const totalSeconds = ms / 1000;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toFixed(1).padStart(4, "0")}`;
}

export function formatDelta(yours: number | null, theirs: number | null): string {
  if (yours == null || theirs == null) return "—";
  const delta = yours - theirs;
  const sign = delta > 0 ? "+" : "";
  return `${sign}${(delta / 1000).toFixed(1)}s`;
}

export function deltaClass(yours: number | null, theirs: number | null): string {
  if (yours == null || theirs == null) return "neutral";
  return yours <= theirs ? "faster" : "slower";
}

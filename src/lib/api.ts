import type { MatchInfo, UserProfile } from "../types/mcsr";

const BASE_URL = "https://api.mcsrranked.com";
const RATE_LIMIT_DELAY_MS = 150;

async function fetchJSON<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`);
  if (!res.ok) {
    throw new Error(`API ${res.status}: ${path}`);
  }
  const json = await res.json();
  if (json.status === "error") {
    throw new Error(`API error: ${JSON.stringify(json.data)}`);
  }
  return json.data as T;
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export async function getUser(identifier: string) {
  return fetchJSON<UserProfile & Record<string, unknown>>(
    `/users/${encodeURIComponent(identifier)}`
  );
}

interface GetMatchesOpts {
  type?: number;
  count?: number;
  before?: number;
  season?: number;
}

export async function getUserMatches(
  identifier: string,
  opts: GetMatchesOpts = {}
) {
  const params = new URLSearchParams();
  if (opts.type) params.set("type", String(opts.type));
  if (opts.count) params.set("count", String(opts.count));
  if (opts.before) params.set("before", String(opts.before));
  if (opts.season) params.set("season", String(opts.season));
  const qs = params.toString();
  return fetchJSON<MatchInfo[]>(
    `/users/${encodeURIComponent(identifier)}/matches${qs ? `?${qs}` : ""}`
  );
}

export async function getGlobalMatches(opts: GetMatchesOpts = {}) {
  const params = new URLSearchParams();
  if (opts.type) params.set("type", String(opts.type));
  if (opts.count) params.set("count", String(opts.count));
  if (opts.before) params.set("before", String(opts.before));
  if (opts.season) params.set("season", String(opts.season));
  params.set("excludedecay", "true");
  const qs = params.toString();
  return fetchJSON<MatchInfo[]>(`/matches?${qs}`);
}

export async function getMatchDetail(matchId: number) {
  return fetchJSON<MatchInfo>(`/matches/${matchId}`);
}

export async function fetchAllUserRankedMatches(
  identifier: string,
  maxMatches = 500,
  onProgress?: (fetched: number) => void
): Promise<MatchInfo[]> {
  const all: MatchInfo[] = [];
  let cursor: number | undefined;

  while (all.length < maxMatches) {
    const batch = await getUserMatches(identifier, {
      type: 2,
      count: 100,
      before: cursor,
    });
    if (batch.length === 0) break;
    all.push(...batch);
    cursor = batch[batch.length - 1].id;
    onProgress?.(all.length);
    await sleep(RATE_LIMIT_DELAY_MS);
  }

  return all.slice(0, maxMatches);
}

export async function fetchMatchDetails(
  matchIds: number[],
  onProgress?: (completed: number, total: number) => void
): Promise<MatchInfo[]> {
  const results: MatchInfo[] = [];

  for (let i = 0; i < matchIds.length; i++) {
    try {
      const detail = await getMatchDetail(matchIds[i]);
      results.push(detail);
    } catch (err) {
      console.warn(`Failed to fetch match ${matchIds[i]}:`, err);
    }
    onProgress?.(i + 1, matchIds.length);
    await sleep(RATE_LIMIT_DELAY_MS);
  }

  return results;
}

export async function fetchGlobalMatchSample(
  count = 500,
  onProgress?: (phase: string, n: number) => void
): Promise<MatchInfo[]> {
  const matchList: MatchInfo[] = [];
  let cursor: number | undefined;

  onProgress?.("Fetching match list", 0);
  while (matchList.length < count) {
    const batch = await getGlobalMatches({
      type: 2,
      count: 100,
      before: cursor,
    });
    if (batch.length === 0) break;
    matchList.push(...batch.filter((m) => !m.forfeited));
    cursor = batch[batch.length - 1].id;
    onProgress?.("Fetching match list", matchList.length);
    await sleep(RATE_LIMIT_DELAY_MS);
  }

  const targetIds = matchList.slice(0, count).map((m) => m.id);

  onProgress?.("Fetching timelines", 0);
  const details = await fetchMatchDetails(targetIds, (done, _total) => {
    onProgress?.("Fetching timelines", done);
  });

  return details;
}

import {
  DEFAULT_MARKETS,
  DEFAULT_MAX_EVENTS_PER_SPORT,
  DEFAULT_REGION,
} from '@/lib/constants';
import type { OddsEvent, OddsEventSummary, SportSummary } from '@/lib/types';

const BASE_URL = process.env.ODDS_API_BASE_URL || 'https://api.the-odds-api.com/v4';

function getApiKey() {
  const apiKey = process.env.ODDS_API_KEY;
  if (!apiKey) {
    throw new Error('Missing ODDS_API_KEY. Add it to your environment variables before scanning.');
  }
  return apiKey;
}

async function fetchJson<T>(path: string, params: Record<string, string | undefined>) {
  const url = new URL(`${BASE_URL}${path}`);
  url.searchParams.set('apiKey', getApiKey());

  Object.entries(params).forEach(([key, value]) => {
    if (value) url.searchParams.set(key, value);
  });

  const response = await fetch(url.toString(), {
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Odds API request failed (${response.status}): ${text}`);
  }

  return response.json() as Promise<T>;
}

export async function fetchSports(): Promise<SportSummary[]> {
  return fetchJson<SportSummary[]>('/sports', { all: 'false' });
}

export async function fetchFeaturedOddsForSport(options: {
  sportKey: string;
  markets?: string[];
  bookmakers?: string[];
  includeInPlay?: boolean;
}) {
  const markets = options.markets?.length ? options.markets : DEFAULT_MARKETS;
  const bookmakers = options.bookmakers?.length ? options.bookmakers.join(',') : undefined;

  return fetchJson<OddsEvent[]>(`/sports/${options.sportKey}/odds`, {
    regions: bookmakers ? undefined : DEFAULT_REGION,
    bookmakers,
    markets: markets.join(','),
    oddsFormat: 'decimal',
    dateFormat: 'iso',
    includeLinks: 'true',
    includeSids: 'true',
  }).then((events) => {
    if (options.includeInPlay) return events;
    return events.filter((event) => new Date(event.commence_time).getTime() > Date.now());
  });
}

export async function fetchEventsForSport(options: {
  sportKey: string;
  includeInPlay?: boolean;
  maxHoursAhead?: number;
  maxEvents?: number;
}) {
  const events = await fetchJson<OddsEventSummary[]>(`/sports/${options.sportKey}/events`, {
    dateFormat: 'iso',
  });

  const now = Date.now();
  const maxAheadMs = Math.max(options.maxHoursAhead ?? 72, 1) * 60 * 60 * 1000;

  return events
    .filter((event) => {
      const commenceMs = new Date(event.commence_time).getTime();
      if (!options.includeInPlay && commenceMs <= now) return false;
      return commenceMs <= now + maxAheadMs;
    })
    .sort((a, b) => new Date(a.commence_time).getTime() - new Date(b.commence_time).getTime())
    .slice(0, options.maxEvents ?? DEFAULT_MAX_EVENTS_PER_SPORT);
}

export async function fetchEventOdds(options: {
  sportKey: string;
  eventId: string;
  markets: string[];
  bookmakers?: string[];
}) {
  const bookmakers = options.bookmakers?.length ? options.bookmakers.join(',') : undefined;

  return fetchJson<OddsEvent>(`/sports/${options.sportKey}/events/${options.eventId}/odds`, {
    regions: bookmakers ? undefined : DEFAULT_REGION,
    bookmakers,
    markets: options.markets.join(','),
    oddsFormat: 'decimal',
    dateFormat: 'iso',
    includeLinks: 'true',
    includeSids: 'true',
  });
}

export function estimateBookmakerRegionCount(bookmakersCount: number) {
  return Math.max(1, Math.ceil(Math.max(bookmakersCount, 1) / 10));
}

export function estimateCreditCost(units: number, marketsCount: number, bookmakersCount: number) {
  return units * marketsCount * estimateBookmakerRegionCount(bookmakersCount);
}

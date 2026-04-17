import { NextRequest, NextResponse } from 'next/server';

import {
  AU_BOOKMAKERS,
  DEFAULT_DEEP_MARKETS,
  DEFAULT_MARKETS,
  DEFAULT_MAX_EVENTS_PER_SPORT,
  DEFAULT_MAX_HOURS_AHEAD,
  DEFAULT_SPORT_KEYS,
} from '@/lib/constants';
import { findArbitrageOpportunities, findMiddleOpportunities } from '@/lib/arb';
import {
  estimateCreditCost,
  fetchEventOdds,
  fetchEventsForSport,
  fetchFeaturedOddsForSport,
} from '@/lib/odds-api';
import type { OddsEvent, ScanRequest, ScanResponse } from '@/lib/types';
import { unique } from '@/lib/utils';

function parseEnvNumber(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Partial<ScanRequest>;

    const sports = body.sports?.length ? body.sports : DEFAULT_SPORT_KEYS;
    const markets = body.markets?.length ? body.markets : DEFAULT_MARKETS;
    const deepMarkets = body.deepMarkets?.length ? body.deepMarkets : [];
    const bankroll = Math.max(body.bankroll ?? parseEnvNumber(process.env.DEFAULT_BANKROLL, 1000), 10);
    const minEdgePercent = Math.max(body.minEdgePercent ?? parseEnvNumber(process.env.DEFAULT_MIN_EDGE_PCT, 0.75), 0);
    const requestedBooks = body.bookmakers?.length
      ? body.bookmakers
      : (process.env.DEFAULT_BOOKMAKERS || AU_BOOKMAKERS.map((item) => item.key).join(','))
          .split(',')
          .filter(Boolean);
    const includeInPlay = Boolean(body.includeInPlay && process.env.ENABLE_IN_PLAY === 'true');
    const maxEventsPerSport = Math.max(body.maxEventsPerSport ?? DEFAULT_MAX_EVENTS_PER_SPORT, 1);
    const maxHoursAhead = Math.max(body.maxHoursAhead ?? DEFAULT_MAX_HOURS_AHEAD, 1);
    const includeMiddles = Boolean(body.includeMiddles);
    const mode = deepMarkets.length ? 'deep' : 'featured';

    const warnings: string[] = [];
    let events: OddsEvent[] = [];
    let estimatedUnits = sports.length;
    const allMarkets = unique([...markets, ...deepMarkets]);

    if (mode === 'deep') {
      const eventSummaries = await Promise.all(
        sports.map((sportKey) =>
          fetchEventsForSport({
            sportKey,
            includeInPlay,
            maxEvents: maxEventsPerSport,
            maxHoursAhead,
          }).catch((error) => {
            warnings.push(`${sportKey}: ${error instanceof Error ? error.message : 'Unable to load events'}`);
            return [];
          }),
        ),
      ).then((batches) => batches.flat());

      estimatedUnits = eventSummaries.length;

      const results = await Promise.all(
        eventSummaries.map((event) =>
          fetchEventOdds({
            sportKey: event.sport_key,
            eventId: event.id,
            markets: allMarkets,
            bookmakers: requestedBooks,
          }).catch((error) => ({ __error: `${event.sport_key}/${event.id}: ${error instanceof Error ? error.message : 'Unknown error'}` })),
        ),
      );

      results.forEach((result) => {
        if ('__error' in result) warnings.push(result.__error);
        else events.push(result);
      });
    } else {
      const results = await Promise.all(
        sports.map((sportKey) =>
          fetchFeaturedOddsForSport({
            sportKey,
            markets,
            bookmakers: requestedBooks,
            includeInPlay,
          }).catch((error) => ({ __error: `${sportKey}: ${error instanceof Error ? error.message : 'Unknown error'}` })),
        ),
      );

      results.forEach((result) => {
        if (Array.isArray(result)) events.push(...result);
        else warnings.push(result.__error);
      });
    }

    const opportunities = findArbitrageOpportunities(events, bankroll, minEdgePercent);
    const middles = includeMiddles ? findMiddleOpportunities(events, bankroll) : [];
    const scannedBooks = new Set(events.flatMap((event) => event.bookmakers.map((bookmaker) => bookmaker.key))).size;

    const payload: ScanResponse = {
      ok: true,
      mode,
      fetchedSports: sports,
      requestSummary: {
        sports,
        markets,
        deepMarkets: deepMarkets.length ? deepMarkets : DEFAULT_DEEP_MARKETS.filter((market) => allMarkets.includes(market)),
        bookmakers: requestedBooks,
        bankroll,
        minEdgePercent,
        includeInPlay,
        maxEventsPerSport,
        maxHoursAhead,
        includeMiddles,
      },
      opportunities,
      middles,
      meta: {
        scannedEvents: events.length,
        scannedBooks,
        estimatedCreditCost: estimateCreditCost(estimatedUnits, allMarkets.length || markets.length, requestedBooks.length || 10),
        generatedAt: new Date().toISOString(),
      },
      warnings,
    };

    return NextResponse.json(payload);
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        mode: 'featured',
        fetchedSports: [],
        requestSummary: {
          sports: [],
          markets: [],
          deepMarkets: [],
          bookmakers: [],
          bankroll: 0,
          minEdgePercent: 0,
          includeInPlay: false,
          maxEventsPerSport: DEFAULT_MAX_EVENTS_PER_SPORT,
          maxHoursAhead: DEFAULT_MAX_HOURS_AHEAD,
          includeMiddles: false,
        },
        opportunities: [],
        middles: [],
        meta: {
          scannedEvents: 0,
          scannedBooks: 0,
          estimatedCreditCost: 0,
          generatedAt: new Date().toISOString(),
        },
        warnings: [],
        error: error instanceof Error ? error.message : 'Unknown error',
      } satisfies ScanResponse,
      { status: 500 },
    );
  }
}

import {
  DEFAULT_DEEP_MARKETS,
  DEFAULT_MARKETS,
  DEFAULT_MAX_EVENTS_PER_SPORT,
  DEFAULT_MAX_HOURS_AHEAD,
  DEFAULT_SPORT_KEYS,
} from '../../lib/constants';
import { findArbitrageOpportunities, findMiddleOpportunities } from '../../lib/arb';
import { fetchEventOdds, fetchEventsForSport, fetchFeaturedOddsForSport } from '../../lib/odds-api';
import { unique } from '../../lib/utils';

export default async function scheduledScan() {
  const webhook = process.env.ALERT_WEBHOOK_URL;
  if (!webhook) {
    return new Response(JSON.stringify({ ok: true, message: 'No ALERT_WEBHOOK_URL configured.' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }

  const sportsbookList = (process.env.DEFAULT_BOOKMAKERS || '').split(',').filter(Boolean);
  const bankroll = Number(process.env.DEFAULT_BANKROLL || 1000);
  const minEdgePercent = Number(process.env.ALERT_MIN_EDGE_PCT || process.env.DEFAULT_MIN_EDGE_PCT || 1.5);
  const includeMiddles = process.env.ALERT_INCLUDE_MIDDLES === 'true';
  const mode = process.env.ALERT_SCAN_MODE === 'deep' ? 'deep' : 'featured';

  let events = [] as Awaited<ReturnType<typeof fetchFeaturedOddsForSport>>;

  if (mode === 'deep') {
    const markets = unique([...DEFAULT_MARKETS, ...DEFAULT_DEEP_MARKETS]);
    const eventSummaries = await Promise.all(
      DEFAULT_SPORT_KEYS.map((sportKey) =>
        fetchEventsForSport({
          sportKey,
          maxEvents: Number(process.env.ALERT_MAX_EVENTS_PER_SPORT || DEFAULT_MAX_EVENTS_PER_SPORT),
          maxHoursAhead: Number(process.env.ALERT_MAX_HOURS_AHEAD || DEFAULT_MAX_HOURS_AHEAD),
        }).catch(() => []),
      ),
    ).then((batches) => batches.flat());

    events = await Promise.all(
      eventSummaries.map((event) =>
        fetchEventOdds({
          sportKey: event.sport_key,
          eventId: event.id,
          markets,
          bookmakers: sportsbookList,
        }).catch(() => null),
      ),
    ).then((items) => items.filter(Boolean) as NonNullable<typeof items[number]>[]);
  } else {
    events = await Promise.all(
      DEFAULT_SPORT_KEYS.map((sportKey) =>
        fetchFeaturedOddsForSport({
          sportKey,
          markets: DEFAULT_MARKETS,
          bookmakers: sportsbookList,
        }).catch(() => []),
      ),
    ).then((batches) => batches.flat());
  }

  const opportunities = findArbitrageOpportunities(events, bankroll, minEdgePercent).slice(0, 8);
  const middles = includeMiddles ? findMiddleOpportunities(events, bankroll).slice(0, 6) : [];

  if (!opportunities.length && !middles.length) {
    return new Response(JSON.stringify({ ok: true, message: 'No alert candidates above thresholds.' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }

  const arbText = opportunities
    .map((item, index) => {
      const legs = item.selections
        .map((selection) => `${selection.label} @ ${selection.bookmakerTitle} ${selection.odds} | stake ${selection.stake}`)
        .join(' | ');
      return `${index + 1}. ARB | ${item.eventLabel} | ${item.marketLabel}${item.lineKey ? ` (${item.lineKey})` : ''} | edge ${item.edgePercent}% | profit ${item.estimatedProfit} | ${legs}`;
    })
    .join('\n');

  const middleText = middles
    .map((item, index) => {
      const legs = item.selections
        .map((selection) => `${selection.label} @ ${selection.bookmakerTitle} ${selection.odds} | stake ${selection.stake}`)
        .join(' | ');
      return `${index + 1}. MIDDLE | ${item.eventLabel} | ${item.marketLabel} | band ${item.middleBandLabel} | best ${item.bestCaseProfit} | worst ${item.worstCaseLoss} | ${legs}`;
    })
    .join('\n');

  await fetch(webhook, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      text: ['ArbScout AU alerts', arbText, middleText].filter(Boolean).join('\n\n'),
      opportunities,
      middles,
    }),
  });

  return new Response(JSON.stringify({ ok: true, sentArbs: opportunities.length, sentMiddles: middles.length }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

export const config = {
  schedule: '*/10 * * * *',
};

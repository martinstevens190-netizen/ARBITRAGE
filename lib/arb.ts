import {
  NAMED_MARKETS,
  SPREAD_MARKETS,
  TOTAL_MARKETS,
} from '@/lib/constants';
import type {
  ArbitrageOpportunity,
  ArbSelection,
  MiddleOpportunity,
  MiddleSelection,
  OddsBookmaker,
  OddsEvent,
  OddsMarket,
  OddsOutcome,
} from '@/lib/types';
import {
  eventLabel,
  formatLineValue,
  marketLabelFromKey,
  middleBandLabel,
  round,
} from '@/lib/utils';

type MarketEntry = {
  bookmaker: OddsBookmaker;
  market: OddsMarket;
  outcome: OddsOutcome;
};

function descriptorOf(outcome: OddsOutcome) {
  return outcome.description?.trim() || '';
}

function toSelection(item: MarketEntry, stake: number) {
  const estimatedReturn = stake * item.outcome.price;

  return {
    label:
      item.outcome.point === undefined
        ? item.outcome.name
        : `${item.outcome.name} (${item.outcome.point > 0 ? '+' : ''}${formatLineValue(item.outcome.point)})`,
    bookmakerKey: item.bookmaker.key,
    bookmakerTitle: item.bookmaker.title,
    odds: round(item.outcome.price, 4),
    stake: round(stake, 2),
    impliedProbability: round((1 / item.outcome.price) * 100, 2),
    estimatedReturn: round(estimatedReturn, 2),
    point: item.outcome.point,
    description: item.outcome.description,
    link: item.outcome.link || item.market.link || item.bookmaker.link,
  };
}

function equalReturnStakes(bankroll: number, firstOdds: number, secondOdds: number) {
  const totalImplied = 1 / firstOdds + 1 / secondOdds;
  const firstStake = (bankroll * (1 / firstOdds)) / totalImplied;
  const secondStake = bankroll - firstStake;
  const firstReturn = firstStake * firstOdds;
  const secondReturn = secondStake * secondOdds;

  return {
    firstStake,
    secondStake,
    firstReturn,
    secondReturn,
    totalImplied,
  };
}

function bestByPrice(entries: MarketEntry[]) {
  return entries
    .filter((item) => Number.isFinite(item.outcome.price) && item.outcome.price > 1)
    .sort((a, b) => b.outcome.price - a.outcome.price)[0];
}

function collectByOutcomeName(entries: MarketEntry[]) {
  return entries.reduce<Record<string, MarketEntry[]>>((acc, item) => {
    acc[item.outcome.name] ||= [];
    acc[item.outcome.name].push(item);
    return acc;
  }, {});
}

function bestSelectionsForNamedOutcomes(input: {
  groups: Record<string, MarketEntry[]>;
  bankroll: number;
  minEdgePercent: number;
  event: OddsEvent;
  marketKey: string;
  descriptor?: string;
  lineKey?: string;
  notes?: string[];
}) {
  const names = Object.keys(input.groups);
  if (names.length < 2) return null;

  const best = names.map((name) => bestByPrice(input.groups[name])).filter(Boolean) as MarketEntry[];
  if (best.length !== names.length) return null;

  const totalImpliedProbability = best.reduce((sum, item) => sum + 1 / item.outcome.price, 0);
  if (totalImpliedProbability >= 1) return null;

  const edgePercent = (1 - totalImpliedProbability) * 100;
  if (edgePercent < input.minEdgePercent) return null;

  const selections: ArbSelection[] = best.map((item) => {
    const stake = (input.bankroll * (1 / item.outcome.price)) / totalImpliedProbability;
    return toSelection(item, stake);
  });

  const expectedPayout = selections[0]?.estimatedReturn ?? 0;

  return {
    eventId: input.event.id,
    sportKey: input.event.sport_key,
    sportTitle: input.event.sport_title,
    eventLabel: eventLabel(input.event.home_team, input.event.away_team),
    commenceTime: input.event.commence_time,
    marketKey: input.marketKey,
    marketLabel: `${marketLabelFromKey(input.marketKey)} arbitrage`,
    lineKey: input.lineKey,
    descriptor: input.descriptor || undefined,
    outcomesCount: selections.length,
    totalImpliedProbability: round(totalImpliedProbability, 6),
    edgePercent: round(edgePercent, 2),
    estimatedProfit: round(expectedPayout - input.bankroll, 2),
    bankroll: round(input.bankroll, 2),
    selections,
    notes: input.notes || [],
  } satisfies ArbitrageOpportunity;
}

function scanNamedMarkets(event: OddsEvent, bankroll: number, minEdgePercent: number) {
  const grouped: Record<string, MarketEntry[]> = {};

  event.bookmakers.forEach((bookmaker) => {
    bookmaker.markets.forEach((market) => {
      if (!NAMED_MARKETS.has(market.key)) return;
      market.outcomes.forEach((outcome) => {
        const groupKey = `${market.key}||${descriptorOf(outcome)}`;
        grouped[groupKey] ||= [];
        grouped[groupKey].push({ bookmaker, market, outcome });
      });
    });
  });

  return Object.entries(grouped)
    .map(([groupKey, entries]) => {
      const [marketKey, descriptor] = groupKey.split('||');
      return bestSelectionsForNamedOutcomes({
        groups: collectByOutcomeName(entries),
        bankroll,
        minEdgePercent,
        event,
        marketKey,
        descriptor: descriptor || undefined,
        notes: descriptor ? [`Scoped to ${descriptor}.`] : [],
      });
    })
    .filter(Boolean) as ArbitrageOpportunity[];
}

function scanTotalsMarkets(event: OddsEvent, bankroll: number, minEdgePercent: number) {
  const lineGroups: Record<string, MarketEntry[]> = {};

  event.bookmakers.forEach((bookmaker) => {
    bookmaker.markets.forEach((market) => {
      if (!TOTAL_MARKETS.has(market.key)) return;
      market.outcomes.forEach((outcome) => {
        if (typeof outcome.point !== 'number') return;
        const descriptor = descriptorOf(outcome);
        const lineKey = `${market.key}||${descriptor}||${String(outcome.point)}`;
        lineGroups[lineKey] ||= [];
        lineGroups[lineKey].push({ bookmaker, market, outcome });
      });
    });
  });

  return Object.entries(lineGroups)
    .map(([groupKey, entries]) => {
      const [marketKey, descriptor, point] = groupKey.split('||');
      return bestSelectionsForNamedOutcomes({
        groups: collectByOutcomeName(entries),
        bankroll,
        minEdgePercent,
        event,
        marketKey,
        descriptor: descriptor || undefined,
        lineKey: point,
        notes: ['Compared on the exact same totals line only.'],
      });
    })
    .filter(Boolean) as ArbitrageOpportunity[];
}

function scanSpreadMarkets(event: OddsEvent, bankroll: number, minEdgePercent: number) {
  if (!event.home_team || !event.away_team) return [];

  const lineGroups: Record<string, MarketEntry[]> = {};

  event.bookmakers.forEach((bookmaker) => {
    bookmaker.markets.forEach((market) => {
      if (!SPREAD_MARKETS.has(market.key)) return;

      const homeOutcome = market.outcomes.find((outcome) => outcome.name === event.home_team);
      const awayOutcome = market.outcomes.find((outcome) => outcome.name === event.away_team);
      if (!homeOutcome || !awayOutcome) return;
      if (typeof homeOutcome.point !== 'number' || typeof awayOutcome.point !== 'number') return;
      if (round(homeOutcome.point + awayOutcome.point, 4) !== 0) return;

      const descriptor = descriptorOf(homeOutcome) || descriptorOf(awayOutcome);
      const lineKey = `${market.key}||${descriptor}||${String(homeOutcome.point)}`;
      lineGroups[lineKey] ||= [];
      lineGroups[lineKey].push({ bookmaker, market, outcome: homeOutcome });
      lineGroups[lineKey].push({ bookmaker, market, outcome: awayOutcome });
    });
  });

  return Object.entries(lineGroups)
    .map(([groupKey, entries]) => {
      const [marketKey, descriptor, point] = groupKey.split('||');
      return bestSelectionsForNamedOutcomes({
        groups: collectByOutcomeName(entries),
        bankroll,
        minEdgePercent,
        event,
        marketKey,
        descriptor: descriptor || undefined,
        lineKey: point,
        notes: ['Compared on the same spread orientation only.'],
      });
    })
    .filter(Boolean) as ArbitrageOpportunity[];
}

function bestMarketLineMap(entries: MarketEntry[], wantedName: string) {
  const map = new Map<number, MarketEntry>();

  entries.forEach((entry) => {
    if (entry.outcome.name !== wantedName || typeof entry.outcome.point !== 'number') return;
    const point = entry.outcome.point;
    const current = map.get(point);
    if (!current || current.outcome.price < entry.outcome.price) {
      map.set(point, entry);
    }
  });

  return map;
}

function buildMiddle(input: {
  event: OddsEvent;
  marketKey: string;
  descriptor?: string;
  bankroll: number;
  first: MarketEntry;
  second: MarketEntry;
  minExclusive: number;
  maxExclusive: number;
  notes: string[];
}) {
  if (input.first.bookmaker.key === input.second.bookmaker.key) return null;
  if (!Number.isFinite(input.first.outcome.price) || !Number.isFinite(input.second.outcome.price)) return null;
  if (input.first.outcome.price <= 1 || input.second.outcome.price <= 1) return null;
  if (input.maxExclusive <= input.minExclusive) return null;

  const split = equalReturnStakes(input.bankroll, input.first.outcome.price, input.second.outcome.price);
  const worstCaseProfit = Math.min(split.firstReturn, split.secondReturn) - input.bankroll;
  const bestCaseProfit = split.firstReturn + split.secondReturn - input.bankroll;

  const selections: MiddleSelection[] = [
    toSelection(input.first, split.firstStake),
    toSelection(input.second, split.secondStake),
  ];

  return {
    eventId: input.event.id,
    sportKey: input.event.sport_key,
    sportTitle: input.event.sport_title,
    eventLabel: eventLabel(input.event.home_team, input.event.away_team),
    commenceTime: input.event.commence_time,
    marketKey: input.marketKey,
    marketLabel: `${marketLabelFromKey(input.marketKey)} middle`,
    descriptor: input.descriptor || undefined,
    width: round(input.maxExclusive - input.minExclusive, 2),
    middleBand: {
      minExclusive: round(input.minExclusive, 2),
      maxExclusive: round(input.maxExclusive, 2),
    },
    middleBandLabel: middleBandLabel(input.minExclusive, input.maxExclusive),
    worstCaseLoss: round(Math.max(0, -worstCaseProfit), 2),
    bestCaseProfit: round(bestCaseProfit, 2),
    bankroll: round(input.bankroll, 2),
    selections,
    notes: input.notes,
  } satisfies MiddleOpportunity;
}

function scanTotalsMiddles(event: OddsEvent, bankroll: number) {
  const scopedEntries: Record<string, MarketEntry[]> = {};

  event.bookmakers.forEach((bookmaker) => {
    bookmaker.markets.forEach((market) => {
      if (!TOTAL_MARKETS.has(market.key)) return;
      market.outcomes.forEach((outcome) => {
        if (typeof outcome.point !== 'number') return;
        const descriptor = descriptorOf(outcome);
        const scope = `${market.key}||${descriptor}`;
        scopedEntries[scope] ||= [];
        scopedEntries[scope].push({ bookmaker, market, outcome });
      });
    });
  });

  const middles: MiddleOpportunity[] = [];

  Object.entries(scopedEntries).forEach(([scope, entries]) => {
    const [marketKey, descriptor] = scope.split('||');
    const overMap = bestMarketLineMap(entries, 'Over');
    const underMap = bestMarketLineMap(entries, 'Under');
    const overLines = [...overMap.keys()].sort((a, b) => a - b);
    const underLines = [...underMap.keys()].sort((a, b) => a - b);

    overLines.forEach((overLine) => {
      underLines.forEach((underLine) => {
        if (underLine <= overLine) return;
        const middle = buildMiddle({
          event,
          marketKey,
          descriptor: descriptor || undefined,
          bankroll,
          first: overMap.get(overLine)!,
          second: underMap.get(underLine)!,
          minExclusive: overLine,
          maxExclusive: underLine,
          notes: ['Both bets win if the final total lands inside the displayed band.'],
        });
        if (middle) middles.push(middle);
      });
    });
  });

  return middles;
}

function scanSpreadMiddles(event: OddsEvent, bankroll: number) {
  if (!event.home_team || !event.away_team) return [];

  const scopedEntries: Record<string, MarketEntry[]> = {};

  event.bookmakers.forEach((bookmaker) => {
    bookmaker.markets.forEach((market) => {
      if (!SPREAD_MARKETS.has(market.key)) return;
      market.outcomes.forEach((outcome) => {
        if (typeof outcome.point !== 'number') return;
        const descriptor = descriptorOf(outcome);
        const scope = `${market.key}||${descriptor}`;
        scopedEntries[scope] ||= [];
        scopedEntries[scope].push({ bookmaker, market, outcome });
      });
    });
  });

  const middles: MiddleOpportunity[] = [];

  Object.entries(scopedEntries).forEach(([scope, entries]) => {
    const [marketKey, descriptor] = scope.split('||');
    const homeMap = bestMarketLineMap(entries, event.home_team!);
    const awayMap = bestMarketLineMap(entries, event.away_team!);

    [...homeMap.keys()].forEach((homePoint) => {
      [...awayMap.keys()].forEach((awayPoint) => {
        const minExclusive = -homePoint;
        const maxExclusive = awayPoint;
        if (maxExclusive <= minExclusive) return;

        const middle = buildMiddle({
          event,
          marketKey,
          descriptor: descriptor || undefined,
          bankroll,
          first: homeMap.get(homePoint)!,
          second: awayMap.get(awayPoint)!,
          minExclusive,
          maxExclusive,
          notes: ['Band is expressed as the home-team winning margin.', 'Both bets win if the result lands inside that margin band.'],
        });

        if (middle) middles.push(middle);
      });
    });
  });

  return middles;
}

export function findArbitrageOpportunities(events: OddsEvent[], bankroll: number, minEdgePercent: number) {
  return events
    .flatMap((event) => [
      ...scanNamedMarkets(event, bankroll, minEdgePercent),
      ...scanSpreadMarkets(event, bankroll, minEdgePercent),
      ...scanTotalsMarkets(event, bankroll, minEdgePercent),
    ])
    .sort((a, b) => {
      if (b.edgePercent !== a.edgePercent) return b.edgePercent - a.edgePercent;
      return new Date(a.commenceTime).getTime() - new Date(b.commenceTime).getTime();
    });
}

export function findMiddleOpportunities(events: OddsEvent[], bankroll: number) {
  return events
    .flatMap((event) => [...scanTotalsMiddles(event, bankroll), ...scanSpreadMiddles(event, bankroll)])
    .sort((a, b) => {
      if (b.bestCaseProfit !== a.bestCaseProfit) return b.bestCaseProfit - a.bestCaseProfit;
      if (b.width !== a.width) return b.width - a.width;
      return a.worstCaseLoss - b.worstCaseLoss;
    });
}

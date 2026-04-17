export type OddsOutcome = {
  name: string;
  price: number;
  point?: number;
  description?: string;
  link?: string;
  sid?: string;
  multiplier?: number;
};

export type OddsMarket = {
  key: string;
  last_update?: string;
  outcomes: OddsOutcome[];
  link?: string;
};

export type OddsBookmaker = {
  key: string;
  title: string;
  last_update?: string;
  markets: OddsMarket[];
  link?: string;
};

export type OddsEvent = {
  id: string;
  sport_key: string;
  sport_title: string;
  commence_time: string;
  home_team?: string;
  away_team?: string;
  bookmakers: OddsBookmaker[];
};

export type OddsEventSummary = {
  id: string;
  sport_key: string;
  sport_title: string;
  commence_time: string;
  home_team?: string;
  away_team?: string;
};

export type SportSummary = {
  key: string;
  group: string;
  title: string;
  description?: string;
  active?: boolean;
  has_outrights?: boolean;
};

export type ArbSelection = {
  label: string;
  bookmakerKey: string;
  bookmakerTitle: string;
  odds: number;
  stake: number;
  impliedProbability: number;
  estimatedReturn: number;
  point?: number;
  description?: string;
  link?: string;
};

export type ArbitrageOpportunity = {
  eventId: string;
  sportKey: string;
  sportTitle: string;
  eventLabel: string;
  commenceTime: string;
  marketKey: string;
  marketLabel: string;
  lineKey?: string;
  descriptor?: string;
  outcomesCount: number;
  totalImpliedProbability: number;
  edgePercent: number;
  estimatedProfit: number;
  bankroll: number;
  selections: ArbSelection[];
  notes: string[];
};

export type MiddleSelection = {
  label: string;
  bookmakerKey: string;
  bookmakerTitle: string;
  odds: number;
  stake: number;
  point?: number;
  description?: string;
  impliedProbability: number;
  estimatedReturn: number;
  link?: string;
};

export type MiddleOpportunity = {
  eventId: string;
  sportKey: string;
  sportTitle: string;
  eventLabel: string;
  commenceTime: string;
  marketKey: string;
  marketLabel: string;
  descriptor?: string;
  width: number;
  middleBand: {
    minExclusive: number;
    maxExclusive: number;
  };
  middleBandLabel: string;
  worstCaseLoss: number;
  bestCaseProfit: number;
  bankroll: number;
  selections: MiddleSelection[];
  notes: string[];
};

export type ScanRequest = {
  sports: string[];
  markets: string[];
  deepMarkets?: string[];
  bookmakers?: string[];
  bankroll?: number;
  minEdgePercent?: number;
  includeInPlay?: boolean;
  maxEventsPerSport?: number;
  maxHoursAhead?: number;
  includeMiddles?: boolean;
};

export type ScanResponse = {
  ok: boolean;
  mode: 'featured' | 'deep';
  fetchedSports: string[];
  requestSummary: {
    sports: string[];
    markets: string[];
    deepMarkets: string[];
    bookmakers: string[];
    bankroll: number;
    minEdgePercent: number;
    includeInPlay: boolean;
    maxEventsPerSport: number;
    maxHoursAhead: number;
    includeMiddles: boolean;
  };
  opportunities: ArbitrageOpportunity[];
  middles: MiddleOpportunity[];
  meta: {
    scannedEvents: number;
    scannedBooks: number;
    estimatedCreditCost: number;
    generatedAt: string;
  };
  warnings: string[];
  error?: string;
};

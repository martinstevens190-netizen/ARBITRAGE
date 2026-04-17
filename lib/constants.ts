export const DEFAULT_REGION = 'au';
export const MELBOURNE_TIMEZONE = 'Australia/Melbourne';

export const AU_BOOKMAKERS = [
  { key: 'betfair_ex_au', title: 'Betfair Exchange AU' },
  { key: 'betr_au', title: 'Betr' },
  { key: 'betright', title: 'Bet Right' },
  { key: 'bet365_au', title: 'bet365 AU' },
  { key: 'dabble_au', title: 'Dabble AU' },
  { key: 'ladbrokes_au', title: 'Ladbrokes' },
  { key: 'neds', title: 'Neds' },
  { key: 'playup', title: 'PlayUp' },
  { key: 'pointsbetau', title: 'PointsBet AU' },
  { key: 'sportsbet', title: 'Sportsbet' },
  { key: 'tab', title: 'TAB' },
  { key: 'tabtouch', title: 'TABtouch' },
  { key: 'unibet', title: 'Unibet' },
] as const;

export const DEFAULT_MARKETS = ['h2h', 'spreads', 'totals'];
export const DEFAULT_DEEP_MARKETS = ['alternate_spreads', 'alternate_totals', 'team_totals', 'alternate_team_totals'];
export const DEFAULT_MAX_EVENTS_PER_SPORT = 8;
export const DEFAULT_MAX_HOURS_AHEAD = 48;

export const FEATURED_MARKETS = new Set(['h2h', 'spreads', 'totals', 'outrights']);
export const SPREAD_MARKETS = new Set(['spreads', 'alternate_spreads', 'spreads_h1', 'spreads_q1']);
export const TOTAL_MARKETS = new Set([
  'totals',
  'alternate_totals',
  'team_totals',
  'alternate_team_totals',
  'totals_h1',
  'totals_q1',
]);
export const NAMED_MARKETS = new Set(['h2h', 'h2h_3_way', 'btts', 'draw_no_bet', 'outrights', 'h2h_h1', 'h2h_q1']);

export const DEEP_MARKET_OPTIONS = [
  { key: 'alternate_spreads', label: 'Alternate spreads' },
  { key: 'alternate_totals', label: 'Alternate totals' },
  { key: 'team_totals', label: 'Team totals' },
  { key: 'alternate_team_totals', label: 'Alternate team totals' },
  { key: 'h2h_3_way', label: '3-way result' },
  { key: 'draw_no_bet', label: 'Draw no bet' },
  { key: 'btts', label: 'Both teams to score' },
  { key: 'h2h_h1', label: '1st half result' },
  { key: 'spreads_h1', label: '1st half spreads' },
  { key: 'totals_h1', label: '1st half totals' },
  { key: 'h2h_q1', label: '1st quarter result' },
  { key: 'spreads_q1', label: '1st quarter spreads' },
  { key: 'totals_q1', label: '1st quarter totals' },
] as const;

export const DEFAULT_SPORT_KEYS = [
  'aussierules_afl',
  'rugbyleague_nrl',
  'soccer_australia_aleague',
  'soccer_epl',
  'soccer_uefa_champs_league',
  'basketball_euroleague',
  'tennis_atp_french_open',
  'tennis_wta_french_open',
  'cricket_ipl',
  'mma_mixed_martial_arts',
];

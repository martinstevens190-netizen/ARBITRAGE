import { MELBOURNE_TIMEZONE } from './constants';

export function formatMelbourneTime(value: string) {
  const date = new Date(value);
  return new Intl.DateTimeFormat('en-AU', {
    timeZone: MELBOURNE_TIMEZONE,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-AU', {
    style: 'currency',
    currency: 'AUD',
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatPercent(value: number) {
  return `${value.toFixed(2)}%`;
}

export function round(value: number, digits = 2) {
  const power = 10 ** digits;
  return Math.round(value * power) / power;
}

export function clampNumber(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

export function eventLabel(home?: string, away?: string) {
  if (home && away) return `${away} @ ${home}`;
  return home || away || 'Unknown event';
}

export function unique<T>(items: T[]) {
  return Array.from(new Set(items));
}

export function toKey(input: string | number | undefined) {
  return String(input ?? '');
}

export function titleCaseFromKey(input: string) {
  return input
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function marketLabelFromKey(input: string) {
  const labels: Record<string, string> = {
    h2h: 'Match winner',
    h2h_3_way: '3-way result',
    spreads: 'Spreads',
    alternate_spreads: 'Alternate spreads',
    totals: 'Totals',
    alternate_totals: 'Alternate totals',
    team_totals: 'Team totals',
    alternate_team_totals: 'Alternate team totals',
    btts: 'Both teams to score',
    draw_no_bet: 'Draw no bet',
    outrights: 'Outrights',
    h2h_h1: '1st half result',
    spreads_h1: '1st half spreads',
    totals_h1: '1st half totals',
    h2h_q1: '1st quarter result',
    spreads_q1: '1st quarter spreads',
    totals_q1: '1st quarter totals',
  };

  return labels[input] || titleCaseFromKey(input);
}

export function formatLineValue(value?: number) {
  if (typeof value !== 'number') return '';
  return Number.isInteger(value) ? `${value}` : `${value}`;
}

export function middleBandLabel(minExclusive: number, maxExclusive: number) {
  const lowerWhole = Number.isInteger(minExclusive);
  const upperWhole = Number.isInteger(maxExclusive);

  if (!lowerWhole && !upperWhole) {
    const lower = Math.ceil(minExclusive);
    const upper = Math.floor(maxExclusive);
    if (lower <= upper) return `${lower} to ${upper}`;
  }

  return `>${formatLineValue(minExclusive)} and <${formatLineValue(maxExclusive)}`;
}

export function hoursFromNow(isoTime: string) {
  return (new Date(isoTime).getTime() - Date.now()) / (1000 * 60 * 60);
}

# ArbScout AU — Netlify-ready phase 2

A Netlify-ready Next.js 16 app for scanning arbitrage and middle opportunities across major Australian bookmakers.

## Included in this build

- featured-market scan mode for `h2h`, `spreads`, `totals`, `outrights`
- deep scan mode using event-level odds requests for extra markets
- middle detection for totals and spreads
- bankroll-based stake splitting
- Melbourne-time display
- local saved presets in the browser
- scheduled Netlify alert hook

## Folder highlights

- `app/api/scan/route.ts` — main scan API route
- `app/api/sports/route.ts` — active sports loader
- `components/ScannerApp.tsx` — full UI
- `lib/arb.ts` — arbitrage + middle engine
- `lib/odds-api.ts` — odds feed client
- `netlify/functions/scheduled-scan.ts` — scheduled alerts

## Quick start

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000` and add your `ODDS_API_KEY`.

## Environment variables

```bash
ODDS_API_KEY=...
ODDS_API_BASE_URL=https://api.the-odds-api.com/v4
DEFAULT_BANKROLL=1000
DEFAULT_MIN_EDGE_PCT=0.75
DEFAULT_BOOKMAKERS=sportsbet,tab,neds,ladbrokes_au,pointsbetau,betfair_ex_au,betr_au,betright,playup,tabtouch,unibet,dabble_au,bet365_au
ENABLE_IN_PLAY=false
ALERT_WEBHOOK_URL=
ALERT_MIN_EDGE_PCT=1.5
ALERT_SCAN_MODE=featured
ALERT_INCLUDE_MIDDLES=true
ALERT_MAX_EVENTS_PER_SPORT=6
ALERT_MAX_HOURS_AHEAD=36
```

## Deploy to Netlify

1. Push the project to GitHub.
2. Import the repo into Netlify.
3. Netlify should detect Next.js automatically.
4. Add your environment variables in Site settings.
5. Deploy.
6. If you want alerts, keep `netlify/functions/scheduled-scan.ts` enabled and set `ALERT_WEBHOOK_URL`.

## How phase 2 works

### Featured mode

Scans per sport and is the most quota-efficient mode. Good for routine pre-match arb sweeps.

### Deep mode

Loads upcoming events first, then requests event-level odds for the selected deep markets. This is what you use for alternate totals, alternate spreads, team totals, period markets, and similar event-specific scans.

### Middle detection

- totals middles: pairs a lower `Over` line with a higher `Under` line
- spread middles: pairs opposing team spread bets where the home-margin band leaves a middle window

Worst-case loss and best-case profit are both shown.

## Practical notes

- Keep `ENABLE_IN_PLAY=false` unless you have reviewed your exact compliance and operational setup.
- Deep mode can burn API quota quickly. Limit sports, event count, and deep markets for productive scans.
- This build is feed-driven, not scraper-driven.
- Some markets may return sparse coverage depending on sport and bookmaker.

## Next upgrades if you want them

- Supabase auth + cloud-saved alerts/watchlists
- Telegram / Discord / email notifications
- persistent scan history and hit-rate logging
- bookmaker deeplink / affiliate routing
- role-based admin dashboard
- account-limit tracker and stake caps

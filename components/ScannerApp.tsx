'use client';

import { useEffect, useMemo, useState } from 'react';

import {
  AU_BOOKMAKERS,
  DEFAULT_DEEP_MARKETS,
  DEFAULT_MARKETS,
  DEFAULT_MAX_EVENTS_PER_SPORT,
  DEFAULT_MAX_HOURS_AHEAD,
  DEFAULT_SPORT_KEYS,
  DEEP_MARKET_OPTIONS,
} from '@/lib/constants';
import type { ArbitrageOpportunity, MiddleOpportunity, ScanResponse, SportSummary } from '@/lib/types';
import { formatCurrency, formatMelbourneTime, formatPercent } from '@/lib/utils';

type SportsApiResponse = {
  ok: boolean;
  sports: SportSummary[];
  error?: string;
};

type SavedPreset = {
  id: string;
  name: string;
  mode: 'featured' | 'deep';
  selectedSports: string[];
  selectedMarkets: string[];
  selectedDeepMarkets: string[];
  selectedBooks: string[];
  bankroll: number;
  minEdgePercent: number;
  maxEventsPerSport: number;
  maxHoursAhead: number;
  includeMiddles: boolean;
};

const STORAGE_KEY = 'arb-scout-au-settings-v2';

export function ScannerApp() {
  const [sports, setSports] = useState<SportSummary[]>([]);
  const [loadingSports, setLoadingSports] = useState(true);
  const [sportsError, setSportsError] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResponse | null>(null);
  const [scanError, setScanError] = useState('');

  const [mode, setMode] = useState<'featured' | 'deep'>('featured');
  const [selectedSports, setSelectedSports] = useState<string[]>(DEFAULT_SPORT_KEYS);
  const [selectedMarkets, setSelectedMarkets] = useState<string[]>(DEFAULT_MARKETS);
  const [selectedDeepMarkets, setSelectedDeepMarkets] = useState<string[]>(DEFAULT_DEEP_MARKETS);
  const [selectedBooks, setSelectedBooks] = useState<string[]>(AU_BOOKMAKERS.map((item) => item.key));
  const [bankroll, setBankroll] = useState<number>(1000);
  const [minEdgePercent, setMinEdgePercent] = useState<number>(0.75);
  const [maxEventsPerSport, setMaxEventsPerSport] = useState<number>(DEFAULT_MAX_EVENTS_PER_SPORT);
  const [maxHoursAhead, setMaxHoursAhead] = useState<number>(DEFAULT_MAX_HOURS_AHEAD);
  const [includeMiddles, setIncludeMiddles] = useState<boolean>(true);
  const [presetName, setPresetName] = useState('');
  const [savedPresets, setSavedPresets] = useState<SavedPreset[]>([]);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return;

    try {
      const parsed = JSON.parse(saved) as Partial<SavedPreset> & { presets?: SavedPreset[] };
      if (parsed.mode === 'featured' || parsed.mode === 'deep') setMode(parsed.mode);
      if (parsed.selectedSports?.length) setSelectedSports(parsed.selectedSports);
      if (parsed.selectedMarkets?.length) setSelectedMarkets(parsed.selectedMarkets);
      if (parsed.selectedDeepMarkets?.length) setSelectedDeepMarkets(parsed.selectedDeepMarkets);
      if (parsed.selectedBooks?.length) setSelectedBooks(parsed.selectedBooks);
      if (typeof parsed.bankroll === 'number') setBankroll(parsed.bankroll);
      if (typeof parsed.minEdgePercent === 'number') setMinEdgePercent(parsed.minEdgePercent);
      if (typeof parsed.maxEventsPerSport === 'number') setMaxEventsPerSport(parsed.maxEventsPerSport);
      if (typeof parsed.maxHoursAhead === 'number') setMaxHoursAhead(parsed.maxHoursAhead);
      if (typeof parsed.includeMiddles === 'boolean') setIncludeMiddles(parsed.includeMiddles);
      if (Array.isArray(parsed.presets)) setSavedPresets(parsed.presets);
    } catch {
      // ignore malformed local state
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        mode,
        selectedSports,
        selectedMarkets,
        selectedDeepMarkets,
        selectedBooks,
        bankroll,
        minEdgePercent,
        maxEventsPerSport,
        maxHoursAhead,
        includeMiddles,
        presets: savedPresets,
      }),
    );
  }, [
    mode,
    selectedSports,
    selectedMarkets,
    selectedDeepMarkets,
    selectedBooks,
    bankroll,
    minEdgePercent,
    maxEventsPerSport,
    maxHoursAhead,
    includeMiddles,
    savedPresets,
  ]);

  useEffect(() => {
    let cancelled = false;

    const loadSports = async () => {
      setLoadingSports(true);
      setSportsError('');
      try {
        const response = await fetch('/api/sports', { cache: 'no-store' });
        const json = (await response.json()) as SportsApiResponse;
        if (cancelled) return;
        if (!json.ok) {
          setSportsError(json.error || 'Unable to load sports.');
          setSports([]);
          return;
        }
        setSports(json.sports);
      } catch (error) {
        if (!cancelled) setSportsError(error instanceof Error ? error.message : 'Unable to load sports.');
      } finally {
        if (!cancelled) setLoadingSports(false);
      }
    };

    void loadSports();
    return () => {
      cancelled = true;
    };
  }, []);

  const estimatedCredits = useMemo(() => {
    const marketCount = selectedMarkets.length + (mode === 'deep' ? selectedDeepMarkets.length : 0);
    const units = mode === 'deep' ? selectedSports.length * maxEventsPerSport : selectedSports.length;
    const regions = Math.max(1, Math.ceil(Math.max(selectedBooks.length, 1) / 10));
    return units * Math.max(marketCount, 1) * regions;
  }, [mode, selectedSports.length, selectedMarkets.length, selectedDeepMarkets.length, maxEventsPerSport, selectedBooks.length]);

  const toggleValue = (current: string[], value: string) =>
    current.includes(value) ? current.filter((item) => item !== value) : [...current, value];

  const savePreset = () => {
    const name = presetName.trim() || `Preset ${savedPresets.length + 1}`;
    const preset: SavedPreset = {
      id: `${Date.now()}`,
      name,
      mode,
      selectedSports,
      selectedMarkets,
      selectedDeepMarkets,
      selectedBooks,
      bankroll,
      minEdgePercent,
      maxEventsPerSport,
      maxHoursAhead,
      includeMiddles,
    };
    setSavedPresets((current) => [preset, ...current].slice(0, 12));
    setPresetName('');
  };

  const applyPreset = (preset: SavedPreset) => {
    setMode(preset.mode);
    setSelectedSports(preset.selectedSports);
    setSelectedMarkets(preset.selectedMarkets);
    setSelectedDeepMarkets(preset.selectedDeepMarkets);
    setSelectedBooks(preset.selectedBooks);
    setBankroll(preset.bankroll);
    setMinEdgePercent(preset.minEdgePercent);
    setMaxEventsPerSport(preset.maxEventsPerSport);
    setMaxHoursAhead(preset.maxHoursAhead);
    setIncludeMiddles(preset.includeMiddles);
  };

  const runScan = async () => {
    setScanning(true);
    setScanError('');
    try {
      const response = await fetch('/api/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sports: selectedSports,
          markets: selectedMarkets,
          deepMarkets: mode === 'deep' ? selectedDeepMarkets : [],
          bookmakers: selectedBooks,
          bankroll,
          minEdgePercent,
          includeInPlay: false,
          maxEventsPerSport,
          maxHoursAhead,
          includeMiddles,
        }),
      });

      const json = (await response.json()) as ScanResponse;
      if (!response.ok || !json.ok) throw new Error(json.error || 'The scan failed.');
      setScanResult(json);
    } catch (error) {
      setScanResult(null);
      setScanError(error instanceof Error ? error.message : 'The scan failed.');
    } finally {
      setScanning(false);
    }
  };

  return (
    <main className="page-shell">
      <section className="hero-card">
        <div>
          <p className="eyebrow">Arbitrage and middle scanner for Australia</p>
          <h1>ArbScout AU Phase 2</h1>
          <p className="hero-copy">
            Netlify-ready scanner with featured-market arbs, event-level deep scans, middle detection, bankroll splitting, and local saved presets.
          </p>
          <div className="chip-row top-chip-row">
            <ToggleChip active={mode === 'featured'} label="Featured mode" onClick={() => setMode('featured')} />
            <ToggleChip active={mode === 'deep'} label="Deep mode" onClick={() => setMode('deep')} />
            <ToggleChip active={includeMiddles} label="Include middles" onClick={() => setIncludeMiddles((current) => !current)} />
          </div>
        </div>
        <div className="hero-stat-grid">
          <StatCard label="Selected sports" value={String(selectedSports.length)} />
          <StatCard label="Selected books" value={String(selectedBooks.length)} />
          <StatCard label="Est. request credits" value={String(estimatedCredits)} />
        </div>
      </section>

      <section className="panel-grid">
        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>Scan setup</h2>
              <p>Featured mode scans per sport. Deep mode scans event by event for extra markets.</p>
            </div>
            <button className="ghost-button" onClick={() => setSelectedSports(sports.map((item) => item.key))} type="button">
              Select all sports
            </button>
          </div>

          <div className="field-grid">
            <label className="field">
              <span>Bankroll (AUD)</span>
              <input type="number" min={10} step={10} value={bankroll} onChange={(e) => setBankroll(Number(e.target.value))} />
            </label>

            <label className="field">
              <span>Minimum arb edge %</span>
              <input
                type="number"
                min={0}
                max={25}
                step={0.1}
                value={minEdgePercent}
                onChange={(e) => setMinEdgePercent(Number(e.target.value))}
              />
            </label>

            <label className="field">
              <span>Max events per sport</span>
              <input
                type="number"
                min={1}
                max={25}
                step={1}
                value={maxEventsPerSport}
                onChange={(e) => setMaxEventsPerSport(Number(e.target.value))}
              />
            </label>

            <label className="field">
              <span>Hours ahead</span>
              <input
                type="number"
                min={1}
                max={240}
                step={1}
                value={maxHoursAhead}
                onChange={(e) => setMaxHoursAhead(Number(e.target.value))}
              />
            </label>
          </div>

          <div className="selector-block">
            <div className="selector-header">
              <h3>Featured markets</h3>
              <button className="ghost-button" type="button" onClick={() => setSelectedMarkets(DEFAULT_MARKETS)}>
                Reset featured
              </button>
            </div>
            <div className="chip-row">
              {[
                { key: 'h2h', label: 'H2H / moneyline' },
                { key: 'spreads', label: 'Spreads' },
                { key: 'totals', label: 'Totals' },
                { key: 'outrights', label: 'Outrights' },
              ].map((market) => (
                <ToggleChip
                  key={market.key}
                  active={selectedMarkets.includes(market.key)}
                  label={market.label}
                  onClick={() => setSelectedMarkets(toggleValue(selectedMarkets, market.key))}
                />
              ))}
            </div>
          </div>

          {mode === 'deep' ? (
            <div className="selector-block">
              <div className="selector-header">
                <h3>Deep markets</h3>
                <button className="ghost-button" type="button" onClick={() => setSelectedDeepMarkets(DEFAULT_DEEP_MARKETS)}>
                  Reset deep
                </button>
              </div>
              <div className="chip-row">
                {DEEP_MARKET_OPTIONS.map((market) => (
                  <ToggleChip
                    key={market.key}
                    active={selectedDeepMarkets.includes(market.key)}
                    label={market.label}
                    onClick={() => setSelectedDeepMarkets(toggleValue(selectedDeepMarkets, market.key))}
                  />
                ))}
              </div>
            </div>
          ) : null}

          <div className="selector-block">
            <div className="selector-header">
              <h3>Bookmakers</h3>
              <button className="ghost-button" type="button" onClick={() => setSelectedBooks(AU_BOOKMAKERS.map((item) => item.key))}>
                All AU books
              </button>
            </div>
            <div className="checkbox-grid compact-grid">
              {AU_BOOKMAKERS.map((book) => (
                <label className="checkbox-card" key={book.key}>
                  <input
                    type="checkbox"
                    checked={selectedBooks.includes(book.key)}
                    onChange={() => setSelectedBooks(toggleValue(selectedBooks, book.key))}
                  />
                  <span>{book.title}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="selector-block">
            <div className="selector-header">
              <h3>Sports</h3>
              {loadingSports ? <p>Loading sports…</p> : <p>{sports.length} active sports from the odds feed.</p>}
            </div>
            {sportsError ? <p className="error-text">{sportsError}</p> : null}
            <div className="checkbox-grid sports-grid">
              {sports.map((sport) => (
                <label className="checkbox-card" key={sport.key}>
                  <input
                    type="checkbox"
                    checked={selectedSports.includes(sport.key)}
                    onChange={() => setSelectedSports(toggleValue(selectedSports, sport.key))}
                  />
                  <div>
                    <strong>{sport.title}</strong>
                    <small>{sport.group}</small>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div className="selector-block">
            <div className="selector-header">
              <h3>Saved presets</h3>
              <p>Stored locally in your browser.</p>
            </div>
            <div className="preset-row">
              <input value={presetName} onChange={(e) => setPresetName(e.target.value)} placeholder="e.g. AFL deep scan" />
              <button className="ghost-button" type="button" onClick={savePreset}>
                Save preset
              </button>
            </div>
            <div className="preset-list">
              {savedPresets.length ? (
                savedPresets.map((preset) => (
                  <div className="preset-card" key={preset.id}>
                    <div>
                      <strong>{preset.name}</strong>
                      <small>
                        {preset.mode} · {preset.selectedSports.length} sports · {preset.selectedBooks.length} books
                      </small>
                    </div>
                    <div className="chip-row compact-actions">
                      <button className="ghost-button" type="button" onClick={() => applyPreset(preset)}>
                        Load
                      </button>
                      <button className="ghost-button" type="button" onClick={() => setSavedPresets((current) => current.filter((item) => item.id !== preset.id))}>
                        Delete
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <p className="microcopy">Save your preferred sport/bookmaker mixes for one-click reuse.</p>
              )}
            </div>
          </div>

          <div className="actions-row">
            <button className="primary-button" disabled={scanning || !selectedSports.length || !selectedBooks.length || !selectedMarkets.length} onClick={runScan} type="button">
              {scanning ? 'Scanning…' : `Run ${mode} scan`}
            </button>
            <p className="microcopy">
              Deep mode can use much more quota. Keep event limits tight when scanning many sports.
            </p>
          </div>
          {scanError ? <p className="error-text">{scanError}</p> : null}
        </div>

        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>Results</h2>
              <p>Stake splits are calculated from your bankroll with decimal odds.</p>
            </div>
            {scanResult ? <ResultBadge label="Mode" value={scanResult.mode} /> : null}
          </div>

          {scanResult ? (
            <>
              <div className="results-meta">
                <SummaryPill label="Generated" value={formatMelbourneTime(scanResult.meta.generatedAt)} />
                <SummaryPill label="Events" value={String(scanResult.meta.scannedEvents)} />
                <SummaryPill label="Books seen" value={String(scanResult.meta.scannedBooks)} />
                <SummaryPill label="Est. credits" value={String(scanResult.meta.estimatedCreditCost)} />
              </div>

              {scanResult.warnings.length ? (
                <div className="warning-box">
                  <strong>Warnings</strong>
                  <ul>
                    {scanResult.warnings.map((warning) => (
                      <li key={warning}>{warning}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <ResultSection title={`Arbitrage opportunities (${scanResult.opportunities.length})`}>
                {scanResult.opportunities.length ? (
                  <div className="opportunity-list">
                    {scanResult.opportunities.slice(0, 60).map((item) => (
                      <ArbCard item={item} key={`${item.eventId}-${item.marketKey}-${item.lineKey}-${item.descriptor || 'base'}`} />
                    ))}
                  </div>
                ) : (
                  <EmptyCard text="No arbitrage opportunities met your edge threshold." />
                )}
              </ResultSection>

              {includeMiddles ? (
                <ResultSection title={`Middle opportunities (${scanResult.middles.length})`}>
                  {scanResult.middles.length ? (
                    <div className="opportunity-list">
                      {scanResult.middles.slice(0, 60).map((item) => (
                        <MiddleCard item={item} key={`${item.eventId}-${item.marketKey}-${item.middleBand.minExclusive}-${item.middleBand.maxExclusive}-${item.descriptor || 'base'}`} />
                      ))}
                    </div>
                  ) : (
                    <EmptyCard text="No middle windows were detected for the selected scan." />
                  )}
                </ResultSection>
              ) : null}
            </>
          ) : (
            <EmptyCard text="Run a scan to see arbitrage and middle windows here." />
          )}
        </div>
      </section>
    </main>
  );
}

function ResultSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="result-section">
      <div className="selector-header">
        <h3>{title}</h3>
      </div>
      {children}
    </section>
  );
}

function ArbCard({ item }: { item: ArbitrageOpportunity }) {
  return (
    <article className="opportunity-card">
      <div className="opportunity-header">
        <div>
          <h3>{item.eventLabel}</h3>
          <p className="meta-line">
            {item.sportTitle} · {item.marketLabel}
            {item.lineKey ? ` · line ${item.lineKey}` : ''}
            {item.descriptor ? ` · ${item.descriptor}` : ''}
          </p>
          <p className="meta-line">{formatMelbourneTime(item.commenceTime)}</p>
        </div>
        <div className="edge-pill">{formatPercent(item.edgePercent)}</div>
      </div>

      <div className="opportunity-summary">
        <SummaryPill label="Profit" value={formatCurrency(item.estimatedProfit)} />
        <SummaryPill label="Bankroll" value={formatCurrency(item.bankroll)} />
        <SummaryPill label="Implied total" value={item.totalImpliedProbability.toFixed(4)} />
      </div>

      <div className="selection-table">
        {item.selections.map((selection) => (
          <SelectionRow
            key={`${selection.bookmakerKey}-${selection.label}`}
            title={selection.label}
            subtitle={`${selection.bookmakerTitle}${selection.description ? ` · ${selection.description}` : ''}`}
            rightTop={`${selection.odds}`}
            rightBottom={`${formatCurrency(selection.stake)} stake`}
            link={selection.link}
          />
        ))}
      </div>

      {item.notes.length ? (
        <div className="notes-box">
          {item.notes.map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      ) : null}
    </article>
  );
}

function MiddleCard({ item }: { item: MiddleOpportunity }) {
  return (
    <article className="opportunity-card">
      <div className="opportunity-header">
        <div>
          <h3>{item.eventLabel}</h3>
          <p className="meta-line">
            {item.sportTitle} · {item.marketLabel}
            {item.descriptor ? ` · ${item.descriptor}` : ''}
          </p>
          <p className="meta-line">{formatMelbourneTime(item.commenceTime)}</p>
        </div>
        <div className="edge-pill">{item.middleBandLabel}</div>
      </div>

      <div className="opportunity-summary">
        <SummaryPill label="Best case" value={formatCurrency(item.bestCaseProfit)} />
        <SummaryPill label="Worst case" value={formatCurrency(item.worstCaseLoss)} />
        <SummaryPill label="Width" value={`${item.width}`} />
      </div>

      <div className="selection-table">
        {item.selections.map((selection) => (
          <SelectionRow
            key={`${selection.bookmakerKey}-${selection.label}`}
            title={selection.label}
            subtitle={`${selection.bookmakerTitle}${selection.description ? ` · ${selection.description}` : ''}`}
            rightTop={`${selection.odds}`}
            rightBottom={`${formatCurrency(selection.stake)} stake`}
            link={selection.link}
          />
        ))}
      </div>

      {item.notes.length ? (
        <div className="notes-box">
          {item.notes.map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      ) : null}
    </article>
  );
}

function SelectionRow(input: { title: string; subtitle: string; rightTop: string; rightBottom: string; link?: string }) {
  return (
    <div className="selection-row">
      <div>
        <strong>{input.title}</strong>
        <p>{input.subtitle}</p>
        {input.link ? (
          <a href={input.link} rel="noreferrer" target="_blank">
            Open bookmaker link
          </a>
        ) : null}
      </div>
      <div className="selection-metrics">
        <strong>{input.rightTop}</strong>
        <span>{input.rightBottom}</span>
      </div>
    </div>
  );
}

function EmptyCard({ text }: { text: string }) {
  return (
    <div className="empty-card">
      <p>{text}</p>
    </div>
  );
}

function ToggleChip({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button className={active ? 'toggle-chip active-chip' : 'toggle-chip'} onClick={onClick} type="button">
      {label}
    </button>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat-card">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function ResultBadge({ label, value }: { label: string; value: string }) {
  return (
    <div className="result-badge">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function SummaryPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="summary-pill">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

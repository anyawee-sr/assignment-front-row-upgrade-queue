import { useMemo, useState } from 'react';
import { buildFrontRowUpgradeQueue } from '../core/buildFrontRowUpgradeQueue';
import { createScoring } from '../core/scoring';
import type { IQueueModes, ITicketQueueEntry } from '../core/types';
import { SAMPLE_EVENT_STARTS_AT, SAMPLE_NOW } from '../data/sample-data';
import sampleEntries from '../data/sample-entries.json';
import { EntriesTable } from './EntriesTable';
import { ExcludedList } from './ExcludedList';
import { FanGroupsList } from './FanGroupsList';
import { ModeToggles } from './ModeToggles';
import { RankedEntryCard } from './RankedEntryCard';
import { ScoringRules } from './ScoringRules';
import { TimeControls } from './TimeControls';
import './styles.css';

/** Loyalty points typed in the table, by entry id. */
type TLoyaltyOverrides = Record<string, number>;

const MS_PER_MINUTE = 60_000;

/**
 * TypeScript reads `status` in a JSON file as any string, not one of the allowed values,
 * so `as` tells it to trust the data. tests/sampleData.test.ts checks the values instead.
 */
const SAMPLE_ENTRIES = sampleEntries as readonly ITicketQueueEntry[];

export const App = () => {
  const [now, setNow] = useState(SAMPLE_NOW);
  const [modes, setModes] = useState<IQueueModes>({});
  const [loyaltyOverrides, setLoyaltyOverrides] = useState<TLoyaltyOverrides>({});

  // New entry objects with the edited points; the sample data itself is never changed.
  const entries = useMemo(
    () =>
      SAMPLE_ENTRIES.map((entry) => {
        const points = loyaltyOverrides[entry.id];

        return points === undefined ? entry : { ...entry, loyaltyPoints: points };
      }),
    [loyaltyOverrides],
  );

  const result = useMemo(
    () => buildFrontRowUpgradeQueue(entries, now, { modes }),
    [entries, now, modes],
  );

  const advance = (minutes: number) => {
    setNow((current) => new Date(current.getTime() + minutes * MS_PER_MINUTE));
  };

  const resetTime = () => {
    setNow(SAMPLE_NOW);
  };

  const resetLoyalty = () => {
    setLoyaltyOverrides({});
  };

  const toggleMode = (mode: keyof IQueueModes, enabled: boolean) => {
    setModes((current) => ({ ...current, [mode]: enabled }));
  };

  const changeLoyalty = (entryId: string, points: number) => {
    setLoyaltyOverrides((current) => ({ ...current, [entryId]: points }));
  };

  return (
    <main className="page">
      <header className="page-header">
        <h1>Front Row Upgrade Queue</h1>
        <p className="muted">One free front row upgrade, one representative per fan group.</p>
      </header>

      <div className="columns ratio-1-2">
        <section className="panel toolbar">
          <TimeControls
            now={now}
            eventStartsAt={SAMPLE_EVENT_STARTS_AT}
            onAdvance={advance}
            onReset={resetTime}
            canReset={now.getTime() !== SAMPLE_NOW.getTime()}
          />
          <ModeToggles modes={modes} onToggle={toggleMode} />
        </section>

        <section className="panel">
          <h2>How scoring works</h2>
          <ScoringRules scoring={createScoring(modes)} />
        </section>
      </div>

      <div className="columns">
        <section className="panel">
          <h2>Winner</h2>
          {result.winner === null ? (
            <p className="muted">No eligible fan.</p>
          ) : (
            <RankedEntryCard ranked={result.winner} />
          )}
        </section>

        <section className="panel">
          <h2>Top candidates</h2>
          {result.topCandidates.length === 0 ? (
            <p className="muted">No eligible fan.</p>
          ) : (
            result.topCandidates.map((ranked, index) => (
              <RankedEntryCard key={ranked.entry.id} ranked={ranked} rank={index + 1} />
            ))
          )}
        </section>
      </div>

      <div className="columns">
        <section className="panel">
          <h2>Fan groups</h2>
          <FanGroupsList groups={result.fanGroups} winner={result.winner} />
        </section>

        <section className="panel">
          <h2>Excluded entries</h2>
          <ExcludedList excluded={result.excludedEntries} />
        </section>
      </div>

      <section className="panel">
        <div className="panel-header">
          <h2>All entries</h2>
          <button
            type="button"
            className="secondary"
            onClick={resetLoyalty}
            disabled={Object.keys(loyaltyOverrides).length === 0}
          >
            Reset loyalty
          </button>
        </div>
        <EntriesTable entries={entries} result={result} onLoyaltyChange={changeLoyalty} />
      </section>
    </main>
  );
};

import type { IRankedEntry } from '../core/types';

interface IRankedEntryCardProps {
  ranked: IRankedEntry;
  rank?: number;
}

export const RankedEntryCard = ({ ranked, rank }: IRankedEntryCardProps) => (
  <article className="ranked">
    <header>
      {rank !== undefined && <span className="rank">#{rank}</span>}
      <strong>{ranked.entry.fanName}</strong>
      <span className="muted">{ranked.entry.id}</span>
      <span className="score">{ranked.score}</span>
    </header>

    <ul className="reasons">
      {ranked.reasons.map((reason) => (
        <li key={reason}>{reason}</li>
      ))}
    </ul>
  </article>
);

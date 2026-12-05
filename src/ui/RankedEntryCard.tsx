import type { TRankedEntry } from '../core/types';

type TRankedEntryCardProps = {
  ranked: TRankedEntry;
  rank?: number;
};

export const RankedEntryCard = ({ ranked, rank }: TRankedEntryCardProps) => (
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

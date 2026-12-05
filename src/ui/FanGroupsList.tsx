import type { IFanGroup, IRankedEntry } from '../core/types';

interface IFanGroupsListProps {
  groups: readonly IFanGroup[];
  winner: IRankedEntry | null;
}

const describeRepresentative = (representative: IRankedEntry | null): string =>
  representative === null
    ? 'No eligible entry'
    : `Representative: ${representative.entry.fanName} (${representative.entry.id}), score ${representative.score}`;

/** Shows only groups that link 2 or more entries; single entries are not interesting here. */
export const FanGroupsList = ({ groups, winner }: IFanGroupsListProps) => {
  const linkedGroups = groups.filter(({ entries }) => entries.length >= 2);

  if (linkedGroups.length === 0) {
    return <p className="muted">No linked accounts.</p>;
  }

  return (
    <ul className="groups">
      {linkedGroups.map(({ id, entries, representative, connectionReasons }) => (
        <li key={id}>
          <header>
            <strong>
              {entries.map(({ fanName, id: entryId }) => `${fanName} (${entryId})`).join(', ')}
            </strong>
            {winner !== null && representative?.entry.id === winner.entry.id && (
              <span className="badge">🏆 Winner</span>
            )}
          </header>

          <p className="representative muted">{describeRepresentative(representative)}</p>

          <ul className="reasons">
            {connectionReasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
};

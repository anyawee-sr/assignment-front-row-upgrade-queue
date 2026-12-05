import type { IFrontRowUpgradeResult, ITicketQueueEntry } from '../core/types';
import { formatTime } from './format';

interface IEntriesTableProps {
  entries: readonly ITicketQueueEntry[];
  result: IFrontRowUpgradeResult;
  onLoyaltyChange: (entryId: string, points: number) => void;
}

/** One line per entry: excluded, the group's representative, or eligible but not the group's best. */
const describeEntries = (result: IFrontRowUpgradeResult): Map<string, string> => {
  const statusById = new Map<string, string>();

  for (const { entry, reason } of result.excludedEntries) {
    statusById.set(entry.id, reason);
  }

  for (const { representative } of result.fanGroups) {
    if (representative !== null) {
      statusById.set(representative.entry.id, `Representative, score ${representative.score}`);
    }
  }

  return statusById;
};

const toPoints = (value: number): number => (Number.isFinite(value) ? Math.max(0, value) : 0);

export const EntriesTable = ({ entries, result, onLoyaltyChange }: IEntriesTableProps) => {
  const statusById = describeEntries(result);

  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Fan</th>
            <th>Entry</th>
            <th>Joined</th>
            <th>Status</th>
            <th>Membership</th>
            <th>Ticket</th>
            <th>Loyalty</th>
            <th>Result</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr key={entry.id}>
              <td>{entry.fanName}</td>
              <td className="muted">{entry.id}</td>
              <td>{formatTime(entry.joinedQueueAt)}</td>
              <td>{entry.status}</td>
              <td>{entry.membership ?? 'regular'}</td>
              <td>{entry.ticketValue ?? '—'}</td>
              <td>
                <input
                  type="number"
                  min={0}
                  step={50}
                  aria-label={`Loyalty points for ${entry.id}`}
                  value={entry.loyaltyPoints ?? 0}
                  onChange={(event) =>
                    onLoyaltyChange(entry.id, toPoints(event.target.valueAsNumber))
                  }
                />
              </td>
              <td>{statusById.get(entry.id) ?? "Eligible, not the group's best"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

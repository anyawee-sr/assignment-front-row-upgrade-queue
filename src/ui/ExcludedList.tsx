import type { ExcludedEntry } from '../core/types';

type ExcludedListProps = {
  excluded: readonly ExcludedEntry[];
};

export const ExcludedList = ({ excluded }: ExcludedListProps) => {
  if (excluded.length === 0) {
    return <p className="muted">No excluded entries.</p>;
  }

  return (
    <table>
      <thead>
        <tr>
          <th>Fan</th>
          <th>Entry</th>
          <th>Reason</th>
        </tr>
      </thead>
      <tbody>
        {excluded.map(({ entry, reason }) => (
          <tr key={entry.id}>
            <td>{entry.fanName}</td>
            <td className="muted">{entry.id}</td>
            <td>{reason}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

import type { IExcludedEntry } from '../core/types';

interface IExcludedListProps {
  excluded: readonly IExcludedEntry[];
}

export const ExcludedList = ({ excluded }: IExcludedListProps) => {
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

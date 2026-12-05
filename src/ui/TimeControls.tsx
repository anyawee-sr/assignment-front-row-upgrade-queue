import { formatDuration, formatTime } from './format';

interface ITimeControlsProps {
  now: Date;
  eventStartsAt: Date;
  onAdvance: (minutes: number) => void;
  onReset: () => void;
  canReset: boolean;
}

const STEPS = [
  { label: '+5 min', minutes: 5 },
  { label: '+15 min', minutes: 15 },
  { label: '+1 hour', minutes: 60 },
] as const;

const describeEventStart = (now: Date, eventStartsAt: Date): string => {
  const remainingMs = eventStartsAt.getTime() - now.getTime();

  // Same rule as the core: the show has started once now reaches the start time.
  if (remainingMs <= 0) {
    return `Concert started at ${formatTime(eventStartsAt)}`;
  }

  return `Concert starts ${formatTime(eventStartsAt)} (in ${formatDuration(remainingMs)})`;
};

export const TimeControls = ({
  now,
  eventStartsAt,
  onAdvance,
  onReset,
  canReset,
}: ITimeControlsProps) => (
  <div className="controls">
    <div className="clock">
      <p>
        Now <strong>{formatTime(now)}</strong>
      </p>
      <p className="event-start muted">{describeEventStart(now, eventStartsAt)}</p>
    </div>

    <div className="time-buttons">
      {STEPS.map(({ label, minutes }) => (
        <button key={label} type="button" onClick={() => onAdvance(minutes)}>
          {label}
        </button>
      ))}

      <button type="button" className="secondary" onClick={onReset} disabled={!canReset}>
        Reset time
      </button>
    </div>
  </div>
);

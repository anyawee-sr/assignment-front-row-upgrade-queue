import { formatTime } from './format';

type TimeControlsProps = {
  now: Date;
  onAdvance: (minutes: number) => void;
  onReset: () => void;
};

const STEPS = [
  { label: '+5 min', minutes: 5 },
  { label: '+15 min', minutes: 15 },
  { label: '+1 hour', minutes: 60 },
] as const;

export const TimeControls = ({ now, onAdvance, onReset }: TimeControlsProps) => (
  <div className="controls">
    <p className="clock">
      Now <strong>{formatTime(now)}</strong>
    </p>

    {STEPS.map(({ label, minutes }) => (
      <button key={label} type="button" onClick={() => onAdvance(minutes)}>
        {label}
      </button>
    ))}

    <button type="button" className="secondary" onClick={onReset}>
      Reset
    </button>
  </div>
);

import type { TQueueModes } from '../core/types';

type TModeTogglesProps = {
  modes: TQueueModes;
  onToggle: (mode: keyof TQueueModes, enabled: boolean) => void;
};

type TModeOption = {
  key: keyof TQueueModes;
  label: string;
  hint: string;
};

const MODES: readonly TModeOption[] = [
  { key: 'rushHour', label: 'Rush Hour', hint: 'Wait points x2, long wait bonus from 30 min' },
  { key: 'vipHour', label: 'VIP Hour', hint: 'VIP bonus +15 → +25' },
  { key: 'fairQueue', label: 'Fair Queue', hint: 'Recent upgrade penalty -15 → -30' },
];

export const ModeToggles = ({ modes, onToggle }: TModeTogglesProps) => (
  <fieldset className="modes">
    <legend>Modes</legend>

    {MODES.map(({ key, label, hint }) => (
      <label key={key}>
        <input
          type="checkbox"
          checked={modes[key] === true}
          onChange={(event) => onToggle(key, event.target.checked)}
        />
        <span className="mode-text">
          {label}
          <span className="hint">{hint}</span>
        </span>
      </label>
    ))}
  </fieldset>
);

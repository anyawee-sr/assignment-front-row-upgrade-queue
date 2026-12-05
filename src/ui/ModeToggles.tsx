import type { QueueModes } from '../core/types';

type ModeTogglesProps = {
  modes: QueueModes;
  onToggle: (mode: keyof QueueModes, enabled: boolean) => void;
};

type ModeOption = {
  key: keyof QueueModes;
  label: string;
  hint: string;
};

const MODES: readonly ModeOption[] = [
  { key: 'rushHour', label: 'Rush Hour', hint: 'Wait points x2, long wait bonus from 30 min' },
  { key: 'vipHour', label: 'VIP Hour', hint: 'VIP bonus +15 → +25' },
  { key: 'fairQueue', label: 'Fair Queue', hint: 'Recent upgrade penalty -15 → -30' },
];

export const ModeToggles = ({ modes, onToggle }: ModeTogglesProps) => (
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

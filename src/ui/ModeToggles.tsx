import type { IQueueModes } from '../core/types';

interface IModeTogglesProps {
  modes: IQueueModes;
  onToggle: (mode: keyof IQueueModes, enabled: boolean) => void;
}

interface IModeOption {
  key: keyof IQueueModes;
  label: string;
  hint: string;
}

const MODES: readonly IModeOption[] = [
  { key: 'rushHour', label: 'Rush Hour', hint: 'Waiting time counts more' },
  { key: 'vipHour', label: 'VIP Hour', hint: 'Bigger VIP bonus' },
  { key: 'fairQueue', label: 'Fair Queue', hint: 'Bigger penalty for recent upgrades' },
];

export const ModeToggles = ({ modes, onToggle }: IModeTogglesProps) => (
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

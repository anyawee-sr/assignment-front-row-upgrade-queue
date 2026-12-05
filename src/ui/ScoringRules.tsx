import { findModeLabel } from '../core/scoring';
import type { TConfigKey, IScoring, IScoringConfig } from '../core/scoring';

interface IScoringRulesProps {
  scoring: IScoring;
}

interface IRule {
  label: string;
  describe: (config: IScoringConfig) => string;
  /** Config values the rule shows, so the row can name the mode that changed them. */
  configKeys: TConfigKey[];
}

// Built from the same config the core scores with, so the rules always match the scores.
const RULES: readonly IRule[] = [
  {
    label: 'Waiting time',
    describe: (config) => `+${config.waitPointsPerMinute} per minute, no cap`,
    configKeys: ['waitPointsPerMinute'],
  },
  {
    label: 'Long wait bonus',
    describe: (config) => `+${config.longWaitBonus} after ${config.longWaitMinutes} min`,
    configKeys: ['longWaitMinutes', 'longWaitBonus'],
  },
  {
    label: 'Loyalty',
    describe: (config) =>
      `+1 per ${config.loyaltyPointsPerScore} points, max +${config.maxLoyaltyScore}`,
    configKeys: ['loyaltyPointsPerScore', 'maxLoyaltyScore'],
  },
  {
    label: 'VIP member',
    describe: (config) => `+${config.vipBonus}`,
    configKeys: ['vipBonus'],
  },
  {
    label: 'Ticket value',
    describe: (config) =>
      `+1 per ${config.ticketValuePerScore}, max +${config.maxTicketValueScore}`,
    configKeys: ['ticketValuePerScore', 'maxTicketValueScore'],
  },
  {
    label: 'Recent upgrades',
    describe: (config) =>
      `-${config.penaltyPerRecentUpgrade} per upgrade in last 30 days, whole fan group`,
    configKeys: ['penaltyPerRecentUpgrade'],
  },
];

export const ScoringRules = ({ scoring }: IScoringRulesProps) => (
  <div className="rules">
    <table>
      <thead>
        <tr>
          <th>Rule</th>
          <th>Points</th>
        </tr>
      </thead>
      <tbody>
        {RULES.map(({ label, describe, configKeys }) => {
          const modeLabel = findModeLabel(configKeys, scoring.modeByKey);

          return (
            <tr key={label}>
              <td>{label}</td>
              <td>
                {describe(scoring.config)}{' '}
                {modeLabel !== undefined && <span className="badge">{modeLabel}</span>}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>

    <p className="muted">
      Highest score wins. Ties go to who joined the queue earliest, then the smallest id.
    </p>
  </div>
);

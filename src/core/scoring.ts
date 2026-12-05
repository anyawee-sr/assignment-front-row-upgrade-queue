import type { IQueueModes, IRankedEntry, ITicketQueueEntry } from './types';

export interface IScoringConfig {
  waitPointsPerMinute: number;
  longWaitMinutes: number;
  longWaitBonus: number;
  loyaltyPointsPerScore: number;
  maxLoyaltyScore: number;
  vipBonus: number;
  ticketValuePerScore: number;
  maxTicketValueScore: number;
  penaltyPerRecentUpgrade: number;
}

export interface IScoringInput {
  entry: ITicketQueueEntry;
  ticketValue: number;
  joinedQueueAtMs: number;
  /** Recent upgrades of the whole fan group, from `countGroupUpgrades`. */
  groupUpgrades: number;
}

export type TConfigKey = keyof IScoringConfig;

export interface IScoring {
  config: IScoringConfig;
  /** Name of the mode that changed each config value, shown in reasons. */
  modeByKey: Partial<Record<TConfigKey, string>>;
}

interface IModeOverride {
  mode: keyof IQueueModes;
  label: string;
  overrides: Partial<IScoringConfig>;
}

interface IScorePart {
  points: number;
  label: string;
  /** Config values this part uses, so a reason can say which mode changed it. */
  configKeys: TConfigKey[];
}

export const DEFAULT_SCORING_CONFIG: IScoringConfig = {
  waitPointsPerMinute: 1,
  longWaitMinutes: 60,
  longWaitBonus: 20,
  loyaltyPointsPerScore: 20,
  maxLoyaltyScore: 50,
  vipBonus: 15,
  ticketValuePerScore: 500,
  maxTicketValueScore: 10,
  penaltyPerRecentUpgrade: 15,
};

/** Each mode changes different values, so any modes can be on at the same time. */
const MODE_OVERRIDES: readonly IModeOverride[] = [
  {
    mode: 'rushHour',
    label: 'Rush Hour',
    overrides: { waitPointsPerMinute: 2, longWaitMinutes: 30 },
  },
  {
    mode: 'vipHour',
    label: 'VIP Hour',
    overrides: { vipBonus: 25 },
  },
  {
    mode: 'fairQueue',
    label: 'Fair Queue',
    overrides: { penaltyPerRecentUpgrade: 30 },
  },
];

const MS_PER_MINUTE = 60_000;

/** Applies every active mode on top of the default config. */
export const createScoring = (modes: IQueueModes = {}): IScoring => {
  const config = { ...DEFAULT_SCORING_CONFIG };
  const modeByKey: IScoring['modeByKey'] = {};

  for (const { mode, label, overrides } of MODE_OVERRIDES) {
    if (modes[mode] !== true) {
      continue;
    }

    Object.assign(config, overrides);

    for (const key of Object.keys(overrides) as TConfigKey[]) {
      modeByKey[key] = label;
    }
  }

  return { config, modeByKey };
};

const DEFAULT_SCORING = createScoring();

/** Rounds to 2 decimals so equal scores compare equal despite floating point. */
const roundScore = (value: number): number => Math.round(value * 100) / 100;

const formatPoints = (points: number): string => (points < 0 ? `${points}` : `+${points}`);

/** The first active mode that changed any of these config values. */
export const findModeLabel = (
  configKeys: readonly TConfigKey[],
  modeByKey: IScoring['modeByKey'],
): string | undefined =>
  configKeys.map((key) => modeByKey[key]).find((label) => label !== undefined);

const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`;

/**
 * Recent upgrades of a fan group: the highest count per fanId, summed over fanIds.
 * Taking the highest per fanId avoids counting one account twice when it has several entries.
 * Every entry counts, including excluded ones, so spreading upgrades over accounts doesn't help.
 */
export const countGroupUpgrades = (groupEntries: readonly ITicketQueueEntry[]): number => {
  const upgradesByFan = new Map<string, number>();

  for (const entry of groupEntries) {
    const fanId = entry.fanId.trim();
    const upgrades = Math.max(0, entry.upgradesLast30Days ?? 0);

    upgradesByFan.set(fanId, Math.max(upgradesByFan.get(fanId) ?? 0, upgrades));
  }

  let total = 0;
  for (const upgrades of upgradesByFan.values()) {
    total += upgrades;
  }

  return total;
};

/**
 * Additive score: every part adds its points and its own reason.
 * Waiting time has no cap; loyalty, VIP and ticket value are capped so money can't skip the queue.
 * A reason names the mode that changed its points, e.g. `Waited 45 min (+90, Rush Hour)`.
 */
export const scoreEntry = (
  { entry, ticketValue, joinedQueueAtMs, groupUpgrades }: IScoringInput,
  nowMs: number,
  { config, modeByKey }: IScoring = DEFAULT_SCORING,
): IRankedEntry => {
  const parts: IScorePart[] = [];

  const waitedMinutes = Math.floor((nowMs - joinedQueueAtMs) / MS_PER_MINUTE);
  parts.push({
    points: waitedMinutes * config.waitPointsPerMinute,
    label: `Waited ${waitedMinutes} min`,
    configKeys: ['waitPointsPerMinute'],
  });

  if (waitedMinutes >= config.longWaitMinutes) {
    parts.push({
      points: config.longWaitBonus,
      label: 'Long wait bonus',
      configKeys: ['longWaitMinutes', 'longWaitBonus'],
    });
  }

  const loyaltyPoints = Math.max(0, entry.loyaltyPoints ?? 0);
  if (loyaltyPoints > 0) {
    parts.push({
      points: Math.min(loyaltyPoints / config.loyaltyPointsPerScore, config.maxLoyaltyScore),
      label: `${loyaltyPoints} loyalty points`,
      configKeys: ['loyaltyPointsPerScore', 'maxLoyaltyScore'],
    });
  }

  if (entry.membership === 'vip') {
    parts.push({
      points: config.vipBonus,
      label: 'VIP member',
      configKeys: ['vipBonus'],
    });
  }

  parts.push({
    points: Math.min(ticketValue / config.ticketValuePerScore, config.maxTicketValueScore),
    label: `Ticket value ${ticketValue}`,
    configKeys: ['ticketValuePerScore', 'maxTicketValueScore'],
  });

  if (groupUpgrades > 0) {
    const ownUpgrades = Math.max(0, entry.upgradesLast30Days ?? 0);
    const scope = groupUpgrades > ownUpgrades ? ' across linked accounts' : '';

    parts.push({
      points: -groupUpgrades * config.penaltyPerRecentUpgrade,
      label: `${plural(groupUpgrades, 'upgrade')} in last 30 days${scope}`,
      configKeys: ['penaltyPerRecentUpgrade'],
    });
  }

  const roundedParts = parts.map((part) => ({
    ...part,
    points: roundScore(part.points),
  }));

  return {
    entry,
    score: roundScore(roundedParts.reduce((sum, { points }) => sum + points, 0)),
    reasons: roundedParts.map(({ points, label, configKeys }) => {
      const modeLabel = findModeLabel(configKeys, modeByKey);
      const modeNote = modeLabel === undefined ? '' : `, ${modeLabel}`;

      return `${label} (${formatPoints(points)}${modeNote})`;
    }),
  };
};

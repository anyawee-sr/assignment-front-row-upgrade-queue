import type { RankedEntry, TicketQueueEntry } from './types';

export type ScoringConfig = {
  waitPointsPerMinute: number;
  longWaitMinutes: number;
  longWaitBonus: number;
  loyaltyPointsPerScore: number;
  maxLoyaltyScore: number;
  vipBonus: number;
  ticketValuePerScore: number;
  maxTicketValueScore: number;
  penaltyPerRecentUpgrade: number;
};

export type ScoringInput = {
  entry: TicketQueueEntry;
  ticketValue: number;
  joinedQueueAtMs: number;
  /** Recent upgrades of the whole fan group, from `countGroupUpgrades`. */
  groupUpgrades: number;
};

type ScorePart = {
  points: number;
  label: string;
};

export const DEFAULT_SCORING_CONFIG: ScoringConfig = {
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

const MS_PER_MINUTE = 60_000;

/** Rounds to 2 decimals so equal scores compare equal despite floating point. */
const roundScore = (value: number): number => Math.round(value * 100) / 100;

const formatPoints = (points: number): string => (points < 0 ? `${points}` : `+${points}`);

const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`;

/**
 * Recent upgrades of a fan group: the highest count per fanId, summed over fanIds.
 * Taking the highest per fanId avoids counting one account twice when it has several entries.
 * Every entry counts, including excluded ones, so spreading upgrades over accounts doesn't help.
 */
export const countGroupUpgrades = (groupEntries: readonly TicketQueueEntry[]): number => {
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
 */
export const scoreEntry = (
  { entry, ticketValue, joinedQueueAtMs, groupUpgrades }: ScoringInput,
  nowMs: number,
  config: ScoringConfig = DEFAULT_SCORING_CONFIG,
): RankedEntry => {
  const parts: ScorePart[] = [];

  const waitedMinutes = Math.floor((nowMs - joinedQueueAtMs) / MS_PER_MINUTE);
  parts.push({
    points: waitedMinutes * config.waitPointsPerMinute,
    label: `Waited ${waitedMinutes} min`,
  });

  if (waitedMinutes >= config.longWaitMinutes) {
    parts.push({ points: config.longWaitBonus, label: 'Long wait bonus' });
  }

  const loyaltyPoints = Math.max(0, entry.loyaltyPoints ?? 0);
  if (loyaltyPoints > 0) {
    parts.push({
      points: Math.min(loyaltyPoints / config.loyaltyPointsPerScore, config.maxLoyaltyScore),
      label: `${loyaltyPoints} loyalty points`,
    });
  }

  if (entry.membership === 'vip') {
    parts.push({ points: config.vipBonus, label: 'VIP member' });
  }

  parts.push({
    points: Math.min(ticketValue / config.ticketValuePerScore, config.maxTicketValueScore),
    label: `Ticket value ${ticketValue}`,
  });

  if (groupUpgrades > 0) {
    const ownUpgrades = Math.max(0, entry.upgradesLast30Days ?? 0);
    const scope = groupUpgrades > ownUpgrades ? ' across linked accounts' : '';

    parts.push({
      points: -groupUpgrades * config.penaltyPerRecentUpgrade,
      label: `${plural(groupUpgrades, 'upgrade')} in last 30 days${scope}`,
    });
  }

  const roundedParts = parts.map(({ points, label }) => ({ points: roundScore(points), label }));

  return {
    entry,
    score: roundScore(roundedParts.reduce((sum, { points }) => sum + points, 0)),
    reasons: roundedParts.map(({ points, label }) => `${label} (${formatPoints(points)})`),
  };
};

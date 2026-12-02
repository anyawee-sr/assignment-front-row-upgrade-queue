// Input shape — exactly as given in the task.
export type TicketQueueEntry = {
  id: string;
  fanId: string;
  fanName: string;

  ticketValue: string | number | null;
  joinedQueueAt: string;
  eventStartsAt: string;

  status: 'waiting' | 'upgraded' | 'cancelled';
  loyaltyPoints?: number | null;
  upgradesLast30Days?: number | null;
  membership?: 'regular' | 'vip' | 'blocked';

  phoneNumber?: string | null;
  deviceId?: string | null;
  paymentAccount?: string | null;
};

export type RankedEntry = {
  entry: TicketQueueEntry;
  score: number;
  reasons: string[];
};

export type FanGroup = {
  /** `group:<smallest entry id in the group>` */
  id: string;
  entries: TicketQueueEntry[];
  /** Best eligible entry of the group, or null when no entry is eligible. */
  representative: RankedEntry | null;
  connectionReasons: string[];
};

export type ExcludedEntry = {
  entry: TicketQueueEntry;
  reason: string;
};

export type FrontRowUpgradeResult = {
  winner: RankedEntry | null;
  /** Added: best representatives, highest first (up to 3). */
  topCandidates: RankedEntry[];
  /** Every entry belongs to exactly one group (singletons included). */
  fanGroups: FanGroup[];
  excludedEntries: ExcludedEntry[];
};

export type QueueModes = {
  rushHour?: boolean;
  vipHour?: boolean;
  fairQueue?: boolean;
};

export type BuildQueueOptions = {
  modes?: QueueModes;
};

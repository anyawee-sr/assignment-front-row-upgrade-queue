// Input shape — the task's `TicketQueueEntry`, renamed with the project's `T` prefix.
export type TTicketQueueEntry = {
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

export type TRankedEntry = {
  entry: TTicketQueueEntry;
  score: number;
  reasons: string[];
};

export type TFanGroup = {
  /** `group:<smallest entry id in the group>` */
  id: string;
  entries: TTicketQueueEntry[];
  /** Best eligible entry of the group, or null when no entry is eligible. */
  representative: TRankedEntry | null;
  connectionReasons: string[];
};

export type TExcludedEntry = {
  entry: TTicketQueueEntry;
  reason: string;
};

export type TFrontRowUpgradeResult = {
  winner: TRankedEntry | null;
  /** Added: best representatives, highest first (up to 3). */
  topCandidates: TRankedEntry[];
  /** Every entry belongs to exactly one group (singletons included). */
  fanGroups: TFanGroup[];
  excludedEntries: TExcludedEntry[];
};

export type TQueueModes = {
  rushHour?: boolean;
  vipHour?: boolean;
  fairQueue?: boolean;
};

export type TBuildQueueOptions = {
  modes?: TQueueModes;
};

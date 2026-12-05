// Input shape — the task's `TicketQueueEntry`, as an interface with the project's `I` prefix.
export interface ITicketQueueEntry {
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
}

export interface IRankedEntry {
  entry: ITicketQueueEntry;
  score: number;
  reasons: string[];
}

export interface IFanGroup {
  /** `group:<smallest entry id in the group>` */
  id: string;
  entries: ITicketQueueEntry[];
  /** Best eligible entry of the group, or null when no entry is eligible. */
  representative: IRankedEntry | null;
  connectionReasons: string[];
}

export interface IExcludedEntry {
  entry: ITicketQueueEntry;
  reason: string;
}

export interface IFrontRowUpgradeResult {
  winner: IRankedEntry | null;
  /** Added: best representatives, highest first (up to 3). */
  topCandidates: IRankedEntry[];
  /** Every entry belongs to exactly one group (singletons included). */
  fanGroups: IFanGroup[];
  excludedEntries: IExcludedEntry[];
}

export interface IQueueModes {
  rushHour?: boolean;
  vipHour?: boolean;
  fairQueue?: boolean;
}

export interface IBuildQueueOptions {
  modes?: IQueueModes;
}

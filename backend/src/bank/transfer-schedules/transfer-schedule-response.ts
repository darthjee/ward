import type { TransferFrequency, TransferScheduleStatus } from '../entities/transfer-schedule.entity.js';
import type { Pagination } from '../pagination.js';
import type { ScheduleBlockedReason } from './schedule-account-eligibility.js';

/** An account of a schedule, as exposed: never owner fields, numbers or balances. */
export interface ScheduleAccountRef {
  id: number;
  name: string;
  type: string;
  archived: boolean;
}

/** The public view of a transfer schedule (snake_case). */
export interface TransferScheduleResponse {
  id: number;
  source_account: ScheduleAccountRef | null;
  destination_account: ScheduleAccountRef | null;
  amount: string;
  currency: string;
  description: string | null;
  notes: string | null;
  frequency: TransferFrequency;
  due_day: number;
  due_month: number | null;
  starts_on: string;
  ends_on: string | null;
  status: TransferScheduleStatus;
  next_occurrence: { nominal_date: string; effective_date: string } | null;
  blocked_reason: ScheduleBlockedReason | null;
  created_at: Date;
  updated_at: Date;
}

/** One page of the schedule list. */
export interface TransferScheduleListResponse {
  transfer_schedules: TransferScheduleResponse[];
  pagination: Pagination;
}

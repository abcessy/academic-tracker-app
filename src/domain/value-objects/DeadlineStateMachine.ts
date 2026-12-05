import { DeadlineStatus } from './Enums.ts';

export type DeadlineTransitionEvent =
  | 'START_WORKING'
  | 'MARK_COMPLETE'
  | 'MARK_OVERDUE'
  | 'RESCHEDULE';

const ALLOWED_TRANSITIONS: Record<DeadlineStatus, Partial<Record<DeadlineTransitionEvent, DeadlineStatus>>> = {
  [DeadlineStatus.PENDING]: {
    START_WORKING: DeadlineStatus.IN_PROGRESS,
    MARK_COMPLETE: DeadlineStatus.COMPLETED,
    MARK_OVERDUE: DeadlineStatus.OVERDUE,
  },
  [DeadlineStatus.IN_PROGRESS]: {
    MARK_COMPLETE: DeadlineStatus.COMPLETED,
    MARK_OVERDUE: DeadlineStatus.OVERDUE,
  },
  [DeadlineStatus.OVERDUE]: {
    RESCHEDULE: DeadlineStatus.PENDING,
    MARK_COMPLETE: DeadlineStatus.COMPLETED,
  },
  [DeadlineStatus.COMPLETED]: {},
};

export class DeadlineStateMachine {
  static canTransition(current: DeadlineStatus, event: DeadlineTransitionEvent): boolean {
    return Boolean(ALLOWED_TRANSITIONS[current]?.[event]);
  }

  static transition(current: DeadlineStatus, event: DeadlineTransitionEvent): DeadlineStatus {
    const next = ALLOWED_TRANSITIONS[current]?.[event];
    if (!next) {
      throw new Error(`Invalid state transition: cannot apply "${event}" when status is "${current}".`);
    }
    return next;
  }

  static getAvailableEvents(current: DeadlineStatus): DeadlineTransitionEvent[] {
    return Object.keys(ALLOWED_TRANSITIONS[current] || {}) as DeadlineTransitionEvent[];
  }
}

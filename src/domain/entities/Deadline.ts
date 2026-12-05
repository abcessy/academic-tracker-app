import { DeadlineStatus, DeadlineType } from '../value-objects/Enums.ts';
import { DeadlineStateMachine, DeadlineTransitionEvent } from '../value-objects/DeadlineStateMachine.ts';

export interface DeadlineProps {
  id: string;
  title: string;
  description: string;
  dueDate: string;
  status: DeadlineStatus;
  type: DeadlineType;
  subjectId: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
}

export class Deadline {
  readonly id: string;
  title: string;
  description: string;
  dueDate: string;
  status: DeadlineStatus;
  type: DeadlineType;
  subjectId: string;
  readonly userId: string;
  readonly createdAt: string;
  updatedAt: string;

  constructor(props: DeadlineProps) {
    if (!props.title.trim()) {
      throw new Error('Deadline title is required.');
    }
    if (!props.dueDate || Number.isNaN(Date.parse(props.dueDate))) {
      throw new Error('A valid due date and time is required.');
    }
    if (!props.subjectId) {
      throw new Error('Subject is required.');
    }
    this.id = props.id;
    this.title = props.title.trim();
    this.description = props.description.trim();
    this.dueDate = new Date(props.dueDate).toISOString();
    this.status = props.status;
    this.type = props.type;
    this.subjectId = props.subjectId;
    this.userId = props.userId;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  applyTransition(event: DeadlineTransitionEvent): void {
    this.status = DeadlineStateMachine.transition(this.status, event);
    this.updatedAt = new Date().toISOString();
  }

  markComplete(): void {
    this.applyTransition('MARK_COMPLETE');
  }

  startWorking(): void {
    this.applyTransition('START_WORKING');
  }

  reschedule(newDueDate: string): void {
    if (Number.isNaN(Date.parse(newDueDate))) {
      throw new Error('A valid rescheduled due date is required.');
    }
    this.dueDate = new Date(newDueDate).toISOString();
    if (this.status === DeadlineStatus.OVERDUE) {
      this.status = DeadlineStateMachine.transition(this.status, 'RESCHEDULE');
    }
    this.updatedAt = new Date().toISOString();
  }

  updateDetails(updates: {
    title?: string;
    description?: string;
    dueDate?: string;
    type?: DeadlineType;
    subjectId?: string;
  }): void {
    if (updates.title !== undefined) {
      if (!updates.title.trim()) {
        throw new Error('Deadline title cannot be empty.');
      }
      this.title = updates.title.trim();
    }
    if (updates.description !== undefined) {
      this.description = updates.description.trim();
    }
    if (updates.dueDate !== undefined) {
      if (Number.isNaN(Date.parse(updates.dueDate))) {
        throw new Error('A valid due date is required.');
      }
      const nextIso = new Date(updates.dueDate).toISOString();
      this.dueDate = nextIso;
      if (this.status === DeadlineStatus.OVERDUE && new Date(nextIso).getTime() > Date.now()) {
        this.status = DeadlineStateMachine.transition(this.status, 'RESCHEDULE');
      }
    }
    if (updates.type !== undefined) {
      this.type = updates.type;
    }
    if (updates.subjectId !== undefined) {
      if (!updates.subjectId) {
        throw new Error('Subject is required.');
      }
      this.subjectId = updates.subjectId;
    }
    this.updatedAt = new Date().toISOString();
  }

  syncOverdue(now: Date = new Date()): boolean {
    if (
      (this.status === DeadlineStatus.PENDING || this.status === DeadlineStatus.IN_PROGRESS) &&
      new Date(this.dueDate).getTime() < now.getTime()
    ) {
      this.status = DeadlineStateMachine.transition(this.status, 'MARK_OVERDUE');
      this.updatedAt = now.toISOString();
      return true;
    }
    return false;
  }

  toJSON(): DeadlineProps {
    return {
      id: this.id,
      title: this.title,
      description: this.description,
      dueDate: this.dueDate,
      status: this.status,
      type: this.type,
      subjectId: this.subjectId,
      userId: this.userId,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}

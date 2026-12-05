import { ReminderChannel } from '../value-objects/Enums.ts';

export interface ReminderProps {
  id: string;
  remindAt: string;
  channel: ReminderChannel;
  isSent: boolean;
  deadlineId: string;
  createdAt: string;
}

export class Reminder {
  readonly id: string;
  remindAt: string;
  channel: ReminderChannel;
  isSent: boolean;
  readonly deadlineId: string;
  readonly createdAt: string;

  constructor(props: ReminderProps) {
    if (!props.remindAt || Number.isNaN(Date.parse(props.remindAt))) {
      throw new Error('A valid reminder timestamp is required.');
    }
    if (!props.deadlineId) {
      throw new Error('Deadline reference is required for a reminder.');
    }
    this.id = props.id;
    this.remindAt = new Date(props.remindAt).toISOString();
    this.channel = props.channel;
    this.isSent = props.isSent;
    this.deadlineId = props.deadlineId;
    this.createdAt = props.createdAt;
  }

  markSent(): void {
    this.isSent = true;
  }

  toJSON(): ReminderProps {
    return {
      id: this.id,
      remindAt: this.remindAt,
      channel: this.channel,
      isSent: this.isSent,
      deadlineId: this.deadlineId,
      createdAt: this.createdAt,
    };
  }
}

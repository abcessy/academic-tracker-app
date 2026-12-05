import crypto from 'crypto';
import { Reminder } from '../../domain/entities/Reminder.ts';
import {
  IDatabase,
  IEmailService,
  IPushService,
  NotificationDeliveryRecord,
} from '../../domain/repositories/Interfaces.ts';
import { DeadlineStatus, ReminderChannel } from '../../domain/value-objects/Enums.ts';
import {
  NotificationDeliveryDTO,
  ReminderDTO,
  SetReminderInput,
} from '../dtos/Contracts.ts';

export class ReminderSchedulerService {
  private readonly db: IDatabase;
  private readonly emailService: IEmailService;
  private readonly pushService: IPushService;

  constructor(db: IDatabase, emailService: IEmailService, pushService: IPushService) {
    this.db = db;
    this.emailService = emailService;
    this.pushService = pushService;
  }

  async listRemindersForUser(userId: string): Promise<(ReminderDTO & { deadlineTitle: string; subjectCode: string; dueDate: string })[]> {
    const deadlines = await this.db.deadlines.findAllByUserId(userId);
    const subjects = await this.db.subjects.findAllByUserId(userId);
    const subjectMap = new Map(subjects.map((s) => [s.id, s]));
    const deadlineMap = new Map(deadlines.map((d) => [d.id, d]));

    const allReminders = await this.db.reminders.findAll();
    return allReminders
      .filter((r) => deadlineMap.has(r.deadlineId))
      .map((r) => {
        const d = deadlineMap.get(r.deadlineId)!;
        const s = subjectMap.get(d.subjectId);
        return {
          ...r.toJSON(),
          deadlineTitle: d.title,
          subjectCode: s?.code ?? 'SUBJ',
          dueDate: d.dueDate,
        };
      })
      .sort((a, b) => Date.parse(a.remindAt) - Date.parse(b.remindAt));
  }

  async scheduleReminder(userId: string, input: SetReminderInput): Promise<ReminderDTO> {
    const deadline = await this.db.deadlines.findById(input.deadlineId);
    if (!deadline || deadline.userId !== userId) {
      throw new Error('Deadline not found.');
    }
    if (!input.remindAt || Number.isNaN(Date.parse(input.remindAt))) {
      throw new Error('A valid reminder date and time is required.');
    }
    if (Date.parse(input.remindAt) > Date.parse(deadline.dueDate)) {
      throw new Error('Reminder time must be before or equal to the deadline due date.');
    }

    const reminder = new Reminder({
      id: crypto.randomUUID(),
      remindAt: input.remindAt,
      channel: input.channel,
      isSent: false,
      deadlineId: deadline.id,
      createdAt: new Date().toISOString(),
    });

    await this.db.reminders.save(reminder);
    return reminder.toJSON();
  }

  async deleteReminder(userId: string, reminderId: string): Promise<void> {
    const all = await this.db.reminders.findAll();
    const target = all.find((r) => r.id === reminderId);
    if (!target) {
      throw new Error('Reminder not found.');
    }
    const deadline = await this.db.deadlines.findById(target.deadlineId);
    if (!deadline || deadline.userId !== userId) {
      throw new Error('Unauthorized to delete this reminder.');
    }
    await this.db.reminders.delete(reminderId);
  }

  async getDeliveriesForUser(userEmail: string): Promise<NotificationDeliveryDTO[]> {
    const all = await this.db.getDeliveries();
    return all
      .filter((d) => d.recipientEmail === userEmail)
      .sort((a, b) => Date.parse(b.sentAt) - Date.parse(a.sentAt));
  }

  async processDueReminders(now: Date = new Date()): Promise<NotificationDeliveryRecord[]> {
    // 1. Sync overdue status across all deadlines
    const allDeadlines = await this.db.deadlines.findAll();
    for (const d of allDeadlines) {
      if (d.syncOverdue(now)) {
        await this.db.deadlines.save(d);
      }
    }

    // 2. Dispatch due reminders where remindAt <= now and isSent === false
    const dueReminders = await this.db.reminders.findPendingDue(now);
    const dispatched: NotificationDeliveryRecord[] = [];

    for (const reminder of dueReminders) {
      const deadline = await this.db.deadlines.findById(reminder.deadlineId);
      if (!deadline || deadline.status === DeadlineStatus.COMPLETED) {
        reminder.markSent();
        await this.db.reminders.save(reminder);
        continue;
      }

      const user = await this.db.users.findById(deadline.userId);
      const subject = await this.db.subjects.findById(deadline.subjectId);
      if (!user) continue;

      const subjectCode = subject?.code ?? 'COURSE';

      if (
        reminder.channel === ReminderChannel.EMAIL ||
        reminder.channel === ReminderChannel.BOTH
      ) {
        const record = await this.emailService.sendReminderEmail({
          to: user.email,
          studentName: user.name,
          deadlineTitle: deadline.title,
          subjectCode,
          dueDate: deadline.dueDate,
          reminderId: reminder.id,
          deadlineId: deadline.id,
        });
        await this.db.recordDelivery(record);
        dispatched.push(record);
      }

      if (
        reminder.channel === ReminderChannel.PUSH ||
        reminder.channel === ReminderChannel.BOTH
      ) {
        const record = await this.pushService.sendPushNotification({
          userId: user.id,
          recipientEmail: user.email,
          deadlineTitle: deadline.title,
          subjectCode,
          dueDate: deadline.dueDate,
          reminderId: reminder.id,
          deadlineId: deadline.id,
        });
        await this.db.recordDelivery(record);
        dispatched.push(record);
      }

      reminder.markSent();
      await this.db.reminders.save(reminder);
    }

    return dispatched;
  }
}

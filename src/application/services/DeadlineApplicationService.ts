import crypto from 'crypto';
import { Deadline } from '../../domain/entities/Deadline.ts';
import { Reminder } from '../../domain/entities/Reminder.ts';
import { IDatabase, IEmailService } from '../../domain/repositories/Interfaces.ts';
import { DEADLINE_TYPE_LABELS, DeadlineStatus } from '../../domain/value-objects/Enums.ts';
import {
  AddDeadlineInput,
  DeadlineDTO,
  TransitionDeadlineInput,
  UpdateDeadlineInput,
} from '../dtos/Contracts.ts';

export class DeadlineApplicationService {
  private readonly db: IDatabase;
  private readonly emailService?: IEmailService;

  constructor(db: IDatabase, emailService?: IEmailService) {
    this.db = db;
    this.emailService = emailService;
  }

  async listDeadlines(
    userId: string,
    filters?: { subjectId?: string; status?: DeadlineStatus }
  ): Promise<DeadlineDTO[]> {
    const now = new Date();
    const deadlines = await this.db.deadlines.findAllByUserId(userId);
    const subjects = await this.db.subjects.findAllByUserId(userId);
    const subjectMap = new Map(subjects.map((s) => [s.id, s]));

    // Sync overdue state transitions automatically
    for (const d of deadlines) {
      if (d.syncOverdue(now)) {
        await this.db.deadlines.save(d);
      }
    }

    const filtered = deadlines.filter((d) => {
      if (filters?.subjectId && d.subjectId !== filters.subjectId) return false;
      if (filters?.status && d.status !== filters.status) return false;
      return true;
    });

    const results: DeadlineDTO[] = [];
    for (const d of filtered) {
      const reminders = await this.db.reminders.findByDeadlineId(d.id);
      const subject = subjectMap.get(d.subjectId);
      results.push({
        ...d.toJSON(),
        subjectCode: subject?.code,
        subjectName: subject?.name,
        instructor: subject?.instructor,
        reminders: reminders.map((r) => r.toJSON()),
      });
    }

    return results.sort((a, b) => Date.parse(a.dueDate) - Date.parse(b.dueDate));
  }

  async addDeadline(userId: string, input: AddDeadlineInput): Promise<DeadlineDTO> {
    const fieldErrors: Record<string, string> = {};
    if (!input.title?.trim()) fieldErrors.title = 'Title is required.';
    if (!input.dueDate || Number.isNaN(Date.parse(input.dueDate))) {
      fieldErrors.dueDate = 'A valid due date and time is required.';
    }
    if (!input.subjectId) fieldErrors.subjectId = 'Please select a subject.';
    if (!input.type) fieldErrors.type = 'Please select a deadline type.';

    if (input.reminder) {
      if (!input.reminder.remindAt || Number.isNaN(Date.parse(input.reminder.remindAt))) {
        fieldErrors.remindAt = 'A valid reminder date and time is required.';
      } else if (
        input.dueDate &&
        !Number.isNaN(Date.parse(input.dueDate)) &&
        Date.parse(input.reminder.remindAt) > Date.parse(input.dueDate)
      ) {
        fieldErrors.remindAt = 'Reminder time must be before or equal to the due date.';
      }
    }

    if (Object.keys(fieldErrors).length > 0) {
      const err = new Error('Please fill in all required fields.') as Error & {
        fieldErrors?: Record<string, string>;
      };
      err.fieldErrors = fieldErrors;
      throw err;
    }

    const subject = await this.db.subjects.findById(input.subjectId);
    if (!subject || subject.userId !== userId) {
      throw new Error('Selected subject does not exist.');
    }

    const nowIso = new Date().toISOString();
    const initialStatus =
      Date.parse(input.dueDate) < Date.now() ? DeadlineStatus.OVERDUE : DeadlineStatus.PENDING;

    const deadline = new Deadline({
      id: crypto.randomUUID(),
      title: input.title,
      description: input.description ?? '',
      dueDate: input.dueDate,
      status: initialStatus,
      type: input.type,
      subjectId: input.subjectId,
      userId,
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    await this.db.deadlines.save(deadline);

    const savedReminders = [];
    if (input.reminder) {
      const reminder = new Reminder({
        id: crypto.randomUUID(),
        remindAt: input.reminder.remindAt,
        channel: input.reminder.channel,
        isSent: false,
        deadlineId: deadline.id,
        createdAt: nowIso,
      });
      await this.db.reminders.save(reminder);
      savedReminders.push(reminder.toJSON());
    }

    if (this.emailService) {
      try {
        const user = await this.db.users.findById(userId);
        if (user) {
          const delivery = await this.emailService.sendTaskCreatedEmail({
            to: user.email,
            studentName: user.name,
            deadlineTitle: deadline.title,
            subjectCode: subject.code,
            subjectName: subject.name,
            deadlineType: DEADLINE_TYPE_LABELS[deadline.type] ?? deadline.type,
            dueDate: deadline.dueDate,
            deadlineId: deadline.id,
          });
          await this.db.recordDelivery(delivery);
        }
      } catch (err) {
        console.error('Task-created email dispatch error:', err);
      }
    }

    return {
      ...deadline.toJSON(),
      subjectCode: subject.code,
      subjectName: subject.name,
      instructor: subject.instructor,
      reminders: savedReminders,
    };
  }

  async updateDeadline(
    userId: string,
    deadlineId: string,
    input: UpdateDeadlineInput
  ): Promise<DeadlineDTO> {
    const deadline = await this.db.deadlines.findById(deadlineId);
    if (!deadline || deadline.userId !== userId) {
      throw new Error('Deadline not found.');
    }

    if (input.subjectId) {
      const subject = await this.db.subjects.findById(input.subjectId);
      if (!subject || subject.userId !== userId) {
        throw new Error('Selected subject not found.');
      }
    }

    deadline.updateDetails(input);
    await this.db.deadlines.save(deadline);

    const subject = await this.db.subjects.findById(deadline.subjectId);
    const reminders = await this.db.reminders.findByDeadlineId(deadline.id);

    return {
      ...deadline.toJSON(),
      subjectCode: subject?.code,
      subjectName: subject?.name,
      instructor: subject?.instructor,
      reminders: reminders.map((r) => r.toJSON()),
    };
  }

  async transitionDeadline(
    userId: string,
    deadlineId: string,
    input: TransitionDeadlineInput
  ): Promise<DeadlineDTO> {
    const deadline = await this.db.deadlines.findById(deadlineId);
    if (!deadline || deadline.userId !== userId) {
      throw new Error('Deadline not found.');
    }

    if (input.event === 'RESCHEDULE') {
      if (!input.newDueDate) {
        throw new Error('A new due date is required to reschedule an overdue deadline.');
      }
      deadline.reschedule(input.newDueDate);
    } else {
      deadline.applyTransition(input.event);
    }

    await this.db.deadlines.save(deadline);

    const subject = await this.db.subjects.findById(deadline.subjectId);
    const reminders = await this.db.reminders.findByDeadlineId(deadline.id);

    return {
      ...deadline.toJSON(),
      subjectCode: subject?.code,
      subjectName: subject?.name,
      instructor: subject?.instructor,
      reminders: reminders.map((r) => r.toJSON()),
    };
  }

  async deleteDeadline(userId: string, deadlineId: string): Promise<void> {
    const deadline = await this.db.deadlines.findById(deadlineId);
    if (!deadline || deadline.userId !== userId) {
      throw new Error('Deadline not found.');
    }
    await this.db.reminders.deleteByDeadlineId(deadlineId);
    await this.db.deadlines.delete(deadlineId);
  }
}
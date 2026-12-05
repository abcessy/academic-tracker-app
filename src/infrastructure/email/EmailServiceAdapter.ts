import crypto from 'crypto';
import {
  IEmailService,
  NotificationDeliveryRecord,
} from '../../domain/repositories/Interfaces.ts';

export class EmailServiceAdapter implements IEmailService {
  async sendReminderEmail(params: {
    to: string;
    studentName: string;
    deadlineTitle: string;
    subjectCode: string;
    dueDate: string;
    reminderId: string;
    deadlineId: string;
  }): Promise<NotificationDeliveryRecord> {
    const formattedDue = new Date(params.dueDate).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });

    return {
      id: crypto.randomUUID(),
      reminderId: params.reminderId,
      deadlineId: params.deadlineId,
      deadlineTitle: params.deadlineTitle,
      subjectCode: params.subjectCode,
      recipientEmail: params.to,
      channel: 'EMAIL',
      subjectLine: `[${params.subjectCode}] Deadline Reminder: ${params.deadlineTitle}`,
      body: `Hello ${params.studentName}, your ${params.subjectCode} deadline "${params.deadlineTitle}" is scheduled for ${formattedDue}.`,
      sentAt: new Date().toISOString(),
    };
  }
}

import crypto from 'crypto';
import {
  IPushService,
  NotificationDeliveryRecord,
} from '../../domain/repositories/Interfaces.ts';

export class PushServiceAdapter implements IPushService {
  async sendPushNotification(params: {
    userId: string;
    recipientEmail: string;
    deadlineTitle: string;
    subjectCode: string;
    dueDate: string;
    reminderId: string;
    deadlineId: string;
  }): Promise<NotificationDeliveryRecord> {
    const formattedDue = new Date(params.dueDate).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });

    return {
      id: crypto.randomUUID(),
      reminderId: params.reminderId,
      deadlineId: params.deadlineId,
      deadlineTitle: params.deadlineTitle,
      subjectCode: params.subjectCode,
      recipientEmail: params.recipientEmail,
      channel: 'PUSH',
      subjectLine: `${params.subjectCode} · Due ${formattedDue}`,
      body: `Push alert dispatched for "${params.deadlineTitle}".`,
      sentAt: new Date().toISOString(),
    };
  }
}

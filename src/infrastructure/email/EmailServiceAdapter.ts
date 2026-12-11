import crypto from 'crypto';
import {
  IEmailService,
  NotificationDeliveryRecord,
} from '../../domain/repositories/Interfaces.ts';

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatDueLabel(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function parseSender(rawFrom?: string): { name: string; email: string } {
  const trimmed = rawFrom?.trim() || '';
  const bracketMatch = trimmed.match(/^(.*)<([^>]+)>$/);
  if (bracketMatch) {
    return {
      name: bracketMatch[1].trim() || 'Academic Deadline Tracker',
      email: bracketMatch[2].trim(),
    };
  }
  return {
    name: 'Academic Deadline Tracker',
    email: trimmed,
  };
}

export class EmailServiceAdapter implements IEmailService {
  private async dispatchEmail(params: {
    to: string;
    toName: string;
    subject: string;
    text: string;
    html: string;
  }): Promise<void> {
    const brevoKey = process.env.BREVO_API_KEY?.trim();
    const resendKey = process.env.RESEND_API_KEY?.trim();

    if (brevoKey) {
      const sender = parseSender(process.env.EMAIL_FROM);
      if (!sender.email) {
        console.error(
          'Brevo email skipped: set EMAIL_FROM to your verified Brevo sender email.'
        );
        return;
      }
      try {
        const response = await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: {
            'api-key': brevoKey,
            'Content-Type': 'application/json',
            accept: 'application/json',
          },
          body: JSON.stringify({
            sender,
            to: [{ email: params.to, name: params.toName }],
            subject: params.subject,
            textContent: params.text,
            htmlContent: params.html,
          }),
        });
        if (!response.ok) {
          const errBody = await response.text().catch(() => '');
          console.error(
            `Brevo email delivery failed (${response.status}): ${errBody}`
          );
        }
      } catch (error) {
        console.error('Brevo email network error:', error);
      }
      return;
    }

    if (!resendKey) {
      return;
    }

    const from =
      process.env.EMAIL_FROM?.trim() ||
      'Academic Deadline Tracker <onboarding@resend.dev>';

    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [params.to],
          subject: params.subject,
          text: params.text,
          html: params.html,
        }),
      });

      if (!response.ok) {
        const errBody = await response.text().catch(() => '');
        console.error(
          `Resend email delivery failed (${response.status}): ${errBody}`
        );
      }
    } catch (error) {
      console.error('Resend email network error:', error);
    }
  }

  async sendTaskCreatedEmail(params: {
    to: string;
    studentName: string;
    deadlineTitle: string;
    subjectCode: string;
    subjectName: string;
    deadlineType: string;
    dueDate: string;
    deadlineId: string;
  }): Promise<NotificationDeliveryRecord> {
    const formattedDue = formatDueLabel(params.dueDate);
    const subjectLine = `[${params.subjectCode}] Task Created: ${params.deadlineTitle}`;
    const body = `Hello ${params.studentName}, your ${params.subjectCode} (${params.subjectName}) ${params.deadlineType} "${params.deadlineTitle}" has been added and is due on ${formattedDue}.`;

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0f172a; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <p style="font-size: 12px; font-weight: 600; color: #1d4ed8; margin: 0 0 8px;">ACADEMIC DEADLINE TRACKER</p>
        <h2 style="font-size: 18px; margin: 0 0 12px;">New Task Scheduled</h2>
        <p style="font-size: 14px; line-height: 1.5; color: #334155; margin: 0 0 16px;">
          Hello ${escapeHtml(params.studentName)}, your task has been saved to your workspace.
        </p>
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; font-size: 13px; line-height: 1.6;">
          <div><strong>Subject:</strong> ${escapeHtml(params.subjectCode)} — ${escapeHtml(params.subjectName)}</div>
          <div><strong>Task:</strong> ${escapeHtml(params.deadlineTitle)} (${escapeHtml(params.deadlineType)})</div>
          <div><strong>Due Date:</strong> ${escapeHtml(formattedDue)}</div>
        </div>
      </div>
    `;

    await this.dispatchEmail({
      to: params.to,
      toName: params.studentName,
      subject: subjectLine,
      text: body,
      html,
    });

    return {
      id: crypto.randomUUID(),
      reminderId: `task-created-${params.deadlineId}`,
      deadlineId: params.deadlineId,
      deadlineTitle: params.deadlineTitle,
      subjectCode: params.subjectCode,
      recipientEmail: params.to,
      channel: 'EMAIL',
      subjectLine,
      body,
      sentAt: new Date().toISOString(),
    };
  }

  async sendReminderEmail(params: {
    to: string;
    studentName: string;
    deadlineTitle: string;
    subjectCode: string;
    dueDate: string;
    reminderId: string;
    deadlineId: string;
  }): Promise<NotificationDeliveryRecord> {
    const formattedDue = formatDueLabel(params.dueDate);
    const subjectLine = `[${params.subjectCode}] Deadline Reminder: ${params.deadlineTitle}`;
    const body = `Hello ${params.studentName}, your ${params.subjectCode} deadline "${params.deadlineTitle}" is scheduled for ${formattedDue}.`;

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0f172a; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <p style="font-size: 12px; font-weight: 600; color: #d97706; margin: 0 0 8px;">DEADLINE REMINDER</p>
        <h2 style="font-size: 18px; margin: 0 0 12px;">${escapeHtml(params.deadlineTitle)}</h2>
        <p style="font-size: 14px; line-height: 1.5; color: #334155; margin: 0 0 16px;">
          Hello ${escapeHtml(params.studentName)}, this is your scheduled reminder for <strong>${escapeHtml(params.subjectCode)}</strong>.
        </p>
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; font-size: 13px;">
          <strong>Due Date:</strong> ${escapeHtml(formattedDue)}
        </div>
      </div>
    `;

    await this.dispatchEmail({
      to: params.to,
      toName: params.studentName,
      subject: subjectLine,
      text: body,
      html,
    });

    return {
      id: crypto.randomUUID(),
      reminderId: params.reminderId,
      deadlineId: params.deadlineId,
      deadlineTitle: params.deadlineTitle,
      subjectCode: params.subjectCode,
      recipientEmail: params.to,
      channel: 'EMAIL',
      subjectLine,
      body,
      sentAt: new Date().toISOString(),
    };
  }
}
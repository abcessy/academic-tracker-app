import { Deadline } from '../entities/Deadline.ts';
import { Reminder } from '../entities/Reminder.ts';
import { Subject } from '../entities/Subject.ts';
import { User } from '../entities/User.ts';
import { ReminderChannel } from '../value-objects/Enums.ts';

export interface NotificationDeliveryRecord {
  id: string;
  reminderId: string;
  deadlineId: string;
  deadlineTitle: string;
  subjectCode: string;
  recipientEmail: string;
  channel: 'EMAIL' | 'PUSH';
  subjectLine: string;
  body: string;
  sentAt: string;
}

export interface IUserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findByGoogleId(googleId: string): Promise<User | null>;
  save(user: User): Promise<User>;
}

export interface ISubjectRepository {
  findAllByUserId(userId: string): Promise<Subject[]>;
  findAll(): Promise<Subject[]>;
  findById(id: string): Promise<Subject | null>;
  save(subject: Subject): Promise<Subject>;
  delete(id: string): Promise<void>;
}

export interface IDeadlineRepository {
  findAllByUserId(userId: string): Promise<Deadline[]>;
  findAll(): Promise<Deadline[]>;
  findBySubjectId(subjectId: string): Promise<Deadline[]>;
  findById(id: string): Promise<Deadline | null>;
  save(deadline: Deadline): Promise<Deadline>;
  delete(id: string): Promise<void>;
}

export interface IReminderRepository {
  findAll(): Promise<Reminder[]>;
  findByDeadlineId(deadlineId: string): Promise<Reminder[]>;
  findPendingDue(now: Date): Promise<Reminder[]>;
  save(reminder: Reminder): Promise<Reminder>;
  deleteByDeadlineId(deadlineId: string): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface IGoogleAuth {
  validateTokenOrPayload(input: {
    accessToken?: string;
    email?: string;
    name?: string;
    googleId?: string;
    role?: string;
  }): Promise<{
    email: string;
    name: string;
    googleId: string;
  }>;
}

export interface IEmailService {
  sendTaskCreatedEmail(params: {
    to: string;
    studentName: string;
    deadlineTitle: string;
    subjectCode: string;
    subjectName: string;
    deadlineType: string;
    dueDate: string;
    deadlineId: string;
  }): Promise<NotificationDeliveryRecord>;
  sendReminderEmail(params: {
    to: string;
    studentName: string;
    deadlineTitle: string;
    subjectCode: string;
    dueDate: string;
    reminderId: string;
    deadlineId: string;
  }): Promise<NotificationDeliveryRecord>;
}

export interface IPushService {
  sendPushNotification(params: {
    userId: string;
    recipientEmail: string;
    deadlineTitle: string;
    subjectCode: string;
    dueDate: string;
    reminderId: string;
    deadlineId: string;
  }): Promise<NotificationDeliveryRecord>;
}

export interface IDatabase {
  users: IUserRepository;
  subjects: ISubjectRepository;
  deadlines: IDeadlineRepository;
  reminders: IReminderRepository;
  getDeliveries(): Promise<NotificationDeliveryRecord[]>;
  recordDelivery(record: NotificationDeliveryRecord): Promise<void>;
}

export interface IReminderSender {
  channel: ReminderChannel;
}
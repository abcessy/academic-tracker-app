import {
  DeadlineStatus,
  DeadlineType,
  ReminderChannel,
  UserRole,
} from '../../domain/value-objects/Enums.ts';
import { DeadlineTransitionEvent } from '../../domain/value-objects/DeadlineStateMachine.ts';

export interface UserDTO {
  id: string;
  email: string;
  name: string;
  googleId: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

export interface ClassSessionDTO {
  day: string;
  startTime: string;
  endTime: string;
}

export interface SubjectDTO {
  id: string;
  name: string;
  code: string;
  instructor: string;
  schedules?: ClassSessionDTO[];
  scheduleDays?: string;
  startTime?: string;
  userId: string;
  createdAt: string;
}

export interface ReminderDTO {
  id: string;
  remindAt: string;
  channel: ReminderChannel;
  isSent: boolean;
  deadlineId: string;
  createdAt: string;
}

export interface DeadlineDTO {
  id: string;
  title: string;
  description: string;
  dueDate: string;
  status: DeadlineStatus;
  type: DeadlineType;
  subjectId: string;
  subjectCode?: string;
  subjectName?: string;
  instructor?: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
  reminders: ReminderDTO[];
}

export interface NotificationDeliveryDTO {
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

export interface GoogleAuthInput {
  accessToken?: string;
  email?: string;
  name?: string;
  role?: UserRole;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role?: UserRole;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthSessionDTO {
  token: string;
  user: UserDTO;
}

export interface CreateSubjectInput {
  name: string;
  code: string;
  instructor: string;
  schedules?: ClassSessionDTO[];
  scheduleDays?: string;
  startTime?: string;
}

export interface UpdateSubjectInput {
  name?: string;
  code?: string;
  instructor?: string;
  schedules?: ClassSessionDTO[];
  scheduleDays?: string;
  startTime?: string;
}

export interface AddDeadlineInput {
  title: string;
  description: string;
  dueDate: string;
  type: DeadlineType;
  subjectId: string;
  reminder?: {
    remindAt: string;
    channel: ReminderChannel;
  };
}

export interface UpdateDeadlineInput {
  title?: string;
  description?: string;
  dueDate?: string;
  type?: DeadlineType;
  subjectId?: string;
}

export interface TransitionDeadlineInput {
  event: DeadlineTransitionEvent;
  newDueDate?: string;
}

export interface SetReminderInput {
  deadlineId: string;
  remindAt: string;
  channel: ReminderChannel;
}

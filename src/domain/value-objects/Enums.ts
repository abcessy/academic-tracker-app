export enum DeadlineStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  OVERDUE = 'OVERDUE',
}

export enum DeadlineType {
  ASSIGNMENT = 'ASSIGNMENT',
  PROJECT = 'PROJECT',
  EXAM = 'EXAM',
  QUIZ = 'QUIZ',
  OTHER = 'OTHER',
}

export enum ReminderChannel {
  EMAIL = 'EMAIL',
  PUSH = 'PUSH',
  BOTH = 'BOTH',
}

export enum UserRole {
  STUDENT = 'STUDENT',
  INSTRUCTOR = 'INSTRUCTOR',
}

export const DEADLINE_STATUS_LABELS: Record<DeadlineStatus, string> = {
  [DeadlineStatus.PENDING]: 'Pending',
  [DeadlineStatus.IN_PROGRESS]: 'In Progress',
  [DeadlineStatus.COMPLETED]: 'Completed',
  [DeadlineStatus.OVERDUE]: 'Overdue',
};

export const DEADLINE_TYPE_LABELS: Record<DeadlineType, string> = {
  [DeadlineType.ASSIGNMENT]: 'Assignment',
  [DeadlineType.PROJECT]: 'Project',
  [DeadlineType.EXAM]: 'Exam',
  [DeadlineType.QUIZ]: 'Quiz',
  [DeadlineType.OTHER]: 'Other',
};

export const REMINDER_CHANNEL_LABELS: Record<ReminderChannel, string> = {
  [ReminderChannel.EMAIL]: 'Email',
  [ReminderChannel.PUSH]: 'Push Notification',
  [ReminderChannel.BOTH]: 'Email & Push',
};

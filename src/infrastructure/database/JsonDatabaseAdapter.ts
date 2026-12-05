import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Deadline, DeadlineProps } from '../../domain/entities/Deadline.ts';
import { Reminder, ReminderProps } from '../../domain/entities/Reminder.ts';
import { Subject, SubjectProps } from '../../domain/entities/Subject.ts';
import { User, UserProps } from '../../domain/entities/User.ts';
import {
  IDatabase,
  IDeadlineRepository,
  IReminderRepository,
  ISubjectRepository,
  IUserRepository,
  NotificationDeliveryRecord,
} from '../../domain/repositories/Interfaces.ts';
import {
  DeadlineStatus,
  DeadlineType,
  ReminderChannel,
  UserRole,
} from '../../domain/value-objects/Enums.ts';

interface PersistedSchema {
  users: UserProps[];
  subjects: SubjectProps[];
  deadlines: DeadlineProps[];
  reminders: ReminderProps[];
  deliveries: NotificationDeliveryRecord[];
}

export class JsonDatabaseAdapter implements IDatabase {
  private readonly filePath: string;
  private data: PersistedSchema;

  readonly users: IUserRepository;
  readonly subjects: ISubjectRepository;
  readonly deadlines: IDeadlineRepository;
  readonly reminders: IReminderRepository;

  constructor(storagePath?: string) {
    this.filePath =
      storagePath ?? path.resolve(process.cwd(), '.data', 'academic-tracker.json');
    this.data = this.loadOrSeed();

    this.users = {
      findById: async (id) => {
        const row = this.data.users.find((u) => u.id === id);
        return row ? new User(row) : null;
      },
      findByEmail: async (email) => {
        const normalized = email.trim().toLowerCase();
        const row = this.data.users.find((u) => u.email.toLowerCase() === normalized);
        return row ? new User(row) : null;
      },
      findByGoogleId: async (googleId) => {
        const row = this.data.users.find((u) => u.googleId === googleId);
        return row ? new User(row) : null;
      },
      save: async (user) => {
        const idx = this.data.users.findIndex((u) => u.id === user.id);
        const raw = user.toJSON();
        if (idx >= 0) {
          this.data.users[idx] = raw;
        } else {
          this.data.users.push(raw);
        }
        this.persist();
        return user;
      },
    };

    this.subjects = {
      findAllByUserId: async (userId) =>
        this.data.subjects.filter((s) => s.userId === userId).map((s) => new Subject(s)),
      findAll: async () => this.data.subjects.map((s) => new Subject(s)),
      findById: async (id) => {
        const row = this.data.subjects.find((s) => s.id === id);
        return row ? new Subject(row) : null;
      },
      save: async (subject) => {
        const idx = this.data.subjects.findIndex((s) => s.id === subject.id);
        const raw = subject.toJSON();
        if (idx >= 0) {
          this.data.subjects[idx] = raw;
        } else {
          this.data.subjects.push(raw);
        }
        this.persist();
        return subject;
      },
      delete: async (id) => {
        this.data.subjects = this.data.subjects.filter((s) => s.id !== id);
        this.persist();
      },
    };

    this.deadlines = {
      findAllByUserId: async (userId) =>
        this.data.deadlines.filter((d) => d.userId === userId).map((d) => new Deadline(d)),
      findAll: async () => this.data.deadlines.map((d) => new Deadline(d)),
      findBySubjectId: async (subjectId) =>
        this.data.deadlines
          .filter((d) => d.subjectId === subjectId)
          .map((d) => new Deadline(d)),
      findById: async (id) => {
        const row = this.data.deadlines.find((d) => d.id === id);
        return row ? new Deadline(row) : null;
      },
      save: async (deadline) => {
        const idx = this.data.deadlines.findIndex((d) => d.id === deadline.id);
        const raw = deadline.toJSON();
        if (idx >= 0) {
          this.data.deadlines[idx] = raw;
        } else {
          this.data.deadlines.push(raw);
        }
        this.persist();
        return deadline;
      },
      delete: async (id) => {
        this.data.deadlines = this.data.deadlines.filter((d) => d.id !== id);
        this.persist();
      },
    };

    this.reminders = {
      findAll: async () => this.data.reminders.map((r) => new Reminder(r)),
      findByDeadlineId: async (deadlineId) =>
        this.data.reminders
          .filter((r) => r.deadlineId === deadlineId)
          .map((r) => new Reminder(r)),
      findPendingDue: async (now) =>
        this.data.reminders
          .filter((r) => !r.isSent && Date.parse(r.remindAt) <= now.getTime())
          .map((r) => new Reminder(r)),
      save: async (reminder) => {
        const idx = this.data.reminders.findIndex((r) => r.id === reminder.id);
        const raw = reminder.toJSON();
        if (idx >= 0) {
          this.data.reminders[idx] = raw;
        } else {
          this.data.reminders.push(raw);
        }
        this.persist();
        return reminder;
      },
      deleteByDeadlineId: async (deadlineId) => {
        this.data.reminders = this.data.reminders.filter(
          (r) => r.deadlineId !== deadlineId
        );
        this.persist();
      },
      delete: async (id) => {
        this.data.reminders = this.data.reminders.filter((r) => r.id !== id);
        this.persist();
      },
    };
  }

  async getDeliveries(): Promise<NotificationDeliveryRecord[]> {
    return [...this.data.deliveries];
  }

  async recordDelivery(record: NotificationDeliveryRecord): Promise<void> {
    this.data.deliveries.push(record);
    this.persist();
  }

  private loadOrSeed(): PersistedSchema {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (fs.existsSync(this.filePath)) {
      try {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(raw) as PersistedSchema;
        if (parsed && Array.isArray(parsed.users)) {
          let dirty = false;
          const demoUser = parsed.users.find(
            (u) => u.id === '11111111-1111-4111-8111-111111111111'
          );
          if (demoUser && !demoUser.passwordHash) {
            const demoSalt = 'baddie2026salt000000000000000000';
            demoUser.passwordHash = `${demoSalt}:${crypto
              .scryptSync('student123', demoSalt, 64)
              .toString('hex')}`;
            dirty = true;
          }
          const seedSchedules: Record<string, { day: string; startTime: string; endTime: string }[]> = {
            '22222222-2222-4222-8222-222222222201': [
              { day: 'Mon', startTime: '09:00', endTime: '10:30' },
              { day: 'Wed', startTime: '09:00', endTime: '10:30' },
            ],
            '22222222-2222-4222-8222-222222222202': [
              { day: 'Tue', startTime: '13:30', endTime: '15:00' },
              { day: 'Thu', startTime: '13:30', endTime: '15:00' },
            ],
            '22222222-2222-4222-8222-222222222203': [
              { day: 'Mon', startTime: '10:30', endTime: '11:30' },
              { day: 'Wed', startTime: '10:30', endTime: '11:30' },
              { day: 'Fri', startTime: '10:30', endTime: '11:30' },
            ],
            '22222222-2222-4222-8222-222222222204': [
              { day: 'Fri', startTime: '15:00', endTime: '17:00' },
            ],
          };
          for (const subj of parsed.subjects ?? []) {
            if (!Array.isArray(subj.schedules)) {
              const def = seedSchedules[subj.id];
              if (def) {
                subj.schedules = def;
                subj.scheduleDays = def.map((s) => s.day).join(', ');
                subj.startTime = def[0]?.startTime ?? '';
                dirty = true;
              }
            }
          }
          if (dirty) {
            fs.writeFileSync(this.filePath, JSON.stringify(parsed, null, 2), 'utf-8');
          }
          return parsed;
        }
      } catch {
        // Re-seed if file is corrupted
      }
    }

    const seeded = this.createSeedData();
    fs.writeFileSync(this.filePath, JSON.stringify(seeded, null, 2), 'utf-8');
    return seeded;
  }

  private persist(): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf-8');
  }

  private createSeedData(): PersistedSchema {
    const now = Date.now();
    const hour = 60 * 60 * 1000;
    const day = 24 * hour;
    const nowIso = new Date(now).toISOString();

    const userId = '11111111-1111-4111-8111-111111111111';
    const subj1 = '22222222-2222-4222-8222-222222222201';
    const subj2 = '22222222-2222-4222-8222-222222222202';
    const subj3 = '22222222-2222-4222-8222-222222222203';
    const subj4 = '22222222-2222-4222-8222-222222222204';

    const dl1 = '33333333-3333-4333-8333-333333333301';
    const dl2 = '33333333-3333-4333-8333-333333333302';
    const dl3 = '33333333-3333-4333-8333-333333333303';
    const dl4 = '33333333-3333-4333-8333-333333333304';
    const dl5 = '33333333-3333-4333-8333-333333333305';

    const demoSalt = 'baddie2026salt000000000000000000';
    const demoHash = `${demoSalt}:${crypto
      .scryptSync('student123', demoSalt, 64)
      .toString('hex')}`;

    return {
      users: [
        {
          id: userId,
          email: 'princessmorataaa@gmail.com',
          name: 'Princess Mae G. Morata',
          googleId: 'google-oauth2-princess-morata',
          passwordHash: demoHash,
          role: UserRole.STUDENT,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
      ],
      subjects: [
        {
          id: subj1,
          code: 'CC106B',
          name: 'Applications Development & Emerging Technologies',
          instructor: 'Prof. Elena Villanueva',
          schedules: [
            { day: 'Mon', startTime: '09:00', endTime: '10:30' },
            { day: 'Wed', startTime: '09:00', endTime: '10:30' },
          ],
          scheduleDays: 'Mon, Wed',
          startTime: '09:00',
          userId,
          createdAt: nowIso,
        },
        {
          id: subj2,
          code: 'IS412',
          name: 'Enterprise Architecture & Systems Integration',
          instructor: 'Prof. Marco Dela Cruz',
          schedules: [
            { day: 'Tue', startTime: '13:30', endTime: '15:00' },
            { day: 'Thu', startTime: '13:30', endTime: '15:00' },
          ],
          scheduleDays: 'Tue, Thu',
          startTime: '13:30',
          userId,
          createdAt: nowIso,
        },
        {
          id: subj3,
          code: 'IS415',
          name: 'IT Project Management & Quality Assurance',
          instructor: 'Prof. Clarisse Mendoza',
          schedules: [
            { day: 'Mon', startTime: '10:30', endTime: '11:30' },
            { day: 'Wed', startTime: '10:30', endTime: '11:30' },
            { day: 'Fri', startTime: '10:30', endTime: '11:30' },
          ],
          scheduleDays: 'Mon, Wed, Fri',
          startTime: '10:30',
          userId,
          createdAt: nowIso,
        },
        {
          id: subj4,
          code: 'CAP402',
          name: 'Capstone Project II — Implementation',
          instructor: 'Dr. Roberto Navarro',
          schedules: [{ day: 'Fri', startTime: '15:00', endTime: '17:00' }],
          scheduleDays: 'Fri',
          startTime: '15:00',
          userId,
          createdAt: nowIso,
        },
      ],
      deadlines: [
        {
          id: dl1,
          title: 'Build Academic Deadline Tracker MVP from Activity 7 Views',
          description:
            'Implement layered architecture (Presentation, Application, Domain, Infrastructure) with working Google Auth, state machine transitions, and reminder delivery.',
          dueDate: new Date(now + 18 * hour).toISOString(),
          status: DeadlineStatus.IN_PROGRESS,
          type: DeadlineType.PROJECT,
          subjectId: subj1,
          userId,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        {
          id: dl2,
          title: 'Peer Review Cross-View Consistency Audit',
          description:
            'Complete peer-review.md checklist verifying actors, state machine enums, and ERD cardinalities across all 11 diagrams.',
          dueDate: new Date(now + 2 * day).toISOString(),
          status: DeadlineStatus.PENDING,
          type: DeadlineType.ASSIGNMENT,
          subjectId: subj2,
          userId,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        {
          id: dl3,
          title: 'Midterm Practical Exam: Risk & Schedule Variance',
          description:
            'Covers Earned Value Management (CPI, SPI), critical path analysis, and sprint burndown remediation.',
          dueDate: new Date(now + 4 * day).toISOString(),
          status: DeadlineStatus.PENDING,
          type: DeadlineType.EXAM,
          subjectId: subj3,
          userId,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        {
          id: dl4,
          title: 'Database Migration & ERD Schema Verification Quiz',
          description:
            'Short assessment on crow-foot cardinality notation and PII column classification.',
          dueDate: new Date(now - 6 * hour).toISOString(),
          status: DeadlineStatus.OVERDUE,
          type: DeadlineType.QUIZ,
          subjectId: subj2,
          userId,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        {
          id: dl5,
          title: 'Submit Final Architecture Design Document (ADD)',
          description:
            'Export consolidated 11-view PDF with signed contribution log and AI disclosure.',
          dueDate: new Date(now - 2 * day).toISOString(),
          status: DeadlineStatus.COMPLETED,
          type: DeadlineType.ASSIGNMENT,
          subjectId: subj4,
          userId,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
      ],
      reminders: [
        {
          id: crypto.randomUUID(),
          remindAt: new Date(now + 12 * hour).toISOString(),
          channel: ReminderChannel.BOTH,
          isSent: false,
          deadlineId: dl1,
          createdAt: nowIso,
        },
        {
          id: crypto.randomUUID(),
          remindAt: new Date(now + 36 * hour).toISOString(),
          channel: ReminderChannel.EMAIL,
          isSent: false,
          deadlineId: dl2,
          createdAt: nowIso,
        },
      ],
      deliveries: [
        {
          id: crypto.randomUUID(),
          reminderId: 'seed-delivery-1',
          deadlineId: dl1,
          deadlineTitle: 'Build Academic Deadline Tracker MVP from Activity 7 Views',
          subjectCode: 'CC106B',
          recipientEmail: 'princessmorataaa@gmail.com',
          channel: 'EMAIL',
          subjectLine: '[CC106B] Upcoming Deadline: Build Academic Deadline Tracker MVP',
          body: 'Reminder: Your project for CC106B is due within 24 hours. Review your state transitions and verify all 10 use cases.',
          sentAt: new Date(now - 2 * hour).toISOString(),
        },
      ],
    };
  }
}

export interface ClassSessionSlot {
  day: string;
  startTime: string;
  endTime: string;
}

export interface SubjectProps {
  id: string;
  name: string;
  code: string;
  instructor: string;
  schedules?: ClassSessionSlot[];
  scheduleDays?: string;
  startTime?: string;
  userId: string;
  createdAt: string;
}

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const WEEKDAY_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function addNinetyMinutes(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const total = Math.min(23 * 60 + 59, h * 60 + m + 90);
  const endH = String(Math.floor(total / 60)).padStart(2, '0');
  const endM = String(total % 60).padStart(2, '0');
  return `${endH}:${endM}`;
}

function validateAndNormalizeSchedules(slots: ClassSessionSlot[]): ClassSessionSlot[] {
  const normalized: ClassSessionSlot[] = [];
  for (const slot of slots) {
    const day = slot.day?.trim();
    const startTime = slot.startTime?.trim();
    const endTime = slot.endTime?.trim();
    if (!day) {
      throw new Error('Each class schedule entry must specify a day.');
    }
    if (!startTime || !TIME_PATTERN.test(startTime)) {
      throw new Error(`Please provide a valid start time for ${day}.`);
    }
    if (!endTime || !TIME_PATTERN.test(endTime)) {
      throw new Error(`Please provide a valid end time for ${day}.`);
    }
    if (endTime <= startTime) {
      throw new Error(`End time for ${day} must be after its start time.`);
    }
    normalized.push({ day, startTime, endTime });
  }

  return normalized.sort((a, b) => {
    const dayDiff = WEEKDAY_ORDER.indexOf(a.day) - WEEKDAY_ORDER.indexOf(b.day);
    if (dayDiff !== 0) return dayDiff;
    return a.startTime.localeCompare(b.startTime);
  });
}

export class Subject {
  readonly id: string;
  name: string;
  code: string;
  instructor: string;
  schedules: ClassSessionSlot[];
  scheduleDays: string;
  startTime: string;
  readonly userId: string;
  readonly createdAt: string;

  constructor(props: SubjectProps) {
    if (!props.name.trim()) {
      throw new Error('Subject name is required.');
    }
    if (!props.code.trim()) {
      throw new Error('Subject code is required.');
    }
    if (!props.instructor.trim()) {
      throw new Error('Instructor name is required.');
    }

    let resolvedSchedules: ClassSessionSlot[] = [];
    if (Array.isArray(props.schedules)) {
      resolvedSchedules = validateAndNormalizeSchedules(props.schedules);
    } else if (props.scheduleDays || props.startTime) {
      const legacyStart =
        props.startTime && TIME_PATTERN.test(props.startTime.trim())
          ? props.startTime.trim()
          : '09:00';
      const legacyDays = (props.scheduleDays ?? '')
        .split(',')
        .map((d) => d.trim())
        .filter(Boolean);
      if (legacyDays.length > 0) {
        resolvedSchedules = validateAndNormalizeSchedules(
          legacyDays.map((day) => ({
            day,
            startTime: legacyStart,
            endTime: addNinetyMinutes(legacyStart),
          }))
        );
      }
    }

    this.id = props.id;
    this.name = props.name.trim();
    this.code = props.code.trim().toUpperCase();
    this.instructor = props.instructor.trim();
    this.schedules = resolvedSchedules;
    this.scheduleDays = resolvedSchedules.map((s) => s.day).join(', ');
    this.startTime = resolvedSchedules[0]?.startTime ?? '';
    this.userId = props.userId;
    this.createdAt = props.createdAt;
  }

  updateDetails(updates: {
    name?: string;
    code?: string;
    instructor?: string;
    schedules?: ClassSessionSlot[];
    scheduleDays?: string;
    startTime?: string;
  }): void {
    if (updates.name !== undefined) {
      if (!updates.name.trim()) {
        throw new Error('Subject name cannot be empty.');
      }
      this.name = updates.name.trim();
    }
    if (updates.code !== undefined) {
      if (!updates.code.trim()) {
        throw new Error('Subject code cannot be empty.');
      }
      this.code = updates.code.trim().toUpperCase();
    }
    if (updates.instructor !== undefined) {
      if (!updates.instructor.trim()) {
        throw new Error('Instructor name cannot be empty.');
      }
      this.instructor = updates.instructor.trim();
    }
    if (updates.schedules !== undefined) {
      this.schedules = validateAndNormalizeSchedules(updates.schedules);
      this.scheduleDays = this.schedules.map((s) => s.day).join(', ');
      this.startTime = this.schedules[0]?.startTime ?? '';
    }
  }

  toJSON(): SubjectProps {
    return {
      id: this.id,
      name: this.name,
      code: this.code,
      instructor: this.instructor,
      schedules: this.schedules,
      scheduleDays: this.scheduleDays,
      startTime: this.startTime,
      userId: this.userId,
      createdAt: this.createdAt,
    };
  }
}

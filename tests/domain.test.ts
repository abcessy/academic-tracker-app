import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { Deadline } from '../src/domain/entities/Deadline.ts';
import { Reminder } from '../src/domain/entities/Reminder.ts';
import { Subject } from '../src/domain/entities/Subject.ts';
import { DeadlineStateMachine } from '../src/domain/value-objects/DeadlineStateMachine.ts';
import {
  DeadlineStatus,
  DeadlineType,
  ReminderChannel,
} from '../src/domain/value-objects/Enums.ts';

const future = new Date(Date.now() + 86_400_000).toISOString();
const past = new Date(Date.now() - 86_400_000).toISOString();

const makeDeadline = (over: Record<string, unknown> = {}) =>
  new Deadline({
    id: 'd1',
    title: 'Midterm Project',
    description: '',
    dueDate: future,
    status: DeadlineStatus.PENDING,
    type: DeadlineType.PROJECT,
    subjectId: 's1',
    userId: 'u1',
    createdAt: future,
    updatedAt: future,
    ...over,
  } as never);

describe('DeadlineStateMachine', () => {
  it('PENDING -> IN_PROGRESS on START_WORKING', () => {
    assert.equal(
      DeadlineStateMachine.transition(DeadlineStatus.PENDING, 'START_WORKING'),
      DeadlineStatus.IN_PROGRESS
    );
  });
  it('PENDING and IN_PROGRESS can be marked complete', () => {
    for (const s of [DeadlineStatus.PENDING, DeadlineStatus.IN_PROGRESS]) {
      assert.equal(DeadlineStateMachine.transition(s, 'MARK_COMPLETE'), DeadlineStatus.COMPLETED);
    }
  });
  it('OVERDUE can be completed late or rescheduled to PENDING', () => {
    assert.equal(
      DeadlineStateMachine.transition(DeadlineStatus.OVERDUE, 'MARK_COMPLETE'),
      DeadlineStatus.COMPLETED
    );
    assert.equal(
      DeadlineStateMachine.transition(DeadlineStatus.OVERDUE, 'RESCHEDULE'),
      DeadlineStatus.PENDING
    );
  });
  it('COMPLETED is terminal (no events available)', () => {
    assert.deepEqual(DeadlineStateMachine.getAvailableEvents(DeadlineStatus.COMPLETED), []);
    assert.throws(() => DeadlineStateMachine.transition(DeadlineStatus.COMPLETED, 'START_WORKING'));
  });
  it('rejects invalid transitions with a descriptive error', () => {
    assert.throws(
      () => DeadlineStateMachine.transition(DeadlineStatus.IN_PROGRESS, 'START_WORKING'),
      /Invalid state transition/
    );
    assert.equal(DeadlineStateMachine.canTransition(DeadlineStatus.OVERDUE, 'START_WORKING'), false);
  });
});

describe('Deadline entity', () => {
  it('requires a title, a valid due date and a subject', () => {
    assert.throws(() => makeDeadline({ title: '   ' }), /title is required/i);
    assert.throws(() => makeDeadline({ dueDate: 'not-a-date' }), /valid due date/i);
    assert.throws(() => makeDeadline({ subjectId: '' }), /Subject is required/i);
  });
  it('trims the title and normalises due date to ISO', () => {
    const d = makeDeadline({ title: '  Quiz 1  ' });
    assert.equal(d.title, 'Quiz 1');
    assert.equal(d.dueDate, new Date(future).toISOString());
  });
  it('syncOverdue flips a past-due PENDING task to OVERDUE', () => {
    const d = makeDeadline({ dueDate: past });
    assert.equal(d.syncOverdue(), true);
    assert.equal(d.status, DeadlineStatus.OVERDUE);
  });
  it('syncOverdue never touches COMPLETED tasks', () => {
    const d = makeDeadline({ dueDate: past, status: DeadlineStatus.COMPLETED });
    assert.equal(d.syncOverdue(), false);
    assert.equal(d.status, DeadlineStatus.COMPLETED);
  });
  it('rescheduling an overdue task returns it to PENDING', () => {
    const d = makeDeadline({ dueDate: past, status: DeadlineStatus.OVERDUE });
    d.reschedule(future);
    assert.equal(d.status, DeadlineStatus.PENDING);
  });
});

describe('Subject entity', () => {
  const base = { id: 's1', name: 'Software Eng', code: 'cc106', instructor: 'Prof G', userId: 'u1', createdAt: past };
  it('upper-cases the subject code', () => {
    assert.equal(new Subject(base).code, 'CC106');
  });
  it('requires name, code and instructor', () => {
    assert.throws(() => new Subject({ ...base, name: '' }), /name is required/i);
    assert.throws(() => new Subject({ ...base, code: ' ' }), /code is required/i);
    assert.throws(() => new Subject({ ...base, instructor: '' }), /Instructor/i);
  });
  it('rejects a class slot whose end time is not after its start', () => {
    assert.throws(
      () => new Subject({ ...base, schedules: [{ day: 'Mon', startTime: '10:00', endTime: '09:00' }] }),
      /must be after/i
    );
  });
  it('sorts schedule slots by weekday', () => {
    const s = new Subject({
      ...base,
      schedules: [
        { day: 'Wed', startTime: '08:00', endTime: '09:00' },
        { day: 'Mon', startTime: '08:00', endTime: '09:00' },
      ],
    });
    assert.equal(s.scheduleDays, 'Mon, Wed');
  });
});

describe('Reminder entity', () => {
  it('requires a valid timestamp and a deadline reference', () => {
    const p = { id: 'r1', remindAt: future, channel: ReminderChannel.EMAIL, isSent: false, deadlineId: 'd1', createdAt: past };
    assert.throws(() => new Reminder({ ...p, remindAt: 'x' }), /valid reminder timestamp/i);
    assert.throws(() => new Reminder({ ...p, deadlineId: '' }), /Deadline reference/i);
  });
  it('markSent sets isSent', () => {
    const r = new Reminder({ id: 'r1', remindAt: future, channel: ReminderChannel.PUSH, isSent: false, deadlineId: 'd1', createdAt: past });
    r.markSent();
    assert.equal(r.isSent, true);
  });
});

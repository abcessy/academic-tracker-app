import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  CheckCircle2,
  Clock,
  Play,
  Trash2,
  X,
} from 'lucide-react';
import {
  DeadlineDTO,
  SetReminderInput,
  TransitionDeadlineInput,
} from '../../application/dtos/Contracts.ts';
import {
  DEADLINE_STATUS_LABELS,
  DEADLINE_TYPE_LABELS,
  DeadlineStatus,
  REMINDER_CHANNEL_LABELS,
  ReminderChannel,
} from '../../domain/value-objects/Enums.ts';
import { DeadlineStateMachine } from '../../domain/value-objects/DeadlineStateMachine.ts';

interface DeadlineDetailDrawerProps {
  deadline: DeadlineDTO | null;
  onClose: () => void;
  onEdit: (deadline: DeadlineDTO) => void;
  onDelete: (deadlineId: string) => Promise<void>;
  onTransition: (deadlineId: string, input: TransitionDeadlineInput) => Promise<unknown>;
  onScheduleReminder: (input: SetReminderInput) => Promise<unknown>;
  onDeleteReminder: (reminderId: string) => Promise<void>;
}

function toLocalDatetimeInput(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export const DeadlineDetailDrawer: React.FC<DeadlineDetailDrawerProps> = ({
  deadline,
  onClose,
  onEdit,
  onDelete,
  onTransition,
  onScheduleReminder,
  onDeleteReminder,
}) => {
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [showReschedule, setShowReschedule] = useState(false);
  const [remindAt, setRemindAt] = useState('');
  const [channel, setChannel] = useState<ReminderChannel>(ReminderChannel.BOTH);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!deadline) return;
    setErrorMsg(null);
    setShowReschedule(false);
    const nextDue = new Date(Date.now() + 48 * 60 * 60 * 1000);
    setRescheduleDate(toLocalDatetimeInput(nextDue.toISOString()));
    const defaultRem = new Date(
      Math.max(Date.now() + 60 * 60 * 1000, Date.parse(deadline.dueDate) - 12 * 60 * 60 * 1000)
    );
    setRemindAt(toLocalDatetimeInput(defaultRem.toISOString()));
  }, [deadline]);

  if (!deadline) return null;

  const availableEvents = DeadlineStateMachine.getAvailableEvents(deadline.status);

  const handleTransition = async (event: 'START_WORKING' | 'MARK_COMPLETE' | 'RESCHEDULE') => {
    setErrorMsg(null);
    setBusy(true);
    try {
      if (event === 'RESCHEDULE') {
        if (!rescheduleDate) {
          setErrorMsg('Select a new due date to reschedule.');
          setBusy(false);
          return;
        }
        await onTransition(deadline.id, {
          event: 'RESCHEDULE',
          newDueDate: new Date(rescheduleDate).toISOString(),
        });
        setShowReschedule(false);
      } else {
        await onTransition(deadline.id, { event });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Transition failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!remindAt) {
      setErrorMsg('Please choose a reminder date and time.');
      return;
    }
    setBusy(true);
    try {
      await onScheduleReminder({
        deadlineId: deadline.id,
        remindAt: new Date(remindAt).toISOString(),
        channel,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not schedule reminder.');
    } finally {
      setBusy(false);
    }
  };

  const formattedDue = new Date(deadline.dueDate).toLocaleString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35" role="dialog" aria-modal="true">
      <div className="w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-mono text-slate-500">
              {deadline.subjectCode || 'COURSE'} · {DEADLINE_TYPE_LABELS[deadline.type]}
            </p>
            <h2 className="text-base font-semibold text-slate-900 truncate mt-0.5">
              {deadline.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close detail drawer"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          {/* Metadata Summary */}
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Status</span>
              <span className="font-medium text-slate-900 flex items-center gap-1.5">
                {deadline.status === DeadlineStatus.COMPLETED && (
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
                )}
                {deadline.status === DeadlineStatus.OVERDUE && (
                  <AlertTriangle className="w-4 h-4 text-[#DC2626]" />
                )}
                {deadline.status === DeadlineStatus.IN_PROGRESS && (
                  <Play className="w-4 h-4 text-[#1D4ED8]" />
                )}
                {deadline.status === DeadlineStatus.PENDING && (
                  <Clock className="w-4 h-4 text-slate-500" />
                )}
                <span>{DEADLINE_STATUS_LABELS[deadline.status]}</span>
              </span>
            </div>

            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Due Date</span>
              <span className="font-mono text-xs tabular-nums text-slate-900">
                {formattedDue}
              </span>
            </div>

            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Subject</span>
              <span className="text-slate-900 text-right">
                {deadline.subjectCode} · {deadline.subjectName}
              </span>
            </div>

            {deadline.instructor && (
              <div className="flex items-center justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Instructor</span>
                <span className="text-slate-900">{deadline.instructor}</span>
              </div>
            )}
          </div>

          {deadline.description && (
            <div>
              <h3 className="text-xs font-semibold text-slate-700 mb-1.5">Description</h3>
              <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">
                {deadline.description}
              </p>
            </div>
          )}

          {/* State Machine Transitions */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <h3 className="text-xs font-semibold text-slate-700">Task Transitions</h3>
            <div className="flex flex-wrap gap-2">
              {availableEvents.includes('START_WORKING') && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleTransition('START_WORKING')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Start Working</span>
                </button>
              )}

              {availableEvents.includes('MARK_COMPLETE') && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleTransition('MARK_COMPLETE')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#16A34A] hover:bg-emerald-700 rounded-lg cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {deadline.status === DeadlineStatus.OVERDUE
                      ? 'Mark Complete Late'
                      : 'Mark Complete'}
                  </span>
                </button>
              )}

              {availableEvents.includes('RESCHEDULE') && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setShowReschedule((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1D4ED8] bg-blue-50 hover:bg-blue-100 rounded-lg cursor-pointer"
                >
                  <CalendarClock className="w-3.5 h-3.5" />
                  <span>Reschedule Deadline</span>
                </button>
              )}

              {deadline.status === DeadlineStatus.COMPLETED && (
                <p className="text-xs text-slate-500">
                  This task is completed and archived.
                </p>
              )}
            </div>

            {showReschedule && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
                <label className="block text-xs font-medium text-slate-700">
                  New Due Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  value={rescheduleDate}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowReschedule(false)}
                    className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleTransition('RESCHEDULE')}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg cursor-pointer"
                  >
                    Confirm Reschedule
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Reminders for this Deadline */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-700">
                Scheduled Reminders ({deadline.reminders.length})
              </h3>
            </div>

            {deadline.reminders.length === 0 ? (
              <p className="text-xs text-slate-500">No reminders scheduled yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {deadline.reminders.map((rem) => (
                  <li
                    key={rem.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-mono tabular-nums text-slate-900">
                        {new Date(rem.remindAt).toLocaleString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </p>
                      <p className="text-slate-500 mt-0.5">
                        {REMINDER_CHANNEL_LABELS[rem.channel]} ·{' '}
                        {rem.isSent ? 'Delivered' : 'Scheduled'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteReminder(rem.id)}
                      aria-label="Cancel reminder"
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded-md cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {deadline.status !== DeadlineStatus.COMPLETED && (
              <form onSubmit={handleAddReminder} className="space-y-2.5 pt-2">
                <p className="text-xs font-medium text-slate-700 flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-slate-500" />
                  <span>Add Reminder</span>
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="datetime-local"
                    value={remindAt}
                    onChange={(e) => setRemindAt(e.target.value)}
                    className="px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                  />
                  <select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value as ReminderChannel)}
                    className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                  >
                    {Object.values(ReminderChannel).map((ch) => (
                      <option key={ch} value={ch}>
                        {REMINDER_CHANNEL_LABELS[ch]}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2 px-3 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  Schedule Reminder
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={async () => {
              await onDelete(deadline.id);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onEdit(deadline);
            }}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            Edit Details
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import {
  AddDeadlineInput,
  DeadlineDTO,
  SubjectDTO,
  UpdateDeadlineInput,
} from '../../application/dtos/Contracts.ts';
import {
  DEADLINE_TYPE_LABELS,
  DeadlineType,
  REMINDER_CHANNEL_LABELS,
  ReminderChannel,
} from '../../domain/value-objects/Enums.ts';
import { ApiError } from '../hooks/useTrackerApi.ts';

interface DeadlineFormModalProps {
  open: boolean;
  editingDeadline: DeadlineDTO | null;
  subjects: SubjectDTO[];
  defaultSubjectId?: string;
  onClose: () => void;
  onCreate: (input: AddDeadlineInput) => Promise<unknown>;
  onUpdate: (deadlineId: string, input: UpdateDeadlineInput) => Promise<unknown>;
}

function toLocalDatetimeInput(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export const DeadlineFormModal: React.FC<DeadlineFormModalProps> = ({
  open,
  editingDeadline,
  subjects,
  defaultSubjectId,
  onClose,
  onCreate,
  onUpdate,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [type, setType] = useState<DeadlineType>(DeadlineType.ASSIGNMENT);
  const [dueDate, setDueDate] = useState('');
  const [enableReminder, setEnableReminder] = useState(true);
  const [remindAt, setRemindAt] = useState('');
  const [channel, setChannel] = useState<ReminderChannel>(ReminderChannel.BOTH);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFieldErrors({});
    setFormError(null);

    if (editingDeadline) {
      setTitle(editingDeadline.title);
      setDescription(editingDeadline.description);
      setSubjectId(editingDeadline.subjectId);
      setType(editingDeadline.type);
      setDueDate(toLocalDatetimeInput(editingDeadline.dueDate));
      setEnableReminder(false);
      setRemindAt('');
    } else {
      const defaultDue = new Date(Date.now() + 48 * 60 * 60 * 1000);
      const defaultRem = new Date(defaultDue.getTime() - 24 * 60 * 60 * 1000);
      setTitle('');
      setDescription('');
      setSubjectId(defaultSubjectId || subjects[0]?.id || '');
      setType(DeadlineType.ASSIGNMENT);
      setDueDate(toLocalDatetimeInput(defaultDue.toISOString()));
      setEnableReminder(true);
      setRemindAt(toLocalDatetimeInput(defaultRem.toISOString()));
      setChannel(ReminderChannel.BOTH);
    }
  }, [open, editingDeadline, subjects, defaultSubjectId]);

  if (!open) return null;

  const applyReminderPreset = (hoursBefore: number) => {
    if (!dueDate) return;
    const dueMs = Date.parse(dueDate);
    if (Number.isNaN(dueMs)) return;
    const target = new Date(dueMs - hoursBefore * 60 * 60 * 1000);
    setRemindAt(toLocalDatetimeInput(target.toISOString()));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    if (!title.trim()) errors.title = 'Title is required.';
    if (!subjectId) errors.subjectId = 'Please select a subject.';
    if (!dueDate) errors.dueDate = 'Due date and time are required.';

    if (!editingDeadline && enableReminder) {
      if (!remindAt) {
        errors.remindAt = 'Reminder date and time are required.';
      } else if (dueDate && Date.parse(remindAt) > Date.parse(dueDate)) {
        errors.remindAt = 'Reminder time must be before or equal to the due date.';
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError('Please fill in all required fields before saving.');
      return;
    }

    setSubmitting(true);
    setFieldErrors({});
    setFormError(null);

    try {
      const dueIso = new Date(dueDate).toISOString();
      if (editingDeadline) {
        await onUpdate(editingDeadline.id, {
          title: title.trim(),
          description: description.trim(),
          subjectId,
          type,
          dueDate: dueIso,
        });
      } else {
        await onCreate({
          title: title.trim(),
          description: description.trim(),
          subjectId,
          type,
          dueDate: dueIso,
          reminder: enableReminder
            ? {
                remindAt: new Date(remindAt).toISOString(),
                channel,
              }
            : undefined,
        });
      }
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
        if (err.fieldErrors) setFieldErrors(err.fieldErrors);
      } else {
        setFormError('Unable to save deadline. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40"
      role="dialog"
      aria-modal="true"
      aria-labelledby="deadline-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="deadline-modal-title" className="text-base font-semibold text-slate-900">
            {editingDeadline ? 'Edit Deadline' : 'Add Deadline'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="dl-title"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Task Title *
            </label>
            <input
              id="dl-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., UML Sequence Diagram Submission"
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
            />
            {fieldErrors.title && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.title}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="dl-subject"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Subject *
              </label>
              <select
                id="dl-subject"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
              >
                <option value="">Select subject</option>
                {subjects.map((subj) => (
                  <option key={subj.id} value={subj.id}>
                    {subj.code} — {subj.name}
                  </option>
                ))}
              </select>
              {fieldErrors.subjectId && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.subjectId}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="dl-type"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Type *
              </label>
              <select
                id="dl-type"
                value={type}
                onChange={(e) => setType(e.target.value as DeadlineType)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
              >
                {Object.values(DeadlineType).map((t) => (
                  <option key={t} value={t}>
                    {DEADLINE_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="dl-due"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Due Date &amp; Time *
            </label>
            <input
              id="dl-due"
              type="datetime-local"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3.5 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
            />
            {fieldErrors.dueDate && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.dueDate}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="dl-desc"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Description / Notes
            </label>
            <textarea
              id="dl-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Submission guidelines, rubric details, or deliverables..."
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
            />
          </div>

          {!editingDeadline && (
            <div className="pt-3 border-t border-slate-200 space-y-3">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={enableReminder}
                  onChange={(e) => setEnableReminder(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                />
                <span className="text-sm font-medium text-slate-800">
                  Schedule a reminder for this deadline
                </span>
              </label>

              {enableReminder && (
                <div className="space-y-3 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-slate-500">Quick preset:</span>
                    <button
                      type="button"
                      onClick={() => applyReminderPreset(1)}
                      className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                    >
                      1 hour before
                    </button>
                    <button
                      type="button"
                      onClick={() => applyReminderPreset(24)}
                      className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                    >
                      24 hours before
                    </button>
                    <button
                      type="button"
                      onClick={() => applyReminderPreset(48)}
                      className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                    >
                      2 days before
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="dl-remind-at"
                        className="block text-xs font-medium text-slate-700 mb-1"
                      >
                        Remind At *
                      </label>
                      <input
                        id="dl-remind-at"
                        type="datetime-local"
                        value={remindAt}
                        onChange={(e) => setRemindAt(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                      />
                      {fieldErrors.remindAt && (
                        <p className="mt-1 text-xs text-red-600">{fieldErrors.remindAt}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="dl-channel"
                        className="block text-xs font-medium text-slate-700 mb-1"
                      >
                        Delivery Channel
                      </label>
                      <select
                        id="dl-channel"
                        value={channel}
                        onChange={(e) => setChannel(e.target.value as ReminderChannel)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                      >
                        {Object.values(ReminderChannel).map((ch) => (
                          <option key={ch} value={ch}>
                            {REMINDER_CHANNEL_LABELS[ch]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {submitting
                ? 'Saving...'
                : editingDeadline
                ? 'Save Changes'
                : 'Save Deadline'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import {
  ClassSessionDTO,
  CreateSubjectInput,
  SubjectDTO,
  UpdateSubjectInput,
} from '../../application/dtos/Contracts.ts';
import { ApiError } from '../hooks/useTrackerApi.ts';

interface SubjectModalProps {
  open: boolean;
  editingSubject: SubjectDTO | null;
  onClose: () => void;
  onCreate: (input: CreateSubjectInput) => Promise<unknown>;
  onUpdate: (subjectId: string, input: UpdateSubjectInput) => Promise<unknown>;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function addNinetyMinutes(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return '10:30';
  const total = Math.min(23 * 60 + 59, h * 60 + m + 90);
  const endH = String(Math.floor(total / 60)).padStart(2, '0');
  const endM = String(total % 60).padStart(2, '0');
  return `${endH}:${endM}`;
}

export const SubjectModal: React.FC<SubjectModalProps> = ({
  open,
  editingSubject,
  onClose,
  onCreate,
  onUpdate,
}) => {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [instructor, setInstructor] = useState('');
  const [schedules, setSchedules] = useState<ClassSessionDTO[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    if (editingSubject) {
      setCode(editingSubject.code);
      setName(editingSubject.name);
      setInstructor(editingSubject.instructor);
      if (Array.isArray(editingSubject.schedules) && editingSubject.schedules.length > 0) {
        setSchedules(editingSubject.schedules.map((s) => ({ ...s })));
      } else if (editingSubject.scheduleDays) {
        const baseStart = editingSubject.startTime || '09:00';
        const baseEnd = addNinetyMinutes(baseStart);
        const days = editingSubject.scheduleDays
          .split(',')
          .map((d) => d.trim())
          .filter((d) => WEEKDAYS.includes(d));
        setSchedules(days.map((day) => ({ day, startTime: baseStart, endTime: baseEnd })));
      } else {
        setSchedules([]);
      }
    } else {
      setCode('');
      setName('');
      setInstructor('');
      setSchedules([]);
    }
  }, [open, editingSubject]);

  if (!open) return null;

  const isDaySelected = (day: string) => schedules.some((s) => s.day === day);

  const toggleDay = (day: string) => {
    setSchedules((prev) => {
      if (prev.some((s) => s.day === day)) {
        return prev.filter((s) => s.day !== day);
      }
      const last = prev[prev.length - 1];
      const nextSlot: ClassSessionDTO = {
        day,
        startTime: last?.startTime || '09:00',
        endTime: last?.endTime || '10:30',
      };
      return [...prev, nextSlot].sort(
        (a, b) => WEEKDAYS.indexOf(a.day) - WEEKDAYS.indexOf(b.day)
      );
    });
  };

  const updateSlotTime = (
    day: string,
    field: 'startTime' | 'endTime',
    value: string
  ) => {
    setSchedules((prev) =>
      prev.map((slot) => (slot.day === day ? { ...slot, [field]: value } : slot))
    );
  };

  const applyFirstTimeToAll = () => {
    if (schedules.length < 2) return;
    const first = schedules[0];
    setSchedules((prev) =>
      prev.map((slot) => ({
        ...slot,
        startTime: first.startTime,
        endTime: first.endTime,
      }))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!code.trim() || !name.trim() || !instructor.trim()) {
      setErrorMsg('Please fill in subject code, name, and instructor.');
      return;
    }

    for (const slot of schedules) {
      if (!slot.startTime || !slot.endTime) {
        setErrorMsg(`Please set both start and end time for ${slot.day}.`);
        return;
      }
      if (slot.endTime <= slot.startTime) {
        setErrorMsg(`End time for ${slot.day} must be after start time.`);
        return;
      }
    }

    setSubmitting(true);
    try {
      if (editingSubject) {
        await onUpdate(editingSubject.id, {
          code,
          name,
          instructor,
          schedules,
        });
      } else {
        await onCreate({
          code,
          name,
          instructor,
          schedules,
        });
      }
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Unable to save subject.');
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
      aria-labelledby="subject-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="subject-modal-title" className="text-base font-semibold text-slate-900">
            {editingSubject ? `Edit ${editingSubject.code}` : 'Add Subject'}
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
          {errorMsg && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label htmlFor="subj-code" className="block text-xs font-medium text-slate-700 mb-1">
              Course Code *
            </label>
            <input
              id="subj-code"
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g., CC106B"
              className="w-full px-3.5 py-2 text-sm font-mono uppercase bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
            />
          </div>

          <div>
            <label htmlFor="subj-name" className="block text-xs font-medium text-slate-700 mb-1">
              Subject Name *
            </label>
            <input
              id="subj-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Applications Development"
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
            />
          </div>

          <div>
            <label htmlFor="subj-instructor" className="block text-xs font-medium text-slate-700 mb-1">
              Instructor *
            </label>
            <input
              id="subj-instructor"
              type="text"
              value={instructor}
              onChange={(e) => setInstructor(e.target.value)}
              placeholder="e.g., Prof. Elena Villanueva"
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-3">
            <div>
              <span className="block text-xs font-medium text-slate-700 mb-1.5">
                Class Days (select days to set start &amp; end time)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAYS.map((day) => {
                  const active = isDaySelected(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleDay(day)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>

            {schedules.length > 0 && (
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-700">
                    Schedule Times
                  </span>
                  {schedules.length > 1 && (
                    <button
                      type="button"
                      onClick={applyFirstTimeToAll}
                      className="text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      Apply {schedules[0].day} time to all
                    </button>
                  )}
                </div>

                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {schedules.map((slot) => (
                    <div
                      key={slot.day}
                      className="p-2.5 flex flex-wrap sm:flex-nowrap items-center gap-2.5"
                    >
                      <span className="w-9 text-xs font-mono font-semibold text-slate-800 shrink-0">
                        {slot.day}
                      </span>

                      <div className="flex items-center gap-1.5 flex-1 min-w-[210px]">
                        <label className="sr-only" htmlFor={`start-${slot.day}`}>
                          {slot.day} start time
                        </label>
                        <input
                          id={`start-${slot.day}`}
                          type="time"
                          value={slot.startTime}
                          onChange={(e) =>
                            updateSlotTime(slot.day, 'startTime', e.target.value)
                          }
                          className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                        />
                        <span className="text-xs text-slate-400 shrink-0">to</span>
                        <label className="sr-only" htmlFor={`end-${slot.day}`}>
                          {slot.day} end time
                        </label>
                        <input
                          id={`end-${slot.day}`}
                          type="time"
                          value={slot.endTime}
                          onChange={(e) =>
                            updateSlotTime(slot.day, 'endTime', e.target.value)
                          }
                          className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleDay(slot.day)}
                        aria-label={`Remove ${slot.day}`}
                        className="p-1 text-slate-400 hover:text-red-600 rounded-md shrink-0 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {submitting
                ? 'Saving...'
                : editingSubject
                ? 'Save Changes'
                : 'Save Subject'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

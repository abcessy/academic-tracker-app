import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Clock,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  ClassSessionDTO,
  DeadlineDTO,
  SubjectDTO,
} from '../../application/dtos/Contracts.ts';
import { DeadlineStatus } from '../../domain/value-objects/Enums.ts';

interface SubjectsPageProps {
  subjects: SubjectDTO[];
  deadlines: DeadlineDTO[];
  onOpenAddSubject: () => void;
  onEditSubject: (subject: SubjectDTO) => void;
  onViewSubjectDeadlines: (subjectId: string) => void;
  onAddDeadlineForSubject: (subjectId: string) => void;
  onDeleteSubject: (subjectId: string) => Promise<void>;
}

function formatTime12h(hhmm?: string): string | null {
  if (!hhmm || !hhmm.includes(':')) return null;
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

function getEffectiveSchedules(subj: SubjectDTO): ClassSessionDTO[] {
  if (Array.isArray(subj.schedules) && subj.schedules.length > 0) {
    return subj.schedules;
  }
  if (subj.scheduleDays && subj.startTime) {
    return subj.scheduleDays
      .split(',')
      .map((d) => d.trim())
      .filter(Boolean)
      .map((day) => ({
        day,
        startTime: subj.startTime!,
        endTime: '',
      }));
  }
  return [];
}

export const SubjectsPage: React.FC<SubjectsPageProps> = ({
  subjects,
  deadlines,
  onOpenAddSubject,
  onEditSubject,
  onViewSubjectDeadlines,
  onAddDeadlineForSubject,
  onDeleteSubject,
}) => {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleDelete = async (subjectId: string) => {
    setErrorMsg(null);
    try {
      await onDeleteSubject(subjectId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete subject.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[1.65rem] font-bold tracking-tight text-slate-900">
            Enrolled Subjects
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage course details, per-day class schedules, and linked deadline progress.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAddSubject}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Add Subject</span>
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {subjects.length === 0 ? (
        <div className="bg-white border border-slate-200/90 rounded-xl p-12 text-center">
          <div className="w-10 h-10 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center mx-auto mb-3">
            <BookOpen className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-slate-900">No subjects added yet</p>
          <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
            Add your courses with their class days and start/end times to organize your semester.
          </p>
          <button
            type="button"
            onClick={onOpenAddSubject}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add First Subject</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {subjects.map((subj) => {
            const linked = deadlines.filter((d) => d.subjectId === subj.id);
            const activeCount = linked.filter(
              (d) => d.status !== DeadlineStatus.COMPLETED
            ).length;
            const completedCount = linked.filter(
              (d) => d.status === DeadlineStatus.COMPLETED
            ).length;
            const overdueCount = linked.filter(
              (d) => d.status === DeadlineStatus.OVERDUE
            ).length;
            const sessions = getEffectiveSchedules(subj);
            const completionPct =
              linked.length > 0 ? Math.round((completedCount / linked.length) * 100) : 0;

            return (
              <div
                key={subj.id}
                className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="font-mono text-xs font-semibold text-[#1D4ED8]">
                        {subj.code}
                      </span>
                      <h2 className="mt-1 text-base font-semibold text-slate-900 leading-snug">
                        {subj.name}
                      </h2>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEditSubject(subj)}
                        aria-label={`Edit ${subj.code}`}
                        title="Edit subject & schedule"
                        className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(subj.id)}
                        aria-label={`Delete ${subj.code}`}
                        title="Delete subject"
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{subj.instructor}</p>

                  {/* Per-day schedule lines */}
                  <div className="mt-3.5 pt-3 border-t border-slate-100 space-y-1.5">
                    {sessions.length > 0 ? (
                      sessions.map((slot) => {
                        const start = formatTime12h(slot.startTime);
                        const end = formatTime12h(slot.endTime);
                        return (
                          <div
                            key={`${slot.day}-${slot.startTime}`}
                            className="flex items-center gap-2 text-xs text-slate-600 font-mono tabular-nums"
                          >
                            <Clock
                              className="w-3.5 h-3.5 text-slate-400 shrink-0"
                              aria-hidden="true"
                            />
                            <span className="font-semibold text-slate-800 w-8">
                              {slot.day}
                            </span>
                            <span>
                              {start}
                              {end ? ` – ${end}` : ''}
                            </span>
                          </div>
                        );
                      })
                    ) : (
                      <div className="flex items-center gap-1.5 text-xs text-slate-500">
                        <Clock
                          className="w-3.5 h-3.5 text-slate-400 shrink-0"
                          aria-hidden="true"
                        />
                        <button
                          type="button"
                          onClick={() => onEditSubject(subj)}
                          className="hover:text-[#1D4ED8] hover:underline cursor-pointer"
                        >
                          Set class schedule
                        </button>
                      </div>
                    )}
                  </div>

                  {linked.length > 0 && (
                    <div className="mt-3.5 space-y-1">
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>Coursework progress</span>
                        <span className="font-mono tabular-nums text-slate-700">
                          {completedCount}/{linked.length} done
                        </span>
                      </div>
                      <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#16A34A] rounded-full transition-all duration-300"
                          style={{ width: `${completionPct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2.5 text-xs text-slate-600 font-mono tabular-nums">
                    <span>{activeCount} active</span>
                    <span aria-hidden="true">·</span>
                    <span className={overdueCount > 0 ? 'text-[#DC2626] font-medium' : ''}>
                      {overdueCount} overdue
                    </span>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => onAddDeadlineForSubject(subj.id)}
                      className="text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap cursor-pointer"
                    >
                      + Add Task
                    </button>
                    <button
                      type="button"
                      onClick={() => onViewSubjectDeadlines(subj.id)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>View Deadlines</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

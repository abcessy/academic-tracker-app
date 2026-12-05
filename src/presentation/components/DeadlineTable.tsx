import React from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  Pencil,
  Play,
  Trash2,
} from 'lucide-react';
import { DeadlineDTO } from '../../application/dtos/Contracts.ts';
import {
  DEADLINE_STATUS_LABELS,
  DEADLINE_TYPE_LABELS,
  DeadlineStatus,
} from '../../domain/value-objects/Enums.ts';
import { formatDueCountdown, useNow } from '../utils/countdown.ts';

interface DeadlineTableProps {
  deadlines: DeadlineDTO[];
  loading: boolean;
  onSelect: (deadline: DeadlineDTO) => void;
  onEdit: (deadline: DeadlineDTO) => void;
  onDelete: (deadlineId: string) => void;
  onStartWorking: (deadlineId: string) => void;
  onMarkComplete: (deadlineId: string) => void;
  onOpenAdd: () => void;
}

export const DeadlineTable: React.FC<DeadlineTableProps> = ({
  deadlines,
  loading,
  onSelect,
  onEdit,
  onDelete,
  onStartWorking,
  onMarkComplete,
  onOpenAdd,
}) => {
  const nowMs = useNow();

  if (loading) {
    return (
      <div className="bg-white border border-slate-200/90 rounded-xl divide-y divide-slate-100">
        {[1, 2, 3, 4].map((row) => (
          <div
            key={row}
            className="px-5 py-4 flex items-center justify-between gap-4 animate-pulse"
          >
            <div className="h-4 bg-slate-100 rounded w-1/3" />
            <div className="h-4 bg-slate-100 rounded w-1/5" />
            <div className="h-4 bg-slate-100 rounded w-20" />
          </div>
        ))}
      </div>
    );
  }

  if (deadlines.length === 0) {
    return (
      <div className="bg-white border border-slate-200/90 rounded-xl p-12 text-center">
        <p className="text-sm font-semibold text-slate-900">No deadlines match this view</p>
        <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
          Add an assignment, project, exam, or quiz to start tracking due dates and reminders.
        </p>
        <button
          type="button"
          onClick={onOpenAdd}
          className="mt-4 inline-flex items-center px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors cursor-pointer"
        >
          Add First Deadline
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-medium text-slate-500">
              <th className="py-3 px-5">Subject</th>
              <th className="py-3 px-4">Deadline</th>
              <th className="py-3 px-4">Due Date</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {deadlines.map((dl) => {
              const countdown = formatDueCountdown(dl.dueDate, dl.status, nowMs);
              const dueLabel = new Date(dl.dueDate).toLocaleString('en-US', {
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              });

              return (
                <tr
                  key={dl.id}
                  onClick={() => onSelect(dl)}
                  className="group hover:bg-slate-50/90 transition-colors cursor-pointer"
                >
                  <td className="py-3.5 px-5 align-top whitespace-nowrap">
                    <span className="font-mono text-xs font-semibold text-[#1D4ED8]">
                      {dl.subjectCode || 'SUBJ'}
                    </span>
                  </td>

                  <td className="py-3.5 px-4 align-top min-w-[260px]">
                    <p
                      className={`font-medium ${
                        dl.status === DeadlineStatus.COMPLETED
                          ? 'text-slate-400 line-through'
                          : 'text-slate-900 group-hover:text-[#1D4ED8] transition-colors'
                      }`}
                    >
                      {dl.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 flex items-center gap-1.5 flex-wrap">
                      <span>{DEADLINE_TYPE_LABELS[dl.type]}</span>
                      {dl.reminders.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-slate-600">
                            <Bell className="w-3 h-3" aria-hidden="true" />
                            <span>
                              {dl.reminders.length} reminder
                              {dl.reminders.length > 1 ? 's' : ''}
                            </span>
                          </span>
                        </>
                      )}
                    </p>
                  </td>

                  <td className="py-3.5 px-4 align-top whitespace-nowrap">
                    <p className="font-mono text-xs tabular-nums text-slate-800">{dueLabel}</p>
                    <p
                      className={`mt-0.5 text-xs font-mono tabular-nums ${
                        dl.status === DeadlineStatus.OVERDUE || countdown.isPastDue
                          ? 'text-[#DC2626] font-medium'
                          : countdown.urgent
                          ? 'text-[#D97706] font-medium'
                          : 'text-slate-500'
                      }`}
                    >
                      {countdown.text}
                    </p>
                  </td>

                  <td className="py-3.5 px-4 align-top whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                        dl.status === DeadlineStatus.COMPLETED
                          ? 'text-[#16A34A]'
                          : dl.status === DeadlineStatus.OVERDUE
                          ? 'text-[#DC2626]'
                          : dl.status === DeadlineStatus.IN_PROGRESS
                          ? 'text-[#1D4ED8]'
                          : 'text-slate-600'
                      }`}
                    >
                      {dl.status === DeadlineStatus.COMPLETED && (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      )}
                      {dl.status === DeadlineStatus.OVERDUE && (
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      )}
                      {dl.status === DeadlineStatus.IN_PROGRESS && (
                        <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      )}
                      {dl.status === DeadlineStatus.PENDING && (
                        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>{DEADLINE_STATUS_LABELS[dl.status]}</span>
                    </span>
                  </td>

                  <td
                    className="py-3.5 px-5 align-top text-right whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center gap-1">
                      {dl.status === DeadlineStatus.PENDING && (
                        <button
                          type="button"
                          onClick={() => onStartWorking(dl.id)}
                          title="Start working"
                          className="px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                        >
                          Start
                        </button>
                      )}
                      {dl.status !== DeadlineStatus.COMPLETED && (
                        <button
                          type="button"
                          onClick={() => onMarkComplete(dl.id)}
                          title="Mark complete"
                          className="px-2.5 py-1.5 text-xs font-medium text-[#16A34A] hover:bg-emerald-50 rounded-md transition-colors cursor-pointer"
                        >
                          Complete
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onEdit(dl)}
                        aria-label={`Edit ${dl.title}`}
                        className="p-2 text-slate-400 hover:text-slate-700 rounded-md transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(dl.id)}
                        aria-label={`Delete ${dl.title}`}
                        className="p-2 text-slate-400 hover:text-red-600 rounded-md transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  LayoutList,
  ListTodo,
  Play,
  Search,
} from 'lucide-react';
import { DeadlineDTO, SubjectDTO } from '../../application/dtos/Contracts.ts';
import {
  DEADLINE_STATUS_LABELS,
  DEADLINE_TYPE_LABELS,
  DeadlineStatus,
  DeadlineType,
  UserRole,
} from '../../domain/value-objects/Enums.ts';
import { DeadlineTable } from '../components/DeadlineTable.tsx';
import { formatFocusCountdown, useNow } from '../utils/countdown.ts';

interface DashboardPageProps {
  userName: string;
  role: UserRole;
  deadlines: DeadlineDTO[];
  subjects: SubjectDTO[];
  loading: boolean;
  selectedSubjectId: string;
  onChangeSubjectFilter: (subjectId: string) => void;
  onSelectDeadline: (deadline: DeadlineDTO) => void;
  onEditDeadline: (deadline: DeadlineDTO) => void;
  onDeleteDeadline: (deadlineId: string) => void;
  onStartWorking: (deadlineId: string) => void;
  onMarkComplete: (deadlineId: string) => void;
  onOpenAddDeadline: () => void;
}

type StatusFilter = 'ALL' | 'DUE_SOON' | DeadlineStatus;
type ViewMode = 'table' | 'timeline';

function getTimeGreeting(firstName: string): string {
  const hour = new Date().getHours();
  const prefix =
    hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  return firstName ? `${prefix}, ${firstName}` : prefix;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  userName,
  role,
  deadlines,
  subjects,
  loading,
  selectedSubjectId,
  onChangeSubjectFilter,
  onSelectDeadline,
  onEditDeadline,
  onDeleteDeadline,
  onStartWorking,
  onMarkComplete,
  onOpenAddDeadline,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | DeadlineType>('ALL');
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const nowMs = useNow();

  const firstName = userName.trim().split(/\s+/)[0] || '';

  const stats = useMemo(() => {
    const now = Date.now();
    const soonThreshold = now + 48 * 60 * 60 * 1000;
    let active = 0;
    let dueSoon = 0;
    let overdue = 0;
    let completed = 0;

    for (const d of deadlines) {
      if (d.status === DeadlineStatus.COMPLETED) {
        completed++;
      } else {
        active++;
        if (d.status === DeadlineStatus.OVERDUE) {
          overdue++;
        } else if (Date.parse(d.dueDate) <= soonThreshold) {
          dueSoon++;
        }
      }
    }
    return { active, dueSoon, overdue, completed, total: deadlines.length };
  }, [deadlines]);

  // Next Priority Focus item (earliest non-completed task, respecting subject filter if set)
  const nextFocusTask = useMemo(() => {
    const scoped = selectedSubjectId
      ? deadlines.filter((d) => d.subjectId === selectedSubjectId)
      : deadlines;
    const activeTasks = scoped.filter((d) => d.status !== DeadlineStatus.COMPLETED);
    if (activeTasks.length === 0) return null;
    return activeTasks[0];
  }, [deadlines, selectedSubjectId]);

  const filteredDeadlines = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const now = Date.now();
    const soonThreshold = now + 48 * 60 * 60 * 1000;

    return deadlines.filter((d) => {
      if (selectedSubjectId && d.subjectId !== selectedSubjectId) return false;
      if (statusFilter === 'DUE_SOON') {
        if (d.status === DeadlineStatus.COMPLETED || d.status === DeadlineStatus.OVERDUE) {
          return false;
        }
        if (Date.parse(d.dueDate) > soonThreshold) return false;
      } else if (statusFilter !== 'ALL' && d.status !== statusFilter) {
        return false;
      }
      if (typeFilter !== 'ALL' && d.type !== typeFilter) return false;
      if (q) {
        const hay = `${d.title} ${d.description} ${d.subjectCode ?? ''} ${
          d.subjectName ?? ''
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [deadlines, selectedSubjectId, statusFilter, typeFilter, searchQuery]);

  const timelineGroups = useMemo(() => {
    const now = Date.now();
    const soonThreshold = now + 48 * 60 * 60 * 1000;
    const overdue: DeadlineDTO[] = [];
    const dueSoon: DeadlineDTO[] = [];
    const upcoming: DeadlineDTO[] = [];
    const completed: DeadlineDTO[] = [];

    for (const d of filteredDeadlines) {
      if (d.status === DeadlineStatus.COMPLETED) {
        completed.push(d);
      } else if (d.status === DeadlineStatus.OVERDUE || Date.parse(d.dueDate) < now) {
        overdue.push(d);
      } else if (Date.parse(d.dueDate) <= soonThreshold) {
        dueSoon.push(d);
      } else {
        upcoming.push(d);
      }
    }

    return [
      { id: 'overdue', title: 'Overdue', items: overdue },
      { id: 'soon', title: 'Due Within 48 Hours', items: dueSoon },
      { id: 'upcoming', title: 'Upcoming Schedule', items: upcoming },
      { id: 'completed', title: 'Completed', items: completed },
    ].filter((g) => g.items.length > 0);
  }, [filteredDeadlines]);

  const statusTabs: { id: StatusFilter; label: string }[] = [
    { id: 'ALL', label: 'All' },
    { id: DeadlineStatus.PENDING, label: 'Pending' },
    { id: DeadlineStatus.IN_PROGRESS, label: 'In Progress' },
    { id: DeadlineStatus.OVERDUE, label: 'Overdue' },
    { id: DeadlineStatus.COMPLETED, label: 'Completed' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[1.65rem] font-bold tracking-tight text-slate-900">
            {role === UserRole.INSTRUCTOR
              ? 'Course Deadline Management'
              : getTimeGreeting(firstName)}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {role === UserRole.INSTRUCTOR
              ? 'Publish and update subject deadline schedules for enrolled students.'
              : stats.total === 0
              ? 'Add your first course or deadline to organize your semester.'
              : `${stats.active} active task${stats.active === 1 ? '' : 's'} · ${
                  stats.dueSoon
                } due within 48h · ${stats.completed} completed`}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/75 rounded-lg self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all duration-150 cursor-pointer whitespace-nowrap ${
              viewMode === 'table'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LayoutList className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Table</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('timeline')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all duration-150 cursor-pointer whitespace-nowrap ${
              viewMode === 'timeline'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Timeline</span>
          </button>
        </div>
      </div>

      {/* Next Priority Focus Card */}
      {nextFocusTask && (
        <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium text-slate-500 flex items-center gap-2 flex-wrap">
              <span className="text-[#1D4ED8] font-semibold">Next Priority</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-800 font-semibold">
                {nextFocusTask.subjectCode || 'COURSE'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{DEADLINE_TYPE_LABELS[nextFocusTask.type]}</span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  nextFocusTask.status === DeadlineStatus.OVERDUE
                    ? 'text-[#DC2626] font-medium'
                    : 'text-[#D97706] font-medium'
                }
              >
                {DEADLINE_STATUS_LABELS[nextFocusTask.status]}
              </span>
            </p>
            <button
              type="button"
              onClick={() => onSelectDeadline(nextFocusTask)}
              className="text-left text-base sm:text-lg font-semibold text-slate-900 hover:text-[#1D4ED8] transition-colors truncate block max-w-full cursor-pointer"
            >
              {nextFocusTask.title}
            </button>
            {nextFocusTask.description && (
              <p className="text-xs text-slate-500 line-clamp-1 max-w-2xl">
                {nextFocusTask.description}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap shrink-0">
            <div className="text-left sm:text-right mr-1">
              <p className="text-xs font-mono tabular-nums font-semibold text-slate-900">
                {formatFocusCountdown(nextFocusTask.dueDate, nextFocusTask.status, nowMs)}
              </p>
              <p className="text-xs font-mono tabular-nums text-slate-500">
                {new Date(nextFocusTask.dueDate).toLocaleString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </p>
            </div>
            {nextFocusTask.status === DeadlineStatus.PENDING && (
              <button
                type="button"
                onClick={() => onStartWorking(nextFocusTask.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Start Working</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onMarkComplete(nextFocusTask.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#16A34A] hover:bg-emerald-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Mark Complete</span>
            </button>
          </div>
        </div>
      )}

      {/* 4-column Interactive KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setStatusFilter('ALL')}
          className={`text-left bg-white rounded-xl p-4 border transition-all duration-150 cursor-pointer ${
            statusFilter === 'ALL'
              ? 'border-[#1D4ED8] ring-1 ring-[#1D4ED8]/20'
              : 'border-slate-200/90 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Active Tasks</span>
            <ListTodo className="w-4 h-4 text-slate-400" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {stats.active}
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter((prev) => (prev === 'DUE_SOON' ? 'ALL' : 'DUE_SOON'))
          }
          className={`text-left bg-white rounded-xl p-4 border transition-all duration-150 cursor-pointer ${
            statusFilter === 'DUE_SOON'
              ? 'border-[#D97706] ring-1 ring-[#D97706]/25'
              : 'border-slate-200/90 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Due Within 48h</span>
            <Clock className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#D97706]">
            {stats.dueSoon}
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter((prev) =>
              prev === DeadlineStatus.OVERDUE ? 'ALL' : DeadlineStatus.OVERDUE
            )
          }
          className={`text-left bg-white rounded-xl p-4 border transition-all duration-150 cursor-pointer ${
            statusFilter === DeadlineStatus.OVERDUE
              ? 'border-[#DC2626] ring-1 ring-[#DC2626]/25'
              : 'border-slate-200/90 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Overdue</span>
            <AlertTriangle className="w-4 h-4 text-[#DC2626]" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#DC2626]">
            {stats.overdue}
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter((prev) =>
              prev === DeadlineStatus.COMPLETED ? 'ALL' : DeadlineStatus.COMPLETED
            )
          }
          className={`text-left bg-white rounded-xl p-4 border transition-all duration-150 cursor-pointer ${
            statusFilter === DeadlineStatus.COMPLETED
              ? 'border-[#16A34A] ring-1 ring-[#16A34A]/25'
              : 'border-slate-200/90 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Completed</span>
            <CheckCircle2 className="w-4 h-4 text-[#16A34A]" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#16A34A]">
            {stats.completed}
          </p>
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
          <div className="relative flex-1 max-w-xs">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks or courses..."
              aria-label="Search deadlines"
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 transition-colors focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
            />
          </div>

          <select
            value={selectedSubjectId}
            onChange={(e) => onChangeSubjectFilter(e.target.value)}
            aria-label="Filter by subject"
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 transition-colors focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
          >
            <option value="">All Subjects</option>
            {subjects.map((subj) => (
              <option key={subj.id} value={subj.id}>
                {subj.code} — {subj.name}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'ALL' | DeadlineType)}
            aria-label="Filter by deadline type"
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 transition-colors focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
          >
            <option value="ALL">All Types</option>
            {Object.values(DeadlineType).map((t) => (
              <option key={t} value={t}>
                {DEADLINE_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/75 rounded-lg overflow-x-auto">
          {statusTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {viewMode === 'table' ? (
        <DeadlineTable
          deadlines={filteredDeadlines}
          loading={loading}
          onSelect={onSelectDeadline}
          onEdit={onEditDeadline}
          onDelete={onDeleteDeadline}
          onStartWorking={onStartWorking}
          onMarkComplete={onMarkComplete}
          onOpenAdd={onOpenAddDeadline}
        />
      ) : timelineGroups.length === 0 ? (
        <div className="bg-white border border-slate-200/90 rounded-xl p-12 text-center">
          <p className="text-sm font-semibold text-slate-900">No deadlines found</p>
          <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
            Add an assignment, project, exam, or quiz to populate your timeline.
          </p>
          <button
            type="button"
            onClick={onOpenAddDeadline}
            className="mt-4 inline-flex items-center px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors cursor-pointer"
          >
            Add First Deadline
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {timelineGroups.map((group) => (
            <section key={group.id} className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold text-slate-600">
                  {group.title} · {group.items.length}
                </h2>
              </div>
              <div className="bg-white border border-slate-200/90 rounded-xl divide-y divide-slate-100">
                {group.items.map((dl) => (
                  <div
                    key={dl.id}
                    onClick={() => onSelectDeadline(dl)}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
                        <span className="font-mono font-semibold text-[#1D4ED8]">
                          {dl.subjectCode || 'SUBJ'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{DEADLINE_TYPE_LABELS[dl.type]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {new Date(dl.dueDate).toLocaleString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <p
                        className={`mt-1 text-sm font-medium ${
                          dl.status === DeadlineStatus.COMPLETED
                            ? 'text-slate-400 line-through'
                            : 'text-slate-900'
                        }`}
                      >
                        {dl.title}
                      </p>
                    </div>

                    <div
                      className="flex items-center gap-2.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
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
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        {dl.status === DeadlineStatus.OVERDUE && (
                          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        {dl.status === DeadlineStatus.IN_PROGRESS && (
                          <Play className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        {dl.status === DeadlineStatus.PENDING && (
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{DEADLINE_STATUS_LABELS[dl.status]}</span>
                      </span>

                      {dl.status !== DeadlineStatus.COMPLETED && (
                        <button
                          type="button"
                          onClick={() => onMarkComplete(dl.id)}
                          className="px-2.5 py-1 text-xs font-medium text-[#16A34A] hover:bg-emerald-50 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Complete
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onSelectDeadline(dl)}
                        aria-label={`Open ${dl.title}`}
                        className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};

import React from 'react';
import {
  Bell,
  BookOpen,
  CalendarClock,
  LayoutList,
  LogOut,
  X,
} from 'lucide-react';
import { UserDTO } from '../../application/dtos/Contracts.ts';
import { UserRole } from '../../domain/value-objects/Enums.ts';

export type WorkspaceTab = 'deadlines' | 'subjects' | 'reminders';

interface SidebarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  user: UserDTO;
  onSwitchRole: (role: UserRole) => void;
  onLogout: () => void;
  counts: {
    activeDeadlines: number;
    completedDeadlines: number;
    totalDeadlines: number;
    subjects: number;
    pendingReminders: number;
  };
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onGoHome: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  user,
  onSwitchRole,
  onLogout,
  counts,
  mobileOpen,
  onCloseMobile,
  onGoHome,
}) => {
  const navItems: {
    id: WorkspaceTab;
    label: string;
    count: number;
    icon: React.FC<{ className?: string }>;
  }[] = [
    {
      id: 'deadlines',
      label: 'Upcoming Deadlines',
      count: counts.activeDeadlines,
      icon: LayoutList,
    },
    { id: 'subjects', label: 'Subjects', count: counts.subjects, icon: BookOpen },
    {
      id: 'reminders',
      label: 'Reminders & Alerts',
      count: counts.pendingReminders,
      icon: Bell,
    },
  ];

  const completionPercent =
    counts.totalDeadlines > 0
      ? Math.round((counts.completedDeadlines / counts.totalDeadlines) * 100)
      : 0;

  const handleNav = (id: WorkspaceTab) => {
    onSelectTab(id);
    onCloseMobile();
  };

  const content = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200/90 w-64 shrink-0">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200/80">
        <button
          type="button"
          onClick={() => {
            onGoHome();
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-85 transition-opacity cursor-pointer"
        >
          <div className="w-7 h-7 rounded-lg bg-[#1D4ED8] text-white flex items-center justify-center shrink-0">
            <CalendarClock className="w-4 h-4" aria-hidden="true" />
          </div>
          <span className="font-semibold text-sm tracking-tight text-slate-900 whitespace-nowrap truncate">
            Academic Tracker
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 px-3 py-5 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 cursor-pointer ${
                active
                  ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5 whitespace-nowrap truncate">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-[#1D4ED8]' : 'text-slate-400'
                  }`}
                />
                <span>{item.label}</span>
              </span>
              <span
                className={`text-xs font-mono tabular-nums ${
                  active ? 'text-[#1D4ED8] font-semibold' : 'text-slate-400'
                }`}
              >
                {item.count}
              </span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200/80 space-y-4">
        {/* Real Semester Completion Progress */}
        {counts.totalDeadlines > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">Completion</span>
              <span className="font-mono tabular-nums text-slate-900 font-medium">
                {counts.completedDeadlines}/{counts.totalDeadlines} · {completionPercent}%
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#16A34A] rounded-full transition-all duration-300"
                style={{ width: `${completionPercent}%` }}
              />
            </div>
          </div>
        )}

        <div>
          <span className="block text-xs font-medium text-slate-500 mb-1.5">
            Active Role
          </span>
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => onSwitchRole(UserRole.STUDENT)}
              className={`py-1.5 px-2 text-xs font-medium rounded-md transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                user.role === UserRole.STUDENT
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Student
            </button>
            <button
              type="button"
              onClick={() => onSwitchRole(UserRole.INSTRUCTOR)}
              className={`py-1.5 px-2 text-xs font-medium rounded-md transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                user.role === UserRole.INSTRUCTOR
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Instructor
            </button>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#0F172A] text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {getInitials(user.name)}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate">{user.name}</p>
              <p className="text-xs text-slate-500 truncate">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            title="Sign out"
            aria-label="Sign out"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 sticky top-0 h-screen">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
};

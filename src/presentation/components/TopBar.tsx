import React from 'react';
import { ArrowLeft, Home, Menu, Plus } from 'lucide-react';
import { WorkspaceTab } from './Sidebar.tsx';

interface TopBarProps {
  activeTab: WorkspaceTab;
  subjectFilterLabel?: string | null;
  canGoBack: boolean;
  isAtHome: boolean;
  onGoBack: () => void;
  onGoHome: () => void;
  onOpenMobileNav: () => void;
  onOpenAddDeadline: () => void;
}

const TAB_TITLES: Record<WorkspaceTab, string> = {
  deadlines: 'Upcoming Deadlines',
  subjects: 'Subjects',
  reminders: 'Reminders & Alerts',
};

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  subjectFilterLabel,
  canGoBack,
  isAtHome,
  onGoBack,
  onGoHome,
  onOpenMobileNav,
  onOpenAddDeadline,
}) => {
  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200/80 px-4 sm:px-8 flex items-center justify-between gap-4 sm:gap-8 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onGoBack}
            disabled={!canGoBack}
            aria-label="Go back to previous view"
            title="Back"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              canGoBack
                ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900 cursor-pointer'
                : 'bg-slate-50/70 border-slate-200/70 text-slate-300 cursor-not-allowed'
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Back</span>
          </button>

          <button
            type="button"
            onClick={onGoHome}
            disabled={isAtHome}
            aria-label="Go to Home"
            title="Home (Upcoming Deadlines)"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              !isAtHome
                ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900 cursor-pointer'
                : 'bg-slate-50/70 border-slate-200/70 text-slate-400 cursor-default'
            }`}
          >
            <Home className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Home</span>
          </button>
        </div>

        <div className="hidden md:block h-4 w-px bg-slate-200 shrink-0" aria-hidden="true" />

        <div className="hidden md:flex items-center gap-2 text-sm min-w-0">
          <span className="text-slate-500 whitespace-nowrap shrink-0">Workspace</span>
          <span className="text-slate-300" aria-hidden="true">
            /
          </span>
          <span className="font-semibold text-slate-900 whitespace-nowrap truncate">
            {TAB_TITLES[activeTab]}
          </span>
          {activeTab === 'deadlines' && subjectFilterLabel && (
            <>
              <span className="text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="font-mono text-xs text-[#1D4ED8] font-semibold whitespace-nowrap shrink-0">
                {subjectFilterLabel}
              </span>
            </>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={onOpenAddDeadline}
        className="inline-flex items-center gap-2 px-4 py-2 bg-[#1D4ED8] hover:bg-[#1E40AF] active:scale-[0.99] text-white text-xs font-medium rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Plus className="w-4 h-4" aria-hidden="true" />
        <span>Add Deadline</span>
      </button>
    </header>
  );
};

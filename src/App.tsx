import { useState } from 'react';
import { DeadlineDTO, SubjectDTO } from './application/dtos/Contracts.ts';
import { DeadlineDetailDrawer } from './presentation/components/DeadlineDetailDrawer.tsx';
import { DeadlineFormModal } from './presentation/components/DeadlineFormModal.tsx';
import { Sidebar, WorkspaceTab } from './presentation/components/Sidebar.tsx';
import { SubjectModal } from './presentation/components/SubjectModal.tsx';
import { TopBar } from './presentation/components/TopBar.tsx';
import { useTrackerWorkspace } from './presentation/hooks/useTrackerApi.ts';
import { DashboardPage } from './presentation/pages/DashboardPage.tsx';
import { LoginPage } from './presentation/pages/LoginPage.tsx';
import { RemindersPage } from './presentation/pages/RemindersPage.tsx';
import { SubjectsPage } from './presentation/pages/SubjectsPage.tsx';
import { DeadlineStatus } from './domain/value-objects/Enums.ts';

export default function App() {
  const {
    user,
    authChecking,
    authError,
    subjects,
    deadlines,
    reminders,
    deliveries,
    loadingData,
    toastMessage,
    setToastMessage,
    clearAuthError,
    registerAccount,
    loginWithPassword,
    loginWithGoogle,
    logout,
    switchRole,
    createSubject,
    updateSubject,
    deleteSubject,
    addDeadline,
    updateDeadline,
    transitionDeadline,
    deleteDeadline,
    scheduleReminder,
    deleteReminder,
    runReminderWorker,
  } = useTrackerWorkspace();

  const [history, setHistory] = useState<{ tab: WorkspaceTab; subjectId: string }[]>([
    { tab: 'deadlines', subjectId: '' },
  ]);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const currentView = history[history.length - 1];
  const activeTab = currentView.tab;
  const selectedSubjectId = currentView.subjectId;

  const navigateTo = (tab: WorkspaceTab, subjectId: string = '') => {
    setHistory((prev) => {
      const top = prev[prev.length - 1];
      if (top.tab === tab && top.subjectId === subjectId) {
        return prev;
      }
      return [...prev, { tab, subjectId }];
    });
  };

  const handleGoBack = () => {
    if (selectedDeadlineId) {
      setSelectedDeadlineId(null);
      return;
    }
    setHistory((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
  };

  const handleGoHome = () => {
    setSelectedDeadlineId(null);
    navigateTo('deadlines', '');
  };

  const [deadlineModalOpen, setDeadlineModalOpen] = useState(false);
  const [editingDeadline, setEditingDeadline] = useState<DeadlineDTO | null>(null);
  const [modalSubjectId, setModalSubjectId] = useState<string | undefined>(undefined);
  const [selectedDeadlineId, setSelectedDeadlineId] = useState<string | null>(null);
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<SubjectDTO | null>(null);

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center">
        <p className="text-sm text-slate-500">Loading workspace...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginPage
        onLoginPassword={loginWithPassword}
        onRegister={registerAccount}
        onLoginGoogle={loginWithGoogle}
        onClearError={clearAuthError}
        authError={authError}
      />
    );
  }

  const selectedDeadline =
    deadlines.find((d) => d.id === selectedDeadlineId) ?? null;

  const activeSubject = subjects.find((s) => s.id === selectedSubjectId);

  const completedDeadlinesCount = deadlines.filter(
    (d) => d.status === DeadlineStatus.COMPLETED
  ).length;
  const activeDeadlinesCount = deadlines.length - completedDeadlinesCount;
  const pendingRemindersCount = reminders.filter((r) => !r.isSent).length;

  const openAddDeadlineModal = (presetSubjectId?: string) => {
    setEditingDeadline(null);
    setModalSubjectId(presetSubjectId || selectedSubjectId || undefined);
    setDeadlineModalOpen(true);
  };

  const openEditDeadlineModal = (dl: DeadlineDTO) => {
    setEditingDeadline(dl);
    setModalSubjectId(undefined);
    setDeadlineModalOpen(true);
  };

  const canGoBack = Boolean(selectedDeadlineId) || history.length > 1;
  const isAtHome = !selectedDeadlineId && activeTab === 'deadlines' && selectedSubjectId === '';

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={(tab) => navigateTo(tab, tab === 'deadlines' ? selectedSubjectId : '')}
        user={user}
        onSwitchRole={switchRole}
        onLogout={logout}
        counts={{
          activeDeadlines: activeDeadlinesCount,
          completedDeadlines: completedDeadlinesCount,
          totalDeadlines: deadlines.length,
          subjects: subjects.length,
          pendingReminders: pendingRemindersCount,
        }}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        onGoHome={handleGoHome}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activeTab={activeTab}
          subjectFilterLabel={activeSubject ? activeSubject.code : null}
          canGoBack={canGoBack}
          isAtHome={isAtHome}
          onGoBack={handleGoBack}
          onGoHome={handleGoHome}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          onOpenAddDeadline={() => openAddDeadlineModal()}
        />

        <main className="flex-1 px-4 sm:px-8 py-7 max-w-6xl w-full mx-auto">
          {activeTab === 'deadlines' && (
            <DashboardPage
              userName={user.name}
              role={user.role}
              deadlines={deadlines}
              subjects={subjects}
              loading={loadingData}
              selectedSubjectId={selectedSubjectId}
              onChangeSubjectFilter={(subjId) => navigateTo('deadlines', subjId)}
              onSelectDeadline={(dl) => setSelectedDeadlineId(dl.id)}
              onEditDeadline={openEditDeadlineModal}
              onDeleteDeadline={deleteDeadline}
              onStartWorking={(id) =>
                transitionDeadline(id, { event: 'START_WORKING' })
              }
              onMarkComplete={(id) =>
                transitionDeadline(id, { event: 'MARK_COMPLETE' })
              }
              onOpenAddDeadline={() => openAddDeadlineModal()}
            />
          )}

          {activeTab === 'subjects' && (
            <SubjectsPage
              subjects={subjects}
              deadlines={deadlines}
              onOpenAddSubject={() => {
                setEditingSubject(null);
                setSubjectModalOpen(true);
              }}
              onEditSubject={(subj) => {
                setEditingSubject(subj);
                setSubjectModalOpen(true);
              }}
              onViewSubjectDeadlines={(subjId) => {
                navigateTo('deadlines', subjId);
              }}
              onAddDeadlineForSubject={(subjId) => {
                openAddDeadlineModal(subjId);
              }}
              onDeleteSubject={deleteSubject}
            />
          )}

          {activeTab === 'reminders' && (
            <RemindersPage
              reminders={reminders}
              deliveries={deliveries}
              onRunWorker={runReminderWorker}
              onDeleteReminder={deleteReminder}
            />
          )}
        </main>
      </div>

      <DeadlineFormModal
        open={deadlineModalOpen}
        editingDeadline={editingDeadline}
        subjects={subjects}
        defaultSubjectId={modalSubjectId}
        onClose={() => setDeadlineModalOpen(false)}
        onCreate={addDeadline}
        onUpdate={updateDeadline}
      />

      <DeadlineDetailDrawer
        deadline={selectedDeadline}
        onClose={() => setSelectedDeadlineId(null)}
        onEdit={openEditDeadlineModal}
        onDelete={deleteDeadline}
        onTransition={transitionDeadline}
        onScheduleReminder={scheduleReminder}
        onDeleteReminder={deleteReminder}
      />

      <SubjectModal
        open={subjectModalOpen}
        editingSubject={editingSubject}
        onClose={() => setSubjectModalOpen(false)}
        onCreate={createSubject}
        onUpdate={updateSubject}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 bg-[#0F172A] text-white text-xs font-medium px-4 py-3 rounded-lg shadow-lg flex items-center gap-3"
        >
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}

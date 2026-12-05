import { useCallback, useEffect, useState } from 'react';
import {
  AddDeadlineInput,
  AuthSessionDTO,
  CreateSubjectInput,
  DeadlineDTO,
  GoogleAuthInput,
  LoginInput,
  NotificationDeliveryDTO,
  RegisterInput,
  ReminderDTO,
  SetReminderInput,
  SubjectDTO,
  TransitionDeadlineInput,
  UpdateDeadlineInput,
  UpdateSubjectInput,
  UserDTO,
} from '../../application/dtos/Contracts.ts';
import { DeadlineStatus, UserRole } from '../../domain/value-objects/Enums.ts';

const TOKEN_STORAGE_KEY = 'adt_session_token';

export class ApiError extends Error {
  fieldErrors?: Record<string, string>;
  status: number;

  constructor(message: string, status: number, fieldErrors?: Record<string, string>) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

async function apiRequest<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(
      payload.error || 'Request failed.',
      response.status,
      payload.fieldErrors
    );
  }
  return payload as T;
}

export function useTrackerWorkspace() {
  const [token, setToken] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(TOKEN_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [user, setUser] = useState<UserDTO | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const [subjects, setSubjects] = useState<SubjectDTO[]>([]);
  const [deadlines, setDeadlines] = useState<DeadlineDTO[]>([]);
  const [reminders, setReminders] = useState<
    (ReminderDTO & { deadlineTitle: string; subjectCode: string; dueDate: string })[]
  >([]);
  const [deliveries, setDeliveries] = useState<NotificationDeliveryDTO[]>([]);
  const [loadingData, setLoadingData] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const notifyToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 4000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const clearSession = useCallback(() => {
    setToken(null);
    setUser(null);
    setSubjects([]);
    setDeadlines([]);
    setReminders([]);
    setDeliveries([]);
    try {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }, []);

  const fetchAllData = useCallback(
    async (activeToken: string) => {
      setLoadingData(true);
      try {
        const [subjRes, dlRes, remRes, outboxRes] = await Promise.all([
          apiRequest<{ subjects: SubjectDTO[] }>('/api/subjects', {}, activeToken),
          apiRequest<{ deadlines: DeadlineDTO[] }>('/api/deadlines', {}, activeToken),
          apiRequest<{
            reminders: (ReminderDTO & {
              deadlineTitle: string;
              subjectCode: string;
              dueDate: string;
            })[];
          }>('/api/reminders', {}, activeToken),
          apiRequest<{ deliveries: NotificationDeliveryDTO[] }>(
            '/api/notifications/outbox',
            {},
            activeToken
          ),
        ]);
        setSubjects(subjRes.subjects);
        setDeadlines(dlRes.deadlines);
        setReminders(remRes.reminders);
        setDeliveries(outboxRes.deliveries);
      } finally {
        setLoadingData(false);
      }
    },
    []
  );

  // Restore session on mount
  useEffect(() => {
    let active = true;
    const verify = async () => {
      if (!token) {
        setAuthChecking(false);
        return;
      }
      try {
        const res = await apiRequest<{ user: UserDTO }>('/api/auth/me', {}, token);
        if (!active) return;
        setUser(res.user);
        await fetchAllData(token);
      } catch {
        if (active) {
          clearSession();
        }
      } finally {
        if (active) setAuthChecking(false);
      }
    };
    verify();
    return () => {
      active = false;
    };
  }, [token, fetchAllData, clearSession]);

  // Poll reminder worker every 30s while signed in
  useEffect(() => {
    if (!token || !user) return;
    const interval = setInterval(async () => {
      try {
        const workerRes = await apiRequest<{ dispatched: NotificationDeliveryDTO[] }>(
          '/api/reminders/run-worker',
          { method: 'POST' },
          token
        );
        if (workerRes.dispatched.length > 0) {
          for (const item of workerRes.dispatched) {
            if (
              item.channel === 'PUSH' &&
              typeof Notification !== 'undefined' &&
              Notification.permission === 'granted'
            ) {
              new Notification(item.subjectLine, { body: item.body });
            }
          }
          notifyToast(`Reminder sent: ${workerRes.dispatched[0].subjectLine}`);
          await fetchAllData(token);
        }
      } catch {
        // Silent background poll retry
      }
    }, 30_000);
    return () => clearInterval(interval);
  }, [token, user, fetchAllData, notifyToast]);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const establishSession = useCallback(
    async (session: AuthSessionDTO) => {
      try {
        sessionStorage.setItem(TOKEN_STORAGE_KEY, session.token);
      } catch {
        // ignore
      }
      setToken(session.token);
      setUser(session.user);
      await fetchAllData(session.token);
    },
    [fetchAllData]
  );

  const registerAccount = useCallback(
    async (input: RegisterInput) => {
      setAuthError(null);
      try {
        const session = await apiRequest<AuthSessionDTO>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify(input),
        });
        await establishSession(session);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Registration failed.';
        setAuthError(msg);
        throw err;
      }
    },
    [establishSession]
  );

  const loginWithPassword = useCallback(
    async (input: LoginInput) => {
      setAuthError(null);
      try {
        const session = await apiRequest<AuthSessionDTO>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify(input),
        });
        await establishSession(session);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Login failed.';
        setAuthError(msg);
        throw err;
      }
    },
    [establishSession]
  );

  const loginWithGoogle = useCallback(
    async (input: GoogleAuthInput) => {
      setAuthError(null);
      try {
        const session = await apiRequest<AuthSessionDTO>('/api/auth/google', {
          method: 'POST',
          body: JSON.stringify(input),
        });
        await establishSession(session);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Google login failed.';
        setAuthError(msg);
        throw err;
      }
    },
    [establishSession]
  );

  const logout = useCallback(async () => {
    if (token) {
      await apiRequest('/api/auth/logout', { method: 'POST' }, token).catch(() => {});
    }
    clearSession();
  }, [token, clearSession]);

  const switchRole = useCallback(
    async (role: UserRole) => {
      if (!token) return;
      const res = await apiRequest<{ user: UserDTO }>(
        '/api/auth/role',
        { method: 'POST', body: JSON.stringify({ role }) },
        token
      );
      setUser(res.user);
      notifyToast(
        role === UserRole.INSTRUCTOR
          ? 'Switched to Instructor view — publish course deadlines.'
          : 'Switched to Student view.'
      );
    },
    [token, notifyToast]
  );

  const createSubject = useCallback(
    async (input: CreateSubjectInput) => {
      if (!token) return;
      const res = await apiRequest<{ subject: SubjectDTO }>(
        '/api/subjects',
        { method: 'POST', body: JSON.stringify(input) },
        token
      );
      setSubjects((prev) =>
        [...prev, res.subject].sort((a, b) => a.code.localeCompare(b.code))
      );
      notifyToast(`Subject ${res.subject.code} added.`);
      return res.subject;
    },
    [token, notifyToast]
  );

  const updateSubject = useCallback(
    async (subjectId: string, input: UpdateSubjectInput) => {
      if (!token) return;
      const res = await apiRequest<{ subject: SubjectDTO }>(
        `/api/subjects/${subjectId}`,
        { method: 'PATCH', body: JSON.stringify(input) },
        token
      );
      await fetchAllData(token);
      notifyToast(`Subject ${res.subject.code} updated.`);
      return res.subject;
    },
    [token, fetchAllData, notifyToast]
  );

  const deleteSubject = useCallback(
    async (subjectId: string) => {
      if (!token) return;
      await apiRequest(`/api/subjects/${subjectId}`, { method: 'DELETE' }, token);
      setSubjects((prev) => prev.filter((s) => s.id !== subjectId));
      notifyToast('Subject removed.');
    },
    [token, notifyToast]
  );

  const addDeadline = useCallback(
    async (input: AddDeadlineInput) => {
      if (!token) return;
      const res = await apiRequest<{ deadline: DeadlineDTO }>(
        '/api/deadlines',
        { method: 'POST', body: JSON.stringify(input) },
        token
      );
      await fetchAllData(token);
      notifyToast(
        input.reminder
          ? 'Deadline saved and reminder scheduled.'
          : 'Deadline saved to workspace.'
      );
      return res.deadline;
    },
    [token, fetchAllData, notifyToast]
  );

  const updateDeadline = useCallback(
    async (deadlineId: string, input: UpdateDeadlineInput) => {
      if (!token) return;
      const res = await apiRequest<{ deadline: DeadlineDTO }>(
        `/api/deadlines/${deadlineId}`,
        { method: 'PATCH', body: JSON.stringify(input) },
        token
      );
      await fetchAllData(token);
      notifyToast('Deadline details updated.');
      return res.deadline;
    },
    [token, fetchAllData, notifyToast]
  );

  const transitionDeadline = useCallback(
    async (deadlineId: string, input: TransitionDeadlineInput) => {
      if (!token) return;
      const res = await apiRequest<{ deadline: DeadlineDTO }>(
        `/api/deadlines/${deadlineId}/transition`,
        { method: 'POST', body: JSON.stringify(input) },
        token
      );
      await fetchAllData(token);
      const labelMap: Record<DeadlineStatus, string> = {
        [DeadlineStatus.PENDING]: 'Pending',
        [DeadlineStatus.IN_PROGRESS]: 'In Progress',
        [DeadlineStatus.COMPLETED]: 'Completed',
        [DeadlineStatus.OVERDUE]: 'Overdue',
      };
      notifyToast(`Status updated to ${labelMap[res.deadline.status]}.`);
      return res.deadline;
    },
    [token, fetchAllData, notifyToast]
  );

  const deleteDeadline = useCallback(
    async (deadlineId: string) => {
      if (!token) return;
      await apiRequest(`/api/deadlines/${deadlineId}`, { method: 'DELETE' }, token);
      await fetchAllData(token);
      notifyToast('Deadline deleted.');
    },
    [token, fetchAllData, notifyToast]
  );

  const scheduleReminder = useCallback(
    async (input: SetReminderInput) => {
      if (!token) return;
      await apiRequest<{ reminder: ReminderDTO }>(
        '/api/reminders',
        { method: 'POST', body: JSON.stringify(input) },
        token
      );
      await fetchAllData(token);
      notifyToast('Reminder scheduled.');
    },
    [token, fetchAllData, notifyToast]
  );

  const deleteReminder = useCallback(
    async (reminderId: string) => {
      if (!token) return;
      await apiRequest(`/api/reminders/${reminderId}`, { method: 'DELETE' }, token);
      await fetchAllData(token);
      notifyToast('Reminder cancelled.');
    },
    [token, fetchAllData, notifyToast]
  );

  const runReminderWorker = useCallback(async () => {
    if (!token) return [];
    const res = await apiRequest<{ dispatched: NotificationDeliveryDTO[] }>(
      '/api/reminders/run-worker',
      { method: 'POST' },
      token
    );
    await fetchAllData(token);
    if (res.dispatched.length > 0) {
      for (const item of res.dispatched) {
        if (
          item.channel === 'PUSH' &&
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted'
        ) {
          new Notification(item.subjectLine, { body: item.body });
        }
      }
      notifyToast(`Dispatched ${res.dispatched.length} due reminder(s).`);
    } else {
      notifyToast('No due reminders pending right now.');
    }
    return res.dispatched;
  }, [token, fetchAllData, notifyToast]);

  return {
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
  };
}

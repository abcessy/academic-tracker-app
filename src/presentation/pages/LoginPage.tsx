import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  GoogleAuthInput,
  LoginInput,
  RegisterInput,
} from '../../application/dtos/Contracts.ts';
import { UserRole } from '../../domain/value-objects/Enums.ts';
import { ApiError } from '../hooks/useTrackerApi.ts';

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GoogleTokenClientError {
  type?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            prompt?: string;
            callback: (response: GoogleTokenResponse) => void;
            error_callback?: (error: GoogleTokenClientError) => void;
          }) => GoogleTokenClient;
        };
      };
    };
  }
}

let googleScriptPromise: Promise<void> | null = null;

function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Sign-In is only available in the browser.'));
  }
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (googleScriptPromise) {
    return googleScriptPromise;
  }

  googleScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => {
          googleScriptPromise = null;
          reject(new Error('Unable to load Google Sign-In script.'));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      googleScriptPromise = null;
      reject(new Error('Unable to load Google Sign-In. Please check your connection or blocker settings.'));
    };
    document.head.appendChild(script);
  });

  return googleScriptPromise;
}

interface LoginPageProps {
  onLoginPassword: (input: LoginInput) => Promise<void>;
  onRegister: (input: RegisterInput) => Promise<void>;
  onLoginGoogle: (input: GoogleAuthInput) => Promise<void>;
  onClearError: () => void;
  authError: string | null;
}

type AuthMode = 'signin' | 'signup';

export const LoginPage: React.FC<LoginPageProps> = ({
  onLoginPassword,
  onRegister,
  onLoginGoogle,
  onClearError,
  authError,
}) => {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<UserRole>(UserRole.STUDENT);
  const [showPassword, setShowPassword] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [googleClientId, setGoogleClientId] = useState<string>(() => {
    return (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() || '';
  });
  const [localError, setLocalError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    fetch('/api/auth/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { googleClientId?: string } | null) => {
        if (!active || !data?.googleClientId) return;
        setGoogleClientId(data.googleClientId.trim());
      })
      .catch(() => {
        // Ignore config fetch failure; fallback handled on button click
      });
    return () => {
      active = false;
    };
  }, []);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setLocalError(null);
    setFieldErrors({});
    onClearError();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setFieldErrors({});
    onClearError();

    if (mode === 'signin') {
      const errs: Record<string, string> = {};
      if (!email.trim()) errs.email = 'Email address is required.';
      if (!password) errs.password = 'Password is required.';
      if (Object.keys(errs).length > 0) {
        setFieldErrors(errs);
        setLocalError('Please enter your email and password.');
        return;
      }

      setSubmitting(true);
      try {
        await onLoginPassword({ email: email.trim(), password });
      } catch {
        // Displayed via authError
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = 'Full name is required.';
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = 'Enter a valid email address.';
    }
    if (password.length < 6) {
      errs.password = 'Password must be at least 6 characters.';
    }
    if (password !== confirmPassword) {
      errs.confirmPassword = 'Passwords do not match.';
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setLocalError('Please correct the highlighted fields to create your account.');
      return;
    }

    setSubmitting(true);
    try {
      await onRegister({
        name: name.trim(),
        email: email.trim(),
        password,
        role,
      });
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        setFieldErrors(err.fieldErrors);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleContinue = async () => {
    setLocalError(null);
    onClearError();
    setGoogleSubmitting(true);

    try {
      let clientId = googleClientId;
      if (!clientId) {
        const res = await fetch('/api/auth/config').catch(() => null);
        if (res?.ok) {
          const data = (await res.json().catch(() => null)) as { googleClientId?: string } | null;
          if (data?.googleClientId) {
            clientId = data.googleClientId.trim();
            setGoogleClientId(clientId);
          }
        }
      }

      if (!clientId) {
        setLocalError(
          'Google Sign-In is not configured yet (missing GOOGLE_CLIENT_ID). Please sign in or create an account with your email and password above.'
        );
        setGoogleSubmitting(false);
        return;
      }

      await loadGoogleIdentityScript();
      const oauth2 = window.google?.accounts?.oauth2;
      if (!oauth2) {
        throw new Error('Google Sign-In failed to initialize. Please try again.');
      }

      const client = oauth2.initTokenClient({
        client_id: clientId,
        scope: 'openid email profile',
        prompt: 'select_account',
        callback: async (tokenResponse) => {
          if (tokenResponse.error || !tokenResponse.access_token) {
            setLocalError(
              tokenResponse.error === 'access_denied'
                ? 'Google sign-in was cancelled.'
                : 'Google sign-in could not be completed. Please try again.'
            );
            setGoogleSubmitting(false);
            return;
          }

          try {
            await onLoginGoogle({
              accessToken: tokenResponse.access_token,
              role,
            });
          } catch {
            // Displayed via authError
          } finally {
            setGoogleSubmitting(false);
          }
        },
        error_callback: (err) => {
          setGoogleSubmitting(false);
          if (err?.type === 'popup_closed') {
            setLocalError('Google account chooser was closed before signing in.');
          } else if (err?.type === 'popup_failed_to_open') {
            setLocalError('Pop-up was blocked by your browser. Please allow pop-ups and try again.');
          } else {
            setLocalError('Unable to open Google sign-in window. Please try again.');
          }
        },
      });

      client.requestAccessToken({ prompt: 'select_account' });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to start Google Sign-In. Please try again.';
      setLocalError(msg);
      setGoogleSubmitting(false);
    }
  };

  const displayError = localError || authError;

  return (
    <div className="min-h-screen bg-[#F5F7FA] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Scholarly Editorial Column */}
      <div className="lg:col-span-5 bg-[#0B1220] text-white px-7 py-10 lg:px-11 lg:py-12 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3 text-white">
            <div className="w-8 h-8 rounded-lg bg-[#1D4ED8] flex items-center justify-center shrink-0">
              <CalendarClock className="w-4 h-4 text-white" aria-hidden="true" />
            </div>
            <span className="font-semibold text-base tracking-tight">
              Academic Deadline Tracker
            </span>
          </div>

          <h1 className="mt-8 text-3xl lg:text-[2.15rem] font-bold tracking-tight leading-[1.18] text-white">
            Stay ahead of every course deadline, class, and reminder.
          </h1>
          <p className="mt-3.5 text-sm text-slate-300 leading-relaxed max-w-md">
            Organize assignments, exams, and weekly class schedules in one focused workspace built for college coursework.
          </p>

          {/* Editorial Study Photo */}
          <div className="mt-7 relative overflow-hidden rounded-xl border border-slate-800 bg-slate-900 aspect-[16/9]">
            {!heroImgFailed ? (
              <img
                src="/src/assets/images/login_study_hero_1795335046631.jpg"
                alt="Student organizing coursework at a sunlit university library desk"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-slate-800 via-slate-900 to-[#0B1220] flex items-center justify-center">
                <CalendarClock className="w-10 h-10 text-slate-600" aria-hidden="true" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B1220]/85 via-[#0B1220]/20 to-transparent" />
            <div className="absolute bottom-3.5 left-4 right-4 flex items-center justify-between gap-3 text-xs text-slate-200">
              <span className="font-medium">Calm semester planning</span>
              <span className="font-mono tabular-nums text-slate-300">
                Subjects · Deadlines · Alerts
              </span>
            </div>
          </div>

          <div className="mt-7 space-y-3.5">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-4 h-4 text-[#34D399] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-medium text-white">Clear Task Lifecycle</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Track every task across Pending, In Progress, Overdue, and Completed states.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="w-4 h-4 text-[#60A5FA] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-medium text-white">Per-Day Class Schedules &amp; Alerts</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Set separate class times per weekday and schedule email or push reminders.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Clean Semester Queue Preview */}
        <div className="mt-9 pt-6 border-t border-slate-800/90 hidden sm:block">
          <p className="text-xs font-medium text-slate-400 mb-2.5">
            Sample Semester Queue
          </p>
          <div className="divide-y divide-slate-800/80 text-xs">
            <div className="py-2 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="font-medium text-white truncate">
                  Architecture Design Document
                </p>
                <p className="text-slate-400 font-mono mt-0.5">CC106B · Project</p>
              </div>
              <span className="font-mono tabular-nums text-[#60A5FA] shrink-0">
                In Progress
              </span>
            </div>
            <div className="py-2 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="font-medium text-white truncate">
                  Midterm Risk &amp; Schedule Exam
                </p>
                <p className="text-slate-400 font-mono mt-0.5">IS415 · Exam</p>
              </div>
              <span className="font-mono tabular-nums text-slate-300 shrink-0">
                Pending
              </span>
            </div>
            <div className="pt-2 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="font-medium text-slate-400 line-through truncate">
                  ERD Cardinality Verification
                </p>
                <p className="text-slate-500 font-mono mt-0.5">IS412 · Quiz</p>
              </div>
              <span className="font-mono tabular-nums text-[#34D399] shrink-0">
                Completed
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Right Authentication Form Column */}
      <div className="lg:col-span-7 flex flex-col justify-center px-4 py-10 sm:px-8 lg:px-16">
        <div className="max-w-md w-full mx-auto">
          <div className="mb-6">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              {mode === 'signin' ? 'Welcome back' : 'Create your account'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              {mode === 'signin'
                ? 'Sign in with your account credentials or continue with Google.'
                : 'Register to organize your subjects, class times, and deadlines.'}
            </p>
          </div>

          {/* Segmented Mode Switcher */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-200/75 rounded-lg mb-5">
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className={`py-2 px-3 text-xs font-semibold rounded-md transition-all duration-150 cursor-pointer whitespace-nowrap ${
                mode === 'signin'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`py-2 px-3 text-xs font-semibold rounded-md transition-all duration-150 cursor-pointer whitespace-nowrap ${
                mode === 'signup'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Create Account
            </button>
          </div>

          <div className="bg-white border border-slate-200/90 rounded-xl p-6 sm:p-7 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            {displayError && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{displayError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <>
                  <div>
                    <label
                      htmlFor="auth-role"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Account Role
                    </label>
                    <div id="auth-role" className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setRole(UserRole.STUDENT)}
                        className={`py-2 px-3 text-xs font-medium rounded-md transition-all duration-150 cursor-pointer ${
                          role === UserRole.STUDENT
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Student
                      </button>
                      <button
                        type="button"
                        onClick={() => setRole(UserRole.INSTRUCTOR)}
                        className={`py-2 px-3 text-xs font-medium rounded-md transition-all duration-150 cursor-pointer ${
                          role === UserRole.INSTRUCTOR
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Instructor
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="auth-name"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Full Name
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Jordan Reyes"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 transition-colors focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                    />
                    {fieldErrors.name && (
                      <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>
                    )}
                  </div>
                </>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@university.edu"
                  autoComplete="email"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 transition-colors focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                />
                {fieldErrors.email && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Password
                  </label>
                </div>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === 'signup' ? 'Minimum 6 characters' : 'Enter your password'
                    }
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 transition-colors focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.password}</p>
                )}
              </div>

              {mode === 'signup' && (
                <div>
                  <label
                    htmlFor="auth-confirm"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="auth-confirm"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    autoComplete="new-password"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 transition-colors focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                  />
                  {fieldErrors.confirmPassword && (
                    <p className="mt-1 text-xs text-red-600">
                      {fieldErrors.confirmPassword}
                    </p>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || googleSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#1D4ED8] hover:bg-[#1E40AF] active:scale-[0.99] disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-all duration-150 cursor-pointer"
              >
                <span>
                  {submitting
                    ? mode === 'signin'
                      ? 'Signing in...'
                      : 'Creating account...'
                    : mode === 'signin'
                    ? 'Sign In'
                    : 'Create Account'}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px bg-slate-200 flex-1" />
              <span className="text-xs text-slate-400">or</span>
              <div className="h-px bg-slate-200 flex-1" />
            </div>

            <button
              type="button"
              disabled={submitting || googleSubmitting}
              onClick={handleGoogleContinue}
              className="w-full inline-flex items-center justify-center gap-2.5 py-2.5 px-4 bg-white hover:bg-slate-50 active:scale-[0.99] border border-slate-200 text-slate-800 text-sm font-medium rounded-lg transition-all duration-150 cursor-pointer disabled:opacity-60"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>
                {googleSubmitting ? 'Connecting Google...' : 'Continue with Google'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
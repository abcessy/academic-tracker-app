import { useEffect, useState } from 'react';
import { DeadlineStatus } from '../../domain/value-objects/Enums.ts';

export function useNow(intervalMs = 15_000): number {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);

  return nowMs;
}

export function formatDueCountdown(
  iso: string,
  status: DeadlineStatus,
  nowMs: number = Date.now()
): { text: string; urgent: boolean; isPastDue: boolean } {
  if (status === DeadlineStatus.COMPLETED) {
    return { text: 'Done', urgent: false, isPastDue: false };
  }

  const diffMs = Date.parse(iso) - nowMs;

  if (diffMs <= 0) {
    const totalMinutes = Math.max(1, Math.floor(Math.abs(diffMs) / 60_000));
    if (totalMinutes < 60) {
      return { text: `${totalMinutes}m late`, urgent: true, isPastDue: true };
    }
    if (totalMinutes < 24 * 60) {
      const hours = Math.floor(totalMinutes / 60);
      const mins = totalMinutes % 60;
      const label = mins > 0 && hours < 6 ? `${hours}h ${mins}m` : `${hours}h`;
      return { text: `${label} late`, urgent: true, isPastDue: true };
    }
    const days = Math.max(1, Math.round(totalMinutes / (60 * 24)));
    return { text: `${days}d late`, urgent: true, isPastDue: true };
  }

  const totalMinutes = Math.max(1, Math.ceil(diffMs / 60_000));
  if (totalMinutes < 60) {
    return { text: `In ${totalMinutes}m`, urgent: true, isPastDue: false };
  }
  if (totalMinutes < 24 * 60) {
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    const label = mins > 0 && hours < 6 ? `${hours}h ${mins}m` : `${hours}h`;
    return { text: `In ${label}`, urgent: true, isPastDue: false };
  }

  const days = Math.max(1, Math.round(totalMinutes / (60 * 24)));
  return { text: `In ${days}d`, urgent: days <= 2, isPastDue: false };
}

export function formatFocusCountdown(
  iso: string,
  status: DeadlineStatus,
  nowMs: number = Date.now()
): string {
  if (status === DeadlineStatus.COMPLETED) return 'Completed';

  const diffMs = Date.parse(iso) - nowMs;

  if (diffMs <= 0) {
    const totalMinutes = Math.max(1, Math.floor(Math.abs(diffMs) / 60_000));
    if (totalMinutes < 60) return `${totalMinutes}m overdue`;
    if (totalMinutes < 24 * 60) {
      const hours = Math.floor(totalMinutes / 60);
      const mins = totalMinutes % 60;
      const label = mins > 0 && hours < 6 ? `${hours}h ${mins}m` : `${hours}h`;
      return `${label} overdue`;
    }
    const days = Math.max(1, Math.round(totalMinutes / (60 * 24)));
    return `${days}d overdue`;
  }

  const totalMinutes = Math.max(1, Math.ceil(diffMs / 60_000));
  if (totalMinutes < 60) return `Due in ${totalMinutes}m`;
  if (totalMinutes < 24 * 60) {
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    const label = mins > 0 && hours < 6 ? `${hours}h ${mins}m` : `${hours}h`;
    return `Due in ${label}`;
  }

  const days = Math.max(1, Math.round(totalMinutes / (60 * 24)));
  return `Due in ${days}d`;
}

import React, { useState } from 'react';
import { Bell, Mail, RefreshCw, Smartphone, Trash2 } from 'lucide-react';
import {
  NotificationDeliveryDTO,
  ReminderDTO,
} from '../../application/dtos/Contracts.ts';
import { REMINDER_CHANNEL_LABELS } from '../../domain/value-objects/Enums.ts';

interface RemindersPageProps {
  reminders: (ReminderDTO & {
    deadlineTitle: string;
    subjectCode: string;
    dueDate: string;
  })[];
  deliveries: NotificationDeliveryDTO[];
  onRunWorker: () => Promise<unknown>;
  onDeleteReminder: (reminderId: string) => Promise<void>;
}

export const RemindersPage: React.FC<RemindersPageProps> = ({
  reminders,
  deliveries,
  onRunWorker,
  onDeleteReminder,
}) => {
  const [running, setRunning] = useState(false);
  const [pushStatus, setPushStatus] = useState<string>(() => {
    if (typeof Notification === 'undefined') return 'unsupported';
    return Notification.permission;
  });

  const handleEnablePush = async () => {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    setPushStatus(perm);
  };

  const handleRunWorker = async () => {
    setRunning(true);
    try {
      await onRunWorker();
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[1.65rem] font-bold tracking-tight text-slate-900">
            Reminders &amp; Delivery Log
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Scheduled alerts and dispatched email or push notifications for upcoming deadlines.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {pushStatus !== 'unsupported' && pushStatus !== 'granted' && (
            <button
              type="button"
              onClick={handleEnablePush}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Bell className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Enable Browser Push</span>
            </button>
          )}
          <button
            type="button"
            disabled={running}
            onClick={handleRunWorker}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${running ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{running ? 'Checking...' : 'Check Due Reminders'}</span>
          </button>
        </div>
      </div>

      {/* Scheduled Reminders */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">
          Scheduled Reminders · {reminders.length}
        </h2>

        {reminders.length === 0 ? (
          <div className="bg-white border border-slate-200/90 rounded-xl p-10 text-center">
            <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-2.5">
              <Bell className="w-4 h-4" aria-hidden="true" />
            </div>
            <p className="text-sm font-medium text-slate-900">No reminders scheduled</p>
            <p className="mt-1 text-xs text-slate-500">
              Open any deadline from your dashboard to schedule an Email or Push alert.
            </p>
          </div>
        ) : (
          <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-medium text-slate-500">
                    <th className="py-3 px-5">Subject</th>
                    <th className="py-3 px-4">Deadline</th>
                    <th className="py-3 px-4">Remind At</th>
                    <th className="py-3 px-4">Channel</th>
                    <th className="py-3 px-4">State</th>
                    <th className="py-3 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {reminders.map((rem) => (
                    <tr key={rem.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-5 font-mono font-semibold text-[#1D4ED8] whitespace-nowrap">
                        {rem.subjectCode}
                      </td>
                      <td className="py-3.5 px-4 text-slate-900 font-medium">
                        {rem.deadlineTitle}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {new Date(rem.remindAt).toLocaleString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                        {REMINDER_CHANNEL_LABELS[rem.channel]}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={
                            rem.isSent
                              ? 'text-[#16A34A] font-medium'
                              : 'text-slate-600 font-medium'
                          }
                        >
                          {rem.isSent ? 'Delivered' : 'Scheduled'}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onDeleteReminder(rem.id)}
                          aria-label="Cancel reminder"
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Dispatched Notifications Outbox */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">
          Delivered Notifications · {deliveries.length}
        </h2>

        {deliveries.length === 0 ? (
          <div className="bg-white border border-slate-200/90 rounded-xl p-8 text-center text-xs text-slate-500">
            No notifications dispatched yet.
          </div>
        ) : (
          <div className="bg-white border border-slate-200/90 rounded-xl divide-y divide-slate-100 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            {deliveries.map((item) => (
              <div
                key={item.id}
                className="p-4 sm:px-5 flex items-start justify-between gap-4 hover:bg-slate-50/60 transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                    {item.channel === 'EMAIL' ? (
                      <Mail className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Smartphone className="w-4 h-4" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900">{item.subjectLine}</p>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">{item.body}</p>
                    <p className="mt-1.5 text-xs text-slate-400 font-mono tabular-nums">
                      {item.channel} · {item.recipientEmail} ·{' '}
                      {new Date(item.sentAt).toLocaleString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

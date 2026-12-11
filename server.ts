import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { AuthApplicationService } from './src/application/services/AuthApplicationService.ts';
import { DeadlineApplicationService } from './src/application/services/DeadlineApplicationService.ts';
import { ReminderSchedulerService } from './src/application/services/ReminderSchedulerService.ts';
import { SubjectApplicationService } from './src/application/services/SubjectApplicationService.ts';
import { UserDTO } from './src/application/dtos/Contracts.ts';
import { DeadlineStatus, UserRole } from './src/domain/value-objects/Enums.ts';
import { GoogleAuthAdapter } from './src/infrastructure/auth/GoogleAuthAdapter.ts';
import { JsonDatabaseAdapter } from './src/infrastructure/database/JsonDatabaseAdapter.ts';
import { EmailServiceAdapter } from './src/infrastructure/email/EmailServiceAdapter.ts';
import { PushServiceAdapter } from './src/infrastructure/push/PushServiceAdapter.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface AuthenticatedRequest extends Request {
  currentUser?: UserDTO;
  sessionToken?: string;
}

async function bootstrap(): Promise<void> {
  const app = express();
  app.use(express.json());

  // Composition Root (Infrastructure -> Application Services)
  const database = new JsonDatabaseAdapter();
  const googleAuth = new GoogleAuthAdapter();
  const emailService = new EmailServiceAdapter();
  const pushService = new PushServiceAdapter();

  const authService = new AuthApplicationService(database, googleAuth);
  const subjectService = new SubjectApplicationService(database);
  const deadlineService = new DeadlineApplicationService(database, emailService);
  const reminderService = new ReminderSchedulerService(
    database,
    emailService,
    pushService
  );

  // Reminder Worker Cron (every 30 seconds)
  setInterval(() => {
    reminderService.processDueReminders().catch((err) => {
      console.error('Reminder worker tick error:', err);
    });
  }, 30_000);

  const requireAuth = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    const header = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : undefined;
    const user = await authService.resolveSession(token);
    if (!user) {
      res.status(401).json({ error: 'Unauthorized: please sign in with Google.' });
      return;
    }
    req.currentUser = user;
    req.sessionToken = token;
    next();
  };

  // Auth Endpoints (IAuth)
  app.post('/api/auth/register', async (req, res) => {
    try {
      const session = await authService.registerAccount(req.body);
      res.status(201).json(session);
    } catch (error: unknown) {
      const err = error as Error & { fieldErrors?: Record<string, string> };
      res.status(400).json({
        error: err.message || 'Unable to register account.',
        fieldErrors: err.fieldErrors,
      });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const session = await authService.loginWithPassword(req.body);
      res.json(session);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Invalid email or password.';
      res.status(401).json({ error: message });
    }
  });

app.get('/api/auth/config', (_req, res) => {
    const googleClientId =
      process.env.GOOGLE_CLIENT_ID?.trim() ||
      process.env.VITE_GOOGLE_CLIENT_ID?.trim() ||
      '';
    res.json({ googleClientId });
  });
app.post('/api/auth/google', async (req, res) => {
    try {
      const session = await authService.loginWithGoogle(req.body);
      res.json(session);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Google authentication failed.';
      res.status(401).json({ error: message });
    }
  });
  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.currentUser });
  });

  app.post('/api/auth/role', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const role = req.body.role as UserRole;
      if (role !== UserRole.STUDENT && role !== UserRole.INSTRUCTOR) {
        res.status(400).json({ error: 'Invalid user role.' });
        return;
      }
      const user = await authService.switchRole(req.currentUser!.id, role);
      res.json({ user });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unable to switch role.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.sessionToken) {
      authService.logout(req.sessionToken);
    }
    res.status(204).send();
  });

  // Subject Endpoints (ISubject)
  app.get('/api/subjects', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const subjects = await subjectService.listSubjects(req.currentUser!.id);
      res.json({ subjects });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to load subjects.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/subjects', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const subject = await subjectService.createSubject(req.currentUser!.id, req.body);
      res.status(201).json({ subject });
    } catch (error: unknown) {
      const err = error as Error & { fieldErrors?: Record<string, string> };
      res.status(400).json({
        error: err.message || 'Unable to create subject.',
        fieldErrors: err.fieldErrors,
      });
    }
  });

  app.patch('/api/subjects/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const subject = await subjectService.updateSubject(
        req.currentUser!.id,
        String(req.params.id),
        req.body
      );
      res.json({ subject });
    } catch (error: unknown) {
      const err = error as Error & { fieldErrors?: Record<string, string> };
      res.status(400).json({
        error: err.message || 'Unable to update subject.',
        fieldErrors: err.fieldErrors,
      });
    }
  });

  app.delete('/api/subjects/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      await subjectService.deleteSubject(req.currentUser!.id, String(req.params.id));
      res.status(204).send();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unable to delete subject.';
      res.status(400).json({ error: message });
    }
  });

  // Deadline Endpoints (IDeadline)
  app.get('/api/deadlines', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const subjectId =
        typeof req.query.subjectId === 'string' && req.query.subjectId
          ? req.query.subjectId
          : undefined;
      const status =
        typeof req.query.status === 'string' && req.query.status
          ? (req.query.status as DeadlineStatus)
          : undefined;

      const deadlines = await deadlineService.listDeadlines(req.currentUser!.id, {
        subjectId,
        status,
      });
      res.json({ deadlines });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to load deadlines.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/deadlines', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const deadline = await deadlineService.addDeadline(req.currentUser!.id, req.body);
      res.status(201).json({ deadline });
    } catch (error: unknown) {
      const err = error as Error & { fieldErrors?: Record<string, string> };
      res.status(400).json({
        error: err.message || 'Unable to save deadline.',
        fieldErrors: err.fieldErrors,
      });
    }
  });

  app.patch('/api/deadlines/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const deadline = await deadlineService.updateDeadline(
        req.currentUser!.id,
        String(req.params.id),
        req.body
      );
      res.json({ deadline });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unable to update deadline.';
      res.status(400).json({ error: message });
    }
  });

  app.post(
    '/api/deadlines/:id/transition',
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      try {
        const deadline = await deadlineService.transitionDeadline(
          req.currentUser!.id,
          String(req.params.id),
          req.body
        );
        res.json({ deadline });
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : 'Unable to transition deadline state.';
        res.status(400).json({ error: message });
      }
    }
  );

  app.delete('/api/deadlines/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      await deadlineService.deleteDeadline(req.currentUser!.id, String(req.params.id));
      res.status(204).send();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unable to delete deadline.';
      res.status(400).json({ error: message });
    }
  });

  // Reminder & Notification Endpoints (IReminder)
  app.get('/api/reminders', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const reminders = await reminderService.listRemindersForUser(req.currentUser!.id);
      res.json({ reminders });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to load reminders.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/reminders', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const reminder = await reminderService.scheduleReminder(
        req.currentUser!.id,
        req.body
      );
      res.status(201).json({ reminder });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unable to schedule reminder.';
      res.status(400).json({ error: message });
    }
  });

  app.delete('/api/reminders/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      await reminderService.deleteReminder(req.currentUser!.id, String(req.params.id));
      res.status(204).send();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unable to delete reminder.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/reminders/run-worker', requireAuth, async (_req, res) => {
    try {
      const dispatched = await reminderService.processDueReminders();
      res.json({ dispatched });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Worker execution failed.';
      res.status(500).json({ error: message });
    }
  });

  app.get(
    '/api/notifications/outbox',
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      try {
        const deliveries = await reminderService.getDeliveriesForUser(
          req.currentUser!.email
        );
        res.json({ deliveries });
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : 'Failed to load notification outbox.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Serve Vite or built static assets
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const portArgIdx = process.argv.indexOf('--port');
  const cliPort =
    portArgIdx !== -1 && process.argv[portArgIdx + 1]
      ? Number(process.argv[portArgIdx + 1])
      : NaN;
  const hostArgIdx = process.argv.indexOf('--host');
  const cliHost =
    hostArgIdx !== -1 && process.argv[hostArgIdx + 1]
      ? process.argv[hostArgIdx + 1]
      : undefined;

  const port = Number.isFinite(cliPort) && cliPort > 0 ? cliPort : Number(process.env.PORT) || 3000;
  const host = cliHost || '0.0.0.0';
  app.listen(port, host, () => {
    console.log(`Academic Deadline Tracker running on http://localhost:${port}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

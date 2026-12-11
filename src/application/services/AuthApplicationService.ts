import crypto from 'crypto';
import { User } from '../../domain/entities/User.ts';
import { IDatabase, IGoogleAuth } from '../../domain/repositories/Interfaces.ts';
import { UserRole } from '../../domain/value-objects/Enums.ts';
import {
  AuthSessionDTO,
  GoogleAuthInput,
  LoginInput,
  RegisterInput,
  UserDTO,
} from '../dtos/Contracts.ts';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export class AuthApplicationService {
  private readonly db: IDatabase;
  private readonly googleAuth: IGoogleAuth;
  private readonly sessions = new Map<string, string>();

  constructor(db: IDatabase, googleAuth: IGoogleAuth) {
    this.db = db;
    this.googleAuth = googleAuth;
  }

  async registerAccount(input: RegisterInput): Promise<AuthSessionDTO> {
    const fieldErrors: Record<string, string> = {};
    const name = input.name?.trim() ?? '';
    const email = input.email?.trim().toLowerCase() ?? '';
    const password = input.password ?? '';

    if (!name) fieldErrors.name = 'Full name is required.';
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      fieldErrors.email = 'Please enter a valid email address.';
    }
    if (password.length < 6) {
      fieldErrors.password = 'Password must be at least 6 characters.';
    }

    if (Object.keys(fieldErrors).length > 0) {
      const err = new Error('Please fix the highlighted registration fields.') as Error & {
        fieldErrors?: Record<string, string>;
      };
      err.fieldErrors = fieldErrors;
      throw err;
    }

    const existing = await this.db.users.findByEmail(email);
    if (existing) {
      const err = new Error(
        'An account with this email already exists. Please sign in instead.'
      ) as Error & { fieldErrors?: Record<string, string> };
      err.fieldErrors = { email: 'Email is already registered.' };
      throw err;
    }

    const now = new Date().toISOString();
    const user = new User({
      id: crypto.randomUUID(),
      email,
      name,
      googleId: `local-${crypto.randomUUID()}`,
      passwordHash: hashPassword(password),
      role: input.role ?? UserRole.STUDENT,
      createdAt: now,
      updatedAt: now,
    });

    await this.db.users.save(user);

    const token = `adt_${crypto.randomBytes(24).toString('hex')}`;
    this.sessions.set(token, user.id);

    return {
      token,
      user: user.toSafeJSON(),
    };
  }

  async loginWithPassword(input: LoginInput): Promise<AuthSessionDTO> {
    const email = input.email?.trim().toLowerCase() ?? '';
    const password = input.password ?? '';

    if (!email || !password) {
      throw new Error('Please enter both your email address and password.');
    }

    const user = await this.db.users.findByEmail(email);
    if (!user) {
      throw new Error('Invalid email or password.');
    }

    if (!user.passwordHash) {
      throw new Error(
        'This account uses Google Sign-In. Please click "Continue with Google".'
      );
    }

    if (!verifyPassword(password, user.passwordHash)) {
      throw new Error('Invalid email or password.');
    }

    const token = `adt_${crypto.randomBytes(24).toString('hex')}`;
    this.sessions.set(token, user.id);

    return {
      token,
      user: user.toSafeJSON(),
    };
  }

  async loginWithGoogle(input: GoogleAuthInput): Promise<AuthSessionDTO> {
    const validated = await this.googleAuth.validateTokenOrPayload(input);
    const now = new Date().toISOString();

    let user = await this.db.users.findByEmail(validated.email);
    if (!user) {
      user = new User({
        id: crypto.randomUUID(),
        email: validated.email,
        name: validated.name,
        googleId: validated.googleId,
        role: input.role ?? UserRole.STUDENT,
        createdAt: now,
        updatedAt: now,
      });
      await this.db.users.save(user);
} else {
      let changed = false;
      if (
        validated.googleId &&
        (user.googleId.startsWith('local-') || user.googleId.startsWith('google-oauth2-'))
      ) {
        user.googleId = validated.googleId;
        changed = true;
      }
      if (input.role && user.role !== input.role) {
        user.role = input.role;
        changed = true;
      }
      if (changed) {
        user.updatedAt = now;
        await this.db.users.save(user);
      }
    }

    const token = `adt_${crypto.randomBytes(24).toString('hex')}`;
    this.sessions.set(token, user.id);

    return {
      token,
      user: user.toSafeJSON(),
    };
  }

  async resolveSession(token: string | undefined): Promise<UserDTO | null> {
    if (!token) return null;
    const userId = this.sessions.get(token);
    if (!userId) return null;
    const user = await this.db.users.findById(userId);
    return user ? user.toSafeJSON() : null;
  }

  async switchRole(userId: string, role: UserRole): Promise<UserDTO> {
    const user = await this.db.users.findById(userId);
    if (!user) {
      throw new Error('User account not found.');
    }
    user.role = role;
    user.updatedAt = new Date().toISOString();
    await this.db.users.save(user);
    return user.toSafeJSON();
  }

  logout(token: string): void {
    this.sessions.delete(token);
  }
}

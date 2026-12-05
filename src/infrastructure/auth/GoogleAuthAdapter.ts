import crypto from 'crypto';
import { IGoogleAuth } from '../../domain/repositories/Interfaces.ts';

export class GoogleAuthAdapter implements IGoogleAuth {
  async validateTokenOrPayload(input: {
    email: string;
    name: string;
    googleId?: string;
  }): Promise<{ email: string; name: string; googleId: string }> {
    const email = input.email?.trim().toLowerCase();
    const name = input.name?.trim();

    if (!email || !email.includes('@')) {
      throw new Error('Google OAuth validation failed: a valid Google email address is required.');
    }
    if (!name) {
      throw new Error('Google OAuth validation failed: student display name is required.');
    }

    const googleId =
      input.googleId?.trim() ||
      `google-oauth2-${crypto.createHash('sha256').update(email).digest('hex').slice(0, 16)}`;

    return {
      email,
      name,
      googleId,
    };
  }
}

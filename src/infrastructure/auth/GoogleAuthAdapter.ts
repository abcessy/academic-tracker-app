import { IGoogleAuth } from '../../domain/repositories/Interfaces.ts';

interface GoogleTokenInfoResponse {
  aud?: string;
  azp?: string;
  email?: string;
  email_verified?: boolean | string;
  sub?: string;
  error_description?: string;
}

interface GoogleUserInfoResponse {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  given_name?: string;
}

export class GoogleAuthAdapter implements IGoogleAuth {
  async validateTokenOrPayload(input: {
    accessToken?: string;
    email?: string;
    name?: string;
    googleId?: string;
  }): Promise<{ email: string; name: string; googleId: string }> {
    const accessToken = input.accessToken?.trim();
    const configuredClientId =
      process.env.GOOGLE_CLIENT_ID?.trim() ||
      process.env.VITE_GOOGLE_CLIENT_ID?.trim() ||
      '';

    if (!configuredClientId) {
      throw new Error(
        'Google Sign-In is not configured on this server yet. Please sign in or create an account with your email and password.'
      );
    }

    if (!accessToken) {
      throw new Error(
        'Google Sign-In requires selecting your Google account through the Google prompt.'
      );
    }

    const tokenInfoRes = await fetch(
      `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(accessToken)}`
    );
    if (!tokenInfoRes.ok) {
      throw new Error('Google Sign-In session expired or is invalid. Please try again.');
    }

    const tokenInfo = (await tokenInfoRes.json()) as GoogleTokenInfoResponse;
    const tokenClientId = tokenInfo.azp || tokenInfo.aud || '';
    if (tokenClientId !== configuredClientId) {
      throw new Error('Google Sign-In token does not belong to this application.');
    }

    const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });
    if (!userInfoRes.ok) {
      throw new Error('Unable to load your Google profile details. Please try again.');
    }

    const profile = (await userInfoRes.json()) as GoogleUserInfoResponse;
    const email = profile.email?.trim().toLowerCase() || '';
    const isVerified = profile.email_verified === true;

    if (!email || !email.includes('@') || !isVerified) {
      throw new Error('Your Google account must have a verified email address.');
    }

    const googleId = profile.sub?.trim() || tokenInfo.sub?.trim() || '';
    if (!googleId) {
      throw new Error('Google account identifier is missing.');
    }

    const name =
      profile.name?.trim() ||
      profile.given_name?.trim() ||
      email.split('@')[0];

    return {
      email,
      name,
      googleId,
    };
  }
}
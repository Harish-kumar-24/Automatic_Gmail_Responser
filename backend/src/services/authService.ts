import { OAuth2Client } from 'google-auth-library';
import jwt, { type SignOptions } from 'jsonwebtoken';
import type { AuthResponse, GoogleAuthRequest } from '../../../shared/src/index.js';
import { getEnv } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { mapUserSettings } from './mappers.js';

export interface JwtClaims {
  sub: string;
  email: string;
  name: string;
}

interface VerifiedGoogleIdentity {
  sub: string;
  email: string;
  name: string;
  picture?: string;
}

const oauthClient = new OAuth2Client();

async function verifyGoogleIdToken(idToken: string, clientId: string): Promise<VerifiedGoogleIdentity> {
  const ticket = await oauthClient.verifyIdToken({
    idToken,
    audience: clientId,
  });

  const payload = ticket.getPayload();
  if (!payload || !payload.sub || !payload.email || !payload.email_verified) {
    throw new AppError(401, 'GOOGLE_AUTH_INVALID', 'Google ID token is missing verified email claims.');
  }

  return {
    sub: payload.sub,
    email: payload.email.toLowerCase(),
    name: payload.name ?? payload.email.split('@')[0] ?? 'User',
    picture: payload.picture,
  };
}

async function verifyGoogleAccessToken(
  accessToken: string,
  expectedClientId: string,
): Promise<VerifiedGoogleIdentity> {
  const tokenInfoRes = await fetch(
    `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(accessToken)}`,
  );

  if (!tokenInfoRes.ok) {
    throw new AppError(401, 'GOOGLE_AUTH_INVALID', 'Failed to verify Google access token.');
  }

  const tokenInfo = (await tokenInfoRes.json()) as {
    aud?: string;
    azp?: string;
    sub?: string;
    email?: string;
    email_verified?: string | boolean;
  };

  const clientMatches =
    tokenInfo.aud === expectedClientId || tokenInfo.azp === expectedClientId;
  if (!clientMatches) {
    throw new AppError(401, 'GOOGLE_CLIENT_MISMATCH', 'Google token was not issued for this application.');
  }

  const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!userInfoRes.ok) {
    throw new AppError(401, 'GOOGLE_USERINFO_FAILED', 'Unable to fetch verified Google profile.');
  }

  const userInfo = (await userInfoRes.json()) as {
    sub?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  };

  if (!userInfo.sub || !userInfo.email || !userInfo.email_verified) {
    throw new AppError(401, 'GOOGLE_EMAIL_UNVERIFIED', 'Google account email is not verified.');
  }

  return {
    sub: userInfo.sub,
    email: userInfo.email.toLowerCase(),
    name: userInfo.name ?? userInfo.email.split('@')[0] ?? 'User',
    picture: userInfo.picture,
  };
}

export function signJwtToken(claims: JwtClaims): { token: string; expiresAt: string } {
  const env = getEnv();
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
    issuer: 'mailcraft-api',
  };

  const token = jwt.sign(claims, env.JWT_SECRET, options);
  const decoded = jwt.decode(token) as { exp?: number } | null;
  const expiresAt = decoded?.exp
    ? new Date(decoded.exp * 1000).toISOString()
    : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  return { token, expiresAt };
}

export function verifyJwtToken(token: string): JwtClaims {
  const env = getEnv();
  const decoded = jwt.verify(token, env.JWT_SECRET, { issuer: 'mailcraft-api' });

  if (
    typeof decoded !== 'object' ||
    decoded === null ||
    typeof decoded.sub !== 'string' ||
    typeof decoded.email !== 'string' ||
    typeof decoded.name !== 'string'
  ) {
    throw new AppError(401, 'INVALID_TOKEN', 'Malformed JWT payload.');
  }

  return {
    sub: decoded.sub,
    email: decoded.email,
    name: decoded.name,
  };
}

export async function authenticateWithGoogle(input: GoogleAuthRequest): Promise<AuthResponse> {
  const env = getEnv();

  let identity: VerifiedGoogleIdentity;
  if (input.idToken) {
    identity = await verifyGoogleIdToken(input.idToken, env.GOOGLE_CLIENT_ID);
  } else if (input.accessToken) {
    identity = await verifyGoogleAccessToken(input.accessToken, env.GOOGLE_CLIENT_ID);
  } else {
    throw new AppError(400, 'MISSING_CREDENTIALS', 'Either idToken or accessToken is required.');
  }

  const user = await prisma.user.upsert({
    where: { googleSub: identity.sub },
    update: {
      email: identity.email,
      name: identity.name,
      picture: identity.picture ?? null,
    },
    create: {
      googleSub: identity.sub,
      email: identity.email,
      name: identity.name,
      picture: identity.picture ?? null,
      settings: {
        create: {},
      },
    },
    include: {
      settings: true,
    },
  });

  const settings =
    user.settings ??
    (await prisma.userSettings.create({
      data: { userId: user.id },
    }));

  const { token, expiresAt } = signJwtToken({
    sub: user.id,
    email: user.email,
    name: user.name,
  });

  return {
    token,
    expiresAt,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      picture: user.picture ?? undefined,
    },
    settings: mapUserSettings(settings),
  };
}

export async function getCurrentUserProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { settings: true },
  });

  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'Authenticated user account no longer exists.');
  }

  const settings =
    user.settings ??
    (await prisma.userSettings.create({
      data: { userId: user.id },
    }));

  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      picture: user.picture ?? undefined,
    },
    settings: mapUserSettings(settings),
  };
}

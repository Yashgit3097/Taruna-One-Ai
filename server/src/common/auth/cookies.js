import { env } from '../../config/env.js';

export function getSessionCookieOptions() {
  return {
    httpOnly: true,
    secure: env.isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: env.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
  };
}

export function setSessionCookie(res, rawToken) {
  res.cookie(env.SESSION_COOKIE_NAME, rawToken, getSessionCookieOptions());
}

export function clearSessionCookie(res) {
  res.clearCookie(env.SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: 'lax',
    path: '/',
  });
}

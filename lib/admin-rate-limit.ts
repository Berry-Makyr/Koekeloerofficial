/**
 * Shared (DB-backed) rate limiter for admin login attempts.
 * Survives across Vercel serverless instances unlike in-memory Maps.
 */

import prisma from '@/lib/prisma';

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 8;
const LOCKOUT_MS = 30 * 60 * 1000;

/** Purposes that must deny the request when the rate-limit store is unavailable. */
const FAIL_CLOSED_PURPOSES = new Set([
  'admin-login',
  'customer-login',
  'customer-register',
  'checkout-order',
  'password-reset',
  'password-reset-submit',
]);

function getClientKey(req: Request, purpose = 'admin-login'): string {
  const forwarded = req.headers.get('x-forwarded-for');
  const ip = forwarded
    ? forwarded.split(',')[0]?.trim() || 'unknown'
    : req.headers.get('x-real-ip')?.trim() || 'unknown';
  return `${purpose}:${ip}`;
}

export async function checkAdminLoginRateLimit(
  req: Request,
  purpose = 'admin-login'
): Promise<{
  allowed: boolean;
  retryAfterSeconds?: number;
}> {
  const key = getClientKey(req, purpose);
  const now = Date.now();

  try {
    const row = await prisma.rateLimitBucket.findUnique({ where: { key } });
    if (!row) return { allowed: true };

    if (row.lockedUntil && row.lockedUntil.getTime() > now) {
      return {
        allowed: false,
        retryAfterSeconds: Math.ceil((row.lockedUntil.getTime() - now) / 1000),
      };
    }

    if (now - row.windowStart.getTime() > WINDOW_MS) {
      await prisma.rateLimitBucket.delete({ where: { key } }).catch(() => undefined);
      return { allowed: true };
    }

    if (row.count >= MAX_ATTEMPTS) {
      const lockedUntil = new Date(now + LOCKOUT_MS);
      await prisma.rateLimitBucket.update({
        where: { key },
        data: { lockedUntil },
      });
      return { allowed: false, retryAfterSeconds: Math.ceil(LOCKOUT_MS / 1000) };
    }

    return { allowed: true };
  } catch (error) {
    console.error('Rate limit check failed:', error);
    // Auth and checkout fail closed so a database outage cannot become unlimited attempts.
    if (FAIL_CLOSED_PURPOSES.has(purpose)) {
      return { allowed: false, retryAfterSeconds: 60 };
    }
    return { allowed: true };
  }
}

export async function recordAdminLoginFailure(
  req: Request,
  purpose = 'admin-login'
) {
  const key = getClientKey(req, purpose);
  const now = new Date();

  try {
    const existing = await prisma.rateLimitBucket.findUnique({ where: { key } });
    if (!existing || Date.now() - existing.windowStart.getTime() > WINDOW_MS) {
      await prisma.rateLimitBucket.upsert({
        where: { key },
        create: {
          key,
          count: 1,
          windowStart: now,
          lockedUntil: null,
        },
        update: {
          count: 1,
          windowStart: now,
          lockedUntil: null,
        },
      });
      return;
    }

    const nextCount = existing.count + 1;
    await prisma.rateLimitBucket.update({
      where: { key },
      data: {
        count: nextCount,
        lockedUntil: nextCount >= MAX_ATTEMPTS ? new Date(Date.now() + LOCKOUT_MS) : null,
      },
    });
  } catch {
    // best-effort
  }
}

export async function clearAdminLoginFailures(req: Request, purpose = 'admin-login') {
  try {
    await prisma.rateLimitBucket.delete({ where: { key: getClientKey(req, purpose) } });
  } catch {
    // ignore
  }
}

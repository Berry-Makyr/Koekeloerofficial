import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import prisma from '@/lib/prisma';
import { signAdminSessionToken, setAdminSessionCookie, DEFAULT_ADMIN_CONFIG } from '@/lib/admin-auth';
import { createAuditLog } from '@/lib/audit';
import {
  checkAdminLoginRateLimit,
  recordAdminLoginFailure,
  clearAdminLoginFailures,
} from '@/lib/admin-rate-limit';
import { UserRole, UserStatus } from '@prisma/client';

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

export async function POST(req: NextRequest) {
  try {
    const rate = await checkAdminLoginRateLimit(req);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many login attempts. Try again later.' },
        {
          status: 429,
          headers: rate.retryAfterSeconds
            ? { 'Retry-After': String(rate.retryAfterSeconds) }
            : undefined,
        }
      );
    }

    const body = await req.json();
    const { email, password } = body;

    if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }

    if (email.length > 254 || password.length > 128) {
      await recordAdminLoginFailure(req);
      return NextResponse.json({ error: 'Invalid staff email or password' }, { status: 401 });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password;

    // 1. Database admin user (preferred — required in production)
    try {
      const user = await prisma.user.findUnique({
        where: { email: cleanEmail },
      });

      if (user && user.passwordHash) {
        if (user.status !== UserStatus.ACTIVE) {
          await recordAdminLoginFailure(req);
          return NextResponse.json(
            { error: 'Account suspended. Contact system administrator.' },
            { status: 403 }
          );
        }

        if (
          user.role !== UserRole.STAFF &&
          user.role !== UserRole.ADMIN &&
          user.role !== UserRole.SUPER_ADMIN
        ) {
          await recordAdminLoginFailure(req);
          return NextResponse.json(
            { error: 'Access denied: Staff or administrator account required.' },
            { status: 403 }
          );
        }

        const isMatch = await bcrypt.compare(cleanPassword, user.passwordHash);
        if (isMatch) {
          const token = await signAdminSessionToken({
            adminId: user.id,
            email: user.email,
            role: user.role as 'STAFF' | 'ADMIN' | 'SUPER_ADMIN',
            name: `${user.firstName} ${user.lastName}`,
          });

          await setAdminSessionCookie(token);
          await clearAdminLoginFailures(req);

          try {
            await createAuditLog({
              userId: user.id,
              action: 'ADMIN_LOGIN_SUCCESS',
              entityType: 'AdminSession',
              entityId: user.id,
              ipAddress: req.headers.get('x-forwarded-for') || null,
            });
          } catch {
            // Audit is best-effort when DB is flaky
          }

          return NextResponse.json({
            message: 'Authenticated successfully',
            admin: {
              id: user.id,
              email: user.email,
              name: `${user.firstName} ${user.lastName}`,
              role: user.role,
            },
          });
        }

        await recordAdminLoginFailure(req);
        return NextResponse.json({ error: 'Invalid staff email or password' }, { status: 401 });
      }
    } catch {
      // Database unavailable — fall through to seed admin only if explicitly allowed
    }

    // 2. Dev-only seed admin — NEVER in production / Vercel production deploys
    const isProd =
      process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production';
    const seedPassword = process.env.ADMIN_DEFAULT_PASSWORD?.trim();
    const allowSeed =
      !isProd &&
      process.env.ADMIN_ALLOW_SEED === 'true' &&
      Boolean(seedPassword);

    if (!allowSeed || !seedPassword) {
      await recordAdminLoginFailure(req);
      return NextResponse.json({ error: 'Invalid staff email or password' }, { status: 401 });
    }

    const envAdminEmail = (
      process.env.ADMIN_DEFAULT_EMAIL || DEFAULT_ADMIN_CONFIG.email
    )
      .toLowerCase()
      .trim();

    if (
      timingSafeEqual(cleanEmail, envAdminEmail) &&
      timingSafeEqual(cleanPassword, seedPassword)
    ) {
      const token = await signAdminSessionToken({
        adminId: 'seed-super-admin',
        email: envAdminEmail,
        role: 'SUPER_ADMIN',
        name: 'Koekeloer Super Admin',
      });

      await setAdminSessionCookie(token);
      await clearAdminLoginFailures(req);

      return NextResponse.json({
        message: 'Authenticated successfully',
        admin: {
          id: 'seed-super-admin',
          email: envAdminEmail,
          name: 'Koekeloer Super Admin',
          role: 'SUPER_ADMIN',
        },
      });
    }

    await recordAdminLoginFailure(req);
    return NextResponse.json({ error: 'Invalid staff email or password' }, { status: 401 });
  } catch (error) {
    console.error('Admin auth login error:', error);
    return NextResponse.json(
      { error: 'Authentication service encountered an error' },
      { status: 500 }
    );
  }
}

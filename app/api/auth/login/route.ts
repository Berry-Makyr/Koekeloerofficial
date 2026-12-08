import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { LoginSchema } from '@/lib/validators';
import { verifyPassword, signSessionToken, setSessionCookie } from '@/lib/auth';
import { createAuditLog } from '@/lib/audit';
import { UserRole, UserStatus } from '@prisma/client';
import {
  checkAdminLoginRateLimit,
  recordAdminLoginFailure,
  clearAdminLoginFailures,
} from '@/lib/admin-rate-limit';
import { assertSameOriginMutation } from '@/lib/safe-url';

export async function POST(req: NextRequest) {
  try {
    if (!assertSameOriginMutation(req)) {
      return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
    }

    const rate = await checkAdminLoginRateLimit(req, 'customer-login');
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many sign-in attempts. Please wait and try again.' },
        {
          status: 429,
          headers: rate.retryAfterSeconds
            ? { 'Retry-After': String(rate.retryAfterSeconds) }
            : undefined,
        }
      );
    }

    const body = await req.json();
    const { email, password } = LoginSchema.parse(body);
    const cleanEmail = email.toLowerCase().trim();

    let user;
    try {
      user = await prisma.user.findUnique({
        where: { email: cleanEmail },
      });
    } catch (dbErr) {
      console.error('Customer login DB error:', dbErr);
      return NextResponse.json(
        { error: 'Unable to sign in right now. Please try again.' },
        { status: 503 }
      );
    }

    if (user && user.passwordHash) {
      if (user.status !== UserStatus.ACTIVE) {
        await recordAdminLoginFailure(req, 'customer-login');
        return NextResponse.json(
          { error: 'Your account is suspended. Please contact support.' },
          { status: 403 }
        );
      }

      const isPasswordValid = await verifyPassword(password, user.passwordHash);
      if (!isPasswordValid) {
        await recordAdminLoginFailure(req, 'customer-login');
        try {
          await createAuditLog({
            userId: user.id,
            action: 'FAILED_CUSTOMER_LOGIN_ATTEMPT',
            entityType: 'User',
            entityId: user.id,
            ipAddress: req.headers.get('x-forwarded-for') || null,
          });
        } catch {
          // best-effort
        }

        return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
      }

      try {
        await prisma.user.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        });
      } catch {
        // Non-critical
      }

      const token = await signSessionToken({
        userId: user.id,
        email: user.email,
        role: UserRole.CUSTOMER,
        name: `${user.firstName} ${user.lastName}`,
      });

      await setSessionCookie(token);
      await clearAdminLoginFailures(req, 'customer-login');

      return NextResponse.json({
        message: 'Signed in successfully',
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          phone: user.phone,
          role: 'CUSTOMER',
        },
      });
    }

    await recordAdminLoginFailure(req, 'customer-login');
    return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
  } catch (error: unknown) {
    const err = error as { name?: string; errors?: Array<{ message?: string }> };
    if (err?.name === 'ZodError') {
      await recordAdminLoginFailure(req, 'customer-login');
      return NextResponse.json(
        { error: err.errors?.[0]?.message || 'Invalid login details' },
        { status: 400 }
      );
    }
    console.error('Customer login error:', error);
    return NextResponse.json(
      { error: 'Failed to sign in. Please try again.' },
      { status: 500 }
    );
  }
}

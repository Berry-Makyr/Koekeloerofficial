import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { RegisterSchema } from '@/lib/validators';
import { hashPassword, signSessionToken, setSessionCookie } from '@/lib/auth';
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

    const rate = await checkAdminLoginRateLimit(req, 'customer-register');
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many registration attempts. Please wait and try again.' },
        {
          status: 429,
          headers: rate.retryAfterSeconds
            ? { 'Retry-After': String(rate.retryAfterSeconds) }
            : undefined,
        }
      );
    }

    const body = await req.json();
    const validatedData = RegisterSchema.parse(body);
    const email = validatedData.email.toLowerCase().trim();

    const passwordHash = await hashPassword(validatedData.password);

    // 1. Check if user already exists
    let existingUser;
    try {
      existingUser = await prisma.user.findUnique({ where: { email } });
    } catch (dbErr) {
      console.error('Registration DB lookup failed:', dbErr);
      return NextResponse.json(
        { error: 'Unable to create account right now. Please try again.' },
        { status: 503 }
      );
    }

    if (existingUser) {
      await recordAdminLoginFailure(req, 'customer-register');
      // Uniform-ish message to reduce enumeration usefulness under rate limits
      return NextResponse.json(
        { error: 'Unable to create account with that email. Try signing in instead.' },
        { status: 409 }
      );
    }

    let user;
    try {
      // Customer registration ALWAYS creates CUSTOMER role — never Admin/Staff
      user = await prisma.user.create({
        data: {
          email,
          passwordHash,
          firstName: validatedData.firstName.trim(),
          lastName: validatedData.lastName.trim(),
          phone: validatedData.phone?.trim() || null,
          role: UserRole.CUSTOMER,
          status: UserStatus.ACTIVE,
          emailVerified: false,
        },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          phone: true,
          role: true,
          status: true,
          createdAt: true,
        },
      });
    } catch (dbErr) {
      console.error('Registration DB create failed:', dbErr);
      await recordAdminLoginFailure(req, 'customer-register');
      return NextResponse.json(
        { error: 'Unable to create account right now. Please try again.' },
        { status: 503 }
      );
    }

    try {
      await createAuditLog({
        userId: user.id,
        action: 'CUSTOMER_REGISTERED',
        entityType: 'User',
        entityId: user.id,
        newValue: { email: user.email, role: 'CUSTOMER' },
        ipAddress: req.headers.get('x-forwarded-for') || null,
      });
    } catch {
      // best-effort
    }

    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      role: UserRole.CUSTOMER,
      name: `${user.firstName} ${user.lastName}`,
    });

    await setSessionCookie(token);
    await clearAdminLoginFailures(req, 'customer-register');

    return NextResponse.json(
      {
        message: 'Account created successfully',
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          phone: user.phone,
          role: 'CUSTOMER',
        },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const err = error as { name?: string; errors?: Array<{ message?: string }> };
    if (err?.name === 'ZodError') {
      await recordAdminLoginFailure(req, 'customer-register');
      return NextResponse.json(
        { error: err.errors?.[0]?.message || 'Invalid registration data' },
        { status: 400 }
      );
    }
    console.error('Registration error:', error);
    return NextResponse.json(
      { error: 'Failed to create account. Please try again.' },
      { status: 500 }
    );
  }
}

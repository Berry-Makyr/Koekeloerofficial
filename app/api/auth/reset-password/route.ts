import { createHash } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { UserStatus } from '@prisma/client';
import prisma from '@/lib/prisma';
import { ResetPasswordSchema } from '@/lib/validators';
import { assertSameOriginMutation } from '@/lib/safe-url';
import { hashPassword } from '@/lib/auth';
import { checkAdminLoginRateLimit, recordAdminLoginFailure } from '@/lib/admin-rate-limit';

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function POST(req: NextRequest) {
  if (!assertSameOriginMutation(req)) {
    return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
  }

  const rate = await checkAdminLoginRateLimit(req, 'password-reset-submit');
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many attempts. Please wait and try again.' },
      {
        status: 429,
        headers: rate.retryAfterSeconds
          ? { 'Retry-After': String(rate.retryAfterSeconds) }
          : undefined,
      }
    );
  }

  let token = '';
  let password = '';
  try {
    const body = await req.json();
    const parsed = ResetPasswordSchema.parse(body);
    token = parsed.token;
    password = parsed.password;
  } catch (error) {
    await recordAdminLoginFailure(req, 'password-reset-submit');
    const message =
      error && typeof error === 'object' && 'issues' in error
        ? String((error as { issues?: Array<{ message?: string }> }).issues?.[0]?.message || '')
        : '';
    return NextResponse.json(
      { error: message || 'Reset link is invalid or has expired' },
      { status: 400 }
    );
  }

  const tokenHash = hashToken(token);

  try {
    const user = await prisma.user.findFirst({
      where: {
        passwordResetToken: tokenHash,
        passwordResetExpires: { gt: new Date() },
        status: UserStatus.ACTIVE,
      },
    });

    if (!user) {
      await recordAdminLoginFailure(req, 'password-reset-submit');
      return NextResponse.json(
        { error: 'Reset link is invalid or has expired' },
        { status: 400 }
      );
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: await hashPassword(password),
        passwordResetToken: null,
        passwordResetExpires: null,
      },
    });

    return NextResponse.json({ message: 'Password updated. You can sign in now.' });
  } catch (error) {
    console.error('Reset password error:', error);
    return NextResponse.json(
      { error: 'Unable to reset your password right now. Please try again.' },
      { status: 503 }
    );
  }
}

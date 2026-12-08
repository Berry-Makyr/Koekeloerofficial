import { createHash, randomBytes } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { UserStatus } from '@prisma/client';
import prisma from '@/lib/prisma';
import { ForgotPasswordSchema } from '@/lib/validators';
import { assertSameOriginMutation } from '@/lib/safe-url';
import { checkAdminLoginRateLimit, recordAdminLoginFailure } from '@/lib/admin-rate-limit';
import { sendPasswordResetEmail } from '@/lib/email';

const GENERIC = {
  message: 'If an account exists for that email, we sent a reset link.',
};

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function POST(req: NextRequest) {
  if (!assertSameOriginMutation(req)) {
    return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
  }

  const rate = await checkAdminLoginRateLimit(req, 'password-reset');
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many reset requests. Please wait and try again.' },
      {
        status: 429,
        headers: rate.retryAfterSeconds
          ? { 'Retry-After': String(rate.retryAfterSeconds) }
          : undefined,
      }
    );
  }

  let email = '';
  try {
    const body = await req.json();
    email = ForgotPasswordSchema.parse(body).email.toLowerCase().trim();
  } catch {
    await recordAdminLoginFailure(req, 'password-reset');
    return NextResponse.json({ error: 'Please enter a valid email address' }, { status: 400 });
  }

  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (user && user.passwordHash && user.status === UserStatus.ACTIVE) {
      const token = randomBytes(32).toString('base64url');
      await prisma.user.update({
        where: { id: user.id },
        data: {
          passwordResetToken: hashToken(token),
          passwordResetExpires: new Date(Date.now() + 60 * 60 * 1000),
        },
      });
      await sendPasswordResetEmail({
        to: user.email,
        name: user.firstName || 'there',
        token,
      });
    }
  } catch (error) {
    console.error('Forgot password error:', error);
  }

  return NextResponse.json(GENERIC);
}

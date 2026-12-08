import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import prisma from './prisma';
import { UserRole, UserStatus } from '@prisma/client';
import { resolveJwtSecret } from './security';

// Same secret the edge middleware can read. A separate admin secret
// signs a token the admin page then rejects as expired.
const ADMIN_JWT_SECRET = resolveJwtSecret(
  process.env.JWT_SECRET,
  'JWT_SECRET',
  'koekeloer_admin_dev_only_secret_change_me'
);

const ADMIN_SESSION_COOKIE_NAME = 'kkl_admin_session';
const ADMIN_SESSION_DURATION = 60 * 60 * 12; // 12 hours for admin sessions

export interface AdminSessionPayload {
  adminId: string;
  email: string;
  role: 'STAFF' | 'ADMIN' | 'SUPER_ADMIN';
  name: string;
}

// Fallback seed admin — only used in development when DB is unavailable
export const DEFAULT_ADMIN_CONFIG = {
  email: process.env.ADMIN_DEFAULT_EMAIL || 'admin@koekeloer.co.za',
  name: 'Koekeloer Administrator',
  role: 'SUPER_ADMIN' as const,
};

export async function signAdminSessionToken(payload: AdminSessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('12h')
    .sign(ADMIN_JWT_SECRET);
}

export async function verifyAdminSessionToken(token: string): Promise<AdminSessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, ADMIN_JWT_SECRET);
    return {
      adminId: payload.adminId as string,
      email: payload.email as string,
      role: payload.role as 'STAFF' | 'ADMIN' | 'SUPER_ADMIN',
      name: payload.name as string,
    };
  } catch {
    return null;
  }
}

export async function getCurrentAdmin() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(ADMIN_SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const session = await verifyAdminSessionToken(token);
    if (!session || !session.adminId) return null;

    const isStaffRole = (role: string) =>
      role === UserRole.STAFF || role === UserRole.ADMIN || role === UserRole.SUPER_ADMIN;

    // Check database if available — suspended/demoted users must not keep access
    try {
      const user = await prisma.user.findUnique({
        where: { id: session.adminId },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          role: true,
          status: true,
        },
      });

      if (user) {
        if (user.status === UserStatus.ACTIVE && isStaffRole(user.role)) {
          return {
            id: user.id,
            email: user.email,
            name: `${user.firstName} ${user.lastName}`,
            role: user.role as 'STAFF' | 'ADMIN' | 'SUPER_ADMIN',
          };
        }
        // Account exists but is suspended or no longer staff — invalidate session use
        return null;
      }

      // No DB row: allow only the explicit seed admin id outside production
      const isProd =
        process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production';
      if (
        !isProd &&
        session.adminId === 'seed-super-admin' &&
        isStaffRole(session.role)
      ) {
        return {
          id: session.adminId,
          email: session.email,
          name: session.name,
          role: session.role,
        };
      }

      return null;
    } catch {
      // Fail closed in production — JWT role must not override DB demotion/suspension during outages.
      // Dev seed admin may still rely on JWT when DB is down.
      const isProd =
        process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production';
      if (isProd) {
        console.error('getCurrentAdmin DB unreachable — denying admin session (fail closed)');
        return null;
      }
      if (isStaffRole(session.role)) {
        return {
          id: session.adminId,
          email: session.email,
          name: session.name,
          role: session.role,
        };
      }
      return null;
    }
  } catch (error) {
    console.error('Error fetching current admin:', error);
    return null;
  }
}

export async function requireAdminAuth(minimumRole: 'STAFF' | 'ADMIN' | 'SUPER_ADMIN' = 'STAFF') {
  const admin = await getCurrentAdmin();
  if (!admin) {
    throw new Error('UNAUTHORIZED: Admin authentication required');
  }

  const roleWeights = { STAFF: 1, ADMIN: 2, SUPER_ADMIN: 3 };
  if ((roleWeights[admin.role] || 0) < (roleWeights[minimumRole] || 0)) {
    throw new Error('FORBIDDEN: Insufficient administrative privileges');
  }

  return admin;
}

export async function setAdminSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: ADMIN_SESSION_DURATION,
    path: '/',
  });
}

export async function clearAdminSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 0,
    path: '/',
  });
}

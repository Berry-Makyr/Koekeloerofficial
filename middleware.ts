import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

function encodeSecret(value: string | undefined, label: string, fallbackDev: string): Uint8Array {
  const isProd = process.env.NODE_ENV === 'production';
  const secret = (value || '').trim();
  if (isProd && (!secret || secret.length < 32)) {
    throw new Error(`[security] ${label} must be set to a strong random secret (32+ chars) in production`);
  }
  return new TextEncoder().encode(secret || fallbackDev);
}

const CUSTOMER_JWT_SECRET = encodeSecret(
  process.env.JWT_SECRET,
  'JWT_SECRET',
  'koekeloer_customer_dev_only_secret_change_me'
);

// Must be JWT_SECRET. The edge check cannot see a separate admin secret,
// and a mismatch makes a valid login look expired.
const ADMIN_JWT_SECRET = encodeSecret(
  process.env.JWT_SECRET,
  'JWT_SECRET',
  'koekeloer_admin_dev_only_secret_change_me'
);

function withAdminSecurityHeaders(response: NextResponse) {
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Referrer-Policy', 'no-referrer');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  return response;
}

async function requireAdminJwt(req: NextRequest): Promise<NextResponse | null> {
  const adminToken = req.cookies.get('kkl_admin_session')?.value;
  if (!adminToken) {
    return withAdminSecurityHeaders(
      NextResponse.json({ error: 'Admin authentication required' }, { status: 401 })
    );
  }
  try {
    const { payload } = await jwtVerify(adminToken, ADMIN_JWT_SECRET);
    const role = (payload.role as string) || '';
    if (role !== 'STAFF' && role !== 'ADMIN' && role !== 'SUPER_ADMIN') {
      return withAdminSecurityHeaders(
        NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
      );
    }
  } catch {
    return withAdminSecurityHeaders(
      NextResponse.json({ error: 'Session expired' }, { status: 401 })
    );
  }
  return null;
}

function isLegacyAdminMutation(pathname: string, method: string): boolean {
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return false;
  if (pathname === '/api/inventory/adjust') return true;
  if (pathname === '/api/categories' && method === 'POST') return true;
  if (pathname === '/api/products' && method === 'POST') return true;
  if (pathname.startsWith('/api/products/') && (method === 'PUT' || method === 'DELETE' || method === 'PATCH')) {
    return true;
  }
  return false;
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const method = req.method.toUpperCase();

  // Legacy write routes outside /api/admin — still require admin JWT at the edge
  if (isLegacyAdminMutation(pathname, method)) {
    const denied = await requireAdminJwt(req);
    if (denied) return denied;
    return withAdminSecurityHeaders(NextResponse.next());
  }

  // Protect admin API except login + logout (logout must clear cookies even if expired)
  if (
    pathname.startsWith('/api/admin') &&
    pathname !== '/api/admin/auth/login' &&
    pathname !== '/api/admin/auth/logout'
  ) {
    const denied = await requireAdminJwt(req);
    if (denied) return denied;
    return withAdminSecurityHeaders(NextResponse.next());
  }

  // 1. Admin Routes (/admin, /admin/*)
  if (pathname.startsWith('/admin')) {
    if (pathname === '/admin/login') {
      const adminToken = req.cookies.get('kkl_admin_session')?.value;
      if (adminToken) {
        try {
          await jwtVerify(adminToken, ADMIN_JWT_SECRET);
          return withAdminSecurityHeaders(
            NextResponse.redirect(new URL('/admin', req.url))
          );
        } catch {
          // Invalid token, allow viewing login page
        }
      }
      return withAdminSecurityHeaders(NextResponse.next());
    }

    const adminToken = req.cookies.get('kkl_admin_session')?.value;

    if (!adminToken) {
      const adminLoginUrl = new URL('/admin/login', req.url);
      adminLoginUrl.searchParams.set('redirect', pathname);
      adminLoginUrl.searchParams.set('error', 'admin_auth_required');
      return withAdminSecurityHeaders(NextResponse.redirect(adminLoginUrl));
    }

    try {
      const { payload } = await jwtVerify(adminToken, ADMIN_JWT_SECRET);
      const role = (payload.role as string) || '';

      if (role !== 'STAFF' && role !== 'ADMIN' && role !== 'SUPER_ADMIN') {
        const adminLoginUrl = new URL('/admin/login', req.url);
        adminLoginUrl.searchParams.set('error', 'insufficient_permissions');
        return withAdminSecurityHeaders(NextResponse.redirect(adminLoginUrl));
      }
    } catch {
      const adminLoginUrl = new URL('/admin/login', req.url);
      adminLoginUrl.searchParams.set('redirect', pathname);
      adminLoginUrl.searchParams.set('error', 'session_expired');
      const response = NextResponse.redirect(adminLoginUrl);
      response.cookies.set('kkl_admin_session', '', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        path: '/',
        maxAge: 0,
      });
      return withAdminSecurityHeaders(response);
    }

    return withAdminSecurityHeaders(NextResponse.next());
  }

  // 2. Customer Account Routes (/account, /account/*)
  if (pathname.startsWith('/account')) {
    // Password recovery must work without a session. Logged-in visitors can still open these pages.
    if (pathname === '/account/forgot-password' || pathname === '/account/reset-password') {
      return NextResponse.next();
    }

    if (pathname === '/account/login') {
      const customerToken = req.cookies.get('kkl_session')?.value;
      if (customerToken) {
        try {
          await jwtVerify(customerToken, CUSTOMER_JWT_SECRET);
          return NextResponse.redirect(new URL('/account', req.url));
        } catch {
          // Token expired, allow customer login page
        }
      }
      return NextResponse.next();
    }

    const customerToken = req.cookies.get('kkl_session')?.value;
    if (!customerToken) {
      const loginUrl = new URL('/account/login', req.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }

    try {
      await jwtVerify(customerToken, CUSTOMER_JWT_SECRET);
    } catch {
      const loginUrl = new URL('/account/login', req.url);
      loginUrl.searchParams.set('redirect', pathname);
      loginUrl.searchParams.set('error', 'session_expired');
      return NextResponse.redirect(loginUrl);
    }

    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/admin/:path*',
    '/account/:path*',
    '/api/admin/:path*',
    '/api/products',
    '/api/products/:path*',
    '/api/categories',
    '/api/inventory/:path*',
  ],
};

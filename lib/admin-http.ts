import { NextResponse } from 'next/server';

export function adminAuthErrorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : String(error || '');
  if (message.startsWith('UNAUTHORIZED')) {
    return NextResponse.json({ error: message }, { status: 401 });
  }
  if (message.startsWith('FORBIDDEN')) {
    return NextResponse.json({ error: message }, { status: 403 });
  }
  return null;
}

export function zodErrorMessage(error: unknown): string | null {
  if (!error || typeof error !== 'object') return null;
  const e = error as {
    name?: string;
    errors?: Array<{ message?: string; path?: Array<string | number> }>;
    issues?: Array<{ message?: string; path?: Array<string | number> }>;
  };
  const isZod =
    e.name === 'ZodError' ||
    (Array.isArray(e.issues) && e.issues.length > 0) ||
    (Array.isArray(e.errors) && e.errors.length > 0);
  if (!isZod) return null;

  const issue = e.issues?.[0] || e.errors?.[0];
  if (!issue) return 'Invalid input';
  const path = Array.isArray(issue.path) && issue.path.length ? `${issue.path.join('.')}: ` : '';
  return `${path}${issue.message || 'Invalid input'}`;
}

/** Avoid FK failures for ephemeral seed admin ids */
export function auditUserId(adminId: string | null | undefined): string | null {
  if (!adminId || adminId === 'seed-super-admin') return null;
  return adminId;
}

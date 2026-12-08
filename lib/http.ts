import { NextResponse } from 'next/server';

/** JSON that must never be stored by a shared cache. */
export function jsonNoStore(
  body: unknown,
  init?: { status?: number; headers?: HeadersInit }
) {
  const headers = new Headers(init?.headers);
  headers.set('Cache-Control', 'no-store, private');
  return NextResponse.json(body, { status: init?.status, headers });
}

import 'server-only';
import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { AppError } from './errors';
import { fieldErrors } from '@/lib/auth/schemas';

const NO_STORE = { 'Cache-Control': 'no-store, private' };

export function ok<T>(data: T, init?: { status?: number }): NextResponse {
  return NextResponse.json({ ok: true, data }, { status: init?.status ?? 200, headers: NO_STORE });
}

export function fail(err: unknown): NextResponse {
  if (err instanceof AppError) {
    const headers: Record<string, string> = { ...NO_STORE };
    if (err.retryAfterSec) headers['Retry-After'] = String(err.retryAfterSec);
    return NextResponse.json(
      { ok: false, error: { code: err.code, message: err.message, retryable: err.retryable } },
      { status: err.status, headers },
    );
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      // fields: thông báo theo từng ô (không chứa giá trị người dùng nhập)
      { ok: false, error: { code: 'VALIDATION_FAILED', message: 'Dữ liệu gửi lên không hợp lệ.', retryable: false, fields: fieldErrors(err) } },
      { status: 400, headers: NO_STORE },
    );
  }
  // Không trả stack trace cho client
  console.error('[api] unexpected error', err instanceof Error ? `${err.name}: ${err.message}` : err);
  return NextResponse.json(
    { ok: false, error: { code: 'INTERNAL', message: 'Hệ thống đang bận, vui lòng thử lại.', retryable: true } },
    { status: 500, headers: NO_STORE },
  );
}

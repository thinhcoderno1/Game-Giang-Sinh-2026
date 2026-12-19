import { NextResponse, type NextRequest } from 'next/server';

/**
 * Chạy trước mọi trang: CSP có nonce (mỗi request), cookie CSRF ký HMAC, X-Robots-Tag.
 * Không làm xác thực ở đây — mọi kiểm tra quyền nằm ở server component / route handler.
 */
const CSRF_COOKIE = 'dq_csrf';

async function hmac(secret: string, input: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(input)));
  return btoa(String.fromCharCode(...sig)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function randomNonce(bytes = 18): string {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const INDEXABLE = new Set(['/', '/rules', '/privacy']);

export async function proxy(request: NextRequest) {
  const nonce = randomNonce(16);
  const isDev = process.env.NODE_ENV === 'development';
  const https = (process.env.APP_BASE_URL ?? '').startsWith('https://');
  // CAPTCHA Turnstile (chỉ khi được bật — OI-V2-07): cho phép script/iframe của Cloudflare
  const turnstile = process.env.CAPTCHA_PROVIDER === 'turnstile' ? ' https://challenges.cloudflare.com' : '';
  const csp = [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${turnstile}${isDev ? ` 'unsafe-eval'` : ''}`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' blob: data:`,
    `font-src 'self'`,
    `connect-src 'self'${turnstile}`,
    `frame-src 'self'${turnstile}`,
    `media-src 'self' blob: data:`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `frame-ancestors 'none'`,
    ...(https ? ['upgrade-insecure-requests'] : []),
  ].join('; ');

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', csp);

  const indexingAllowed = process.env.ALLOW_INDEXING === 'true' && process.env.APP_ENV === 'production';
  if (!indexingAllowed || !INDEXABLE.has(request.nextUrl.pathname)) {
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  }

  if (!request.cookies.get(CSRF_COOKIE) && process.env.SESSION_SECRET) {
    const n = randomNonce(18);
    const token = `${n}.${await hmac(process.env.SESSION_SECRET, `csrf:${n}`)}`;
    response.cookies.set(CSRF_COOKIE, token, { httpOnly: false, sameSite: 'strict', secure: https, path: '/', maxAge: 60 * 60 * 24 * 30 });
  }
  return response;
}

export const config = {
  matcher: [
    {
      source: '/((?!api|_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|assets|robots.txt|sitemap.xml|opengraph-image).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};

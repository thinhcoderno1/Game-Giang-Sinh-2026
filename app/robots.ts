import type { MetadataRoute } from 'next';
import { getEnv } from '@/lib/env';

export const dynamic = 'force-dynamic';

/** Chỉ cho index landing/thể lệ khi production và ALLOW_INDEXING=true. Robots KHÔNG phải biện pháp bảo mật. */
export default function robots(): MetadataRoute.Robots {
  const env = getEnv();
  if (env.APP_ENV !== 'production' || !env.ALLOW_INDEXING) return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: { userAgent: '*', allow: ['/', '/rules', '/privacy'], disallow: ['/game', '/rewards', '/invite', '/admin', '/api', '/auth', '/r', '/dev'] },
    sitemap: new URL('/sitemap.xml', env.APP_BASE_URL).toString(),
  };
}

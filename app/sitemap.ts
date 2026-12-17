import type { MetadataRoute } from 'next';
import { getEnv } from '@/lib/env';

export const dynamic = 'force-dynamic';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getEnv().APP_BASE_URL;
  return ['/', '/rules', '/privacy'].map((p) => ({ url: new URL(p, base).toString(), changeFrequency: 'daily' }));
}

import 'server-only';
import { headers } from 'next/headers';
import { getEnv } from '@/lib/env';
import { fingerprintHash } from './crypto';

export interface RequestMeta {
  ip: string | null;
  ipHash: string | null;
  uaHash: string | null;
  origin: string | null;
  referer: string | null;
  secFetchSite: string | null;
}

/** IP chỉ lấy từ header proxy khi TRUST_PROXY=true (Coolify/Traefik). Không tin header khi chạy trực tiếp. */
export async function getRequestMeta(): Promise<RequestMeta> {
  const h = await headers();
  let ip: string | null = null;
  if (getEnv().TRUST_PROXY) {
    ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || null;
  }
  const ua = h.get('user-agent');
  return {
    ip,
    ipHash: fingerprintHash('ip', ip),
    uaHash: fingerprintHash('ua', ua),
    origin: h.get('origin'),
    referer: h.get('referer'),
    secFetchSite: h.get('sec-fetch-site'),
  };
}

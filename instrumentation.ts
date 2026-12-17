/**
 * Chốt chặn khởi động (AUTH-05, §6.2, §7.2).
 * - Cấu hình môi trường không hợp lệ (mock auth, dev tools, thiếu Portal, secret placeholder, URL không HTTPS)
 *   → production/staging TỪ CHỐI KHỞI ĐỘNG (process.exit(1)).
 * - Production thiếu logo InterData / mascot DATO chính thức → từ chối khởi động (không release với placeholder).
 * - Development/test: chỉ cảnh báo.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { startupGuard } = await import('./instrumentation-node');
    startupGuard();
  }
}

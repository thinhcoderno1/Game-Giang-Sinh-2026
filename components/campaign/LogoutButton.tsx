'use client';
import { LogOut } from 'lucide-react';
import { api } from '@/lib/client/api';

export function LogoutButton() {
  return (
    <button
      type="button"
      className="btn btn-ghost !min-h-10 !px-2.5"
      aria-label="Đăng xuất"
      title="Đăng xuất"
      onClick={async () => {
        await api('/api/auth/logout', { method: 'POST' });
        // Điều hướng cứng để xóa toàn bộ state client sau khi hủy phiên
        window.location.replace(new URL('/', window.location.origin));
      }}
    >
      <LogOut size={18} />
    </button>
  );
}

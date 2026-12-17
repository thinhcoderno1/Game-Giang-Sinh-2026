import { redirect } from 'next/navigation';
import { Logo } from '@/components/brand/Logo';
import { getAdmin } from '@/lib/admin/auth';
import { getEnv } from '@/lib/env';
import { LoginForm } from './LoginForm';

export default async function AdminLogin() {
  if (await getAdmin()) redirect('/admin');
  const env = getEnv().APP_ENV;
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4">
      <div className="rack p-6">
        <Logo />
        <h1 className="mt-4 text-xl font-extrabold">Quản trị DATO Christmas Quest</h1>
        <p className="mb-5 mt-1 text-sm text-mist">Chỉ dành cho nhân sự InterData được cấp tài khoản. Không có đăng ký công khai.</p>
        <LoginForm />
        {env !== 'production' && <p className="mt-4 text-xs text-gold-300">Môi trường: {env}</p>}
      </div>
    </main>
  );
}

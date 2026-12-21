import type { Metadata, Viewport } from 'next';
import { Be_Vietnam_Pro, JetBrains_Mono } from 'next/font/google';
import { headers } from 'next/headers';
import './globals.css';
import './styles/public.css';
import './styles/game.css';
import './styles/auth.css';
import { BackgroundMusic } from '@/components/ui/BackgroundMusic';
import { ToastProvider } from '@/components/ui/Toast';
import { getEnv } from '@/lib/env';
import { CAMPAIGN } from '@/lib/campaign/definition';

// Phông chữ theo interdata.vn: Be Vietnam Pro (nội dung + tiêu đề 800) và JetBrains Mono (số liệu kỹ thuật)
const font = Be_Vietnam_Pro({ subsets: ['latin', 'vietnamese'], weight: ['400', '500', '600', '700', '800'], variable: '--font-be-vietnam', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin', 'vietnamese'], weight: ['500', '700'], variable: '--font-jetbrains', display: 'swap' });

const DESCRIPTION =
  'Sự kiện Giáng sinh 2026 của InterData: cùng DATO vượt 8 màn chơi logic, mở kho quà với cơ hội nhận VPS/Cloud FREE 3 tháng và voucher giảm đến 88% theo thể lệ.';

export async function generateMetadata(): Promise<Metadata> {
  const env = getEnv();
  const indexable = env.APP_ENV === 'production' && env.ALLOW_INDEXING;
  const title = `${CAMPAIGN.headline} | InterData`;
  return {
    metadataBase: new URL(env.APP_BASE_URL),
    title: { default: title, template: '%s | DATO Christmas Quest 2026' },
    description: DESCRIPTION,
    applicationName: 'DATO Christmas Quest 2026',
    alternates: { canonical: '/' },
    robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: {
      type: 'website',
      locale: 'vi_VN',
      siteName: 'InterData — DATO Christmas Quest 2026',
      title,
      description: DESCRIPTION,
      url: '/',
    },
    twitter: { card: 'summary_large_image', title, description: DESCRIPTION },
  };
}

export const viewport: Viewport = { themeColor: '#f7faff', width: 'device-width', initialScale: 1 };

const GOOGLE_TAG_SRC = 'https://www.googletagmanager.com/gtm.js?id=GTM-5D7R2CNS';
const GOOGLE_TAG_INIT = `
  window.dataLayer = window.dataLayer || [];
  function gtag() { dataLayer.push(arguments); }
  gtag('js', new Date());
`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get('x-nonce') ?? undefined;

  return (
    <html lang="vi" className={`${font.variable} ${mono.variable}`}>
      <head>
        <script async src={GOOGLE_TAG_SRC} nonce={nonce} />
        <script id="google-tag-init" nonce={nonce} dangerouslySetInnerHTML={{ __html: GOOGLE_TAG_INIT }} />
      </head>
      <body className="antialiased">
        <BackgroundMusic />
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-gold-400 focus:px-3 focus:py-2 focus:text-night-900">
          Bỏ qua tới nội dung chính
        </a>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}

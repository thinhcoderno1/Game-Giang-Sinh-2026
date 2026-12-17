import { Fragment } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight, CalendarDays, Cloud, Gift, LogIn, Server, TicketPercent } from 'lucide-react';
import { HeroDecor, HeroGiftRow } from '@/app/_components/HeroDecor';
import { PublicFooter, PublicHeader } from '@/components/campaign/PublicShell';
import { Countdown } from '@/components/ui/Countdown';
import { Snow } from '@/components/ui/Snow';
import { getSessionUser } from '@/lib/auth/session';
import { CAMPAIGN, TEASER_PRIZES } from '@/lib/campaign/definition';
import { campaignStatus, getCampaign } from '@/lib/campaign/service';
import { toLocalDate } from '@/lib/campaign/time';
import { getNow } from '@/lib/server/clock';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { alternates: { canonical: '/' } };

const AUTH_ERR: Record<string, string> = {
  invalid: 'Phiên đăng nhập không hợp lệ. Vui lòng thử lại.',
  callback: 'Không thể hoàn tất đăng nhập. Vui lòng thử lại.',
  start: 'Hệ thống đăng nhập tạm thời không khả dụng. Vui lòng thử lại sau.',
};

/** "Đến hết 25/12/2026" — chỉ hiển thị ngày kết thúc (endAt là mốc loại trừ → ngày cuối = endAt − 1ms, giờ Việt Nam). */
function untilLabel(endAt: Date): string {
  const [y, m, d] = toLocalDate(new Date(endAt.getTime() - 1)).split('-');
  return `Đến hết ${d}/${m}/${y}`;
}

/** Nội dung dải băng: chỉ lặp lại thông tin đã công khai trên landing */
const RIBBON = [CAMPAIGN.name, '8 màn · 24 thử thách logic', ...TEASER_PRIZES.map((p) => p.name)];

const PRIZE_ICON = { cloud: Cloud, server: Server, voucher: TicketPercent } as const;

/** Giữ nguyên từng cụm ("2GB RAM", "70%") trên một dòng; chỉ cho xuống dòng ở dấu phân cách */
function Keep({ text, sep }: { text: string; sep: string }) {
  const parts = text.split(sep);
  return (
    <>
      {parts.map((p, i) => (
        <Fragment key={i}>
          <span className="whitespace-nowrap">
            {p}
            {i < parts.length - 1 ? sep.trimEnd() : ''}
          </span>
          {i < parts.length - 1 ? ' ' : ''}
        </Fragment>
      ))}
    </>
  );
}

export default async function Landing({ searchParams }: { searchParams: Promise<{ auth_error?: string; invited?: string }> }) {
  const sp = await searchParams;
  const [user, campaign, now] = await Promise.all([getSessionUser(), getCampaign(), getNow()]);
  const status = campaignStatus(campaign, now);
  const [lineA, lineB] = CAMPAIGN.headline.split('–').map((s) => s.trim());
  const dates = untilLabel(campaign.endAt);

  return (
    <div className="pub-page pl">
      <Snow density={0.8} />
      <PublicHeader loggedIn={!!user} current="home" />

      <main id="main" className="pl-main">
        {(sp.auth_error || (sp.invited && !user)) && (
          <div className="pl-notices">
            {sp.auth_error && (
              <div role="alert" className="pl-notice pl-notice-error">{AUTH_ERR[sp.auth_error] ?? AUTH_ERR.callback}</div>
            )}
            {sp.invited && !user && (
              <div className="pl-notice pl-notice-gift">
                <Gift size={18} aria-hidden className="shrink-0" />
                <span>Bạn được bạn bè mời tham gia. Hãy đăng ký tài khoản, hoàn thành màn 1 và xác minh tài khoản (bằng Google) để lời mời được ghi nhận.</span>
              </div>
            )}
          </div>
        )}

        {/* HERO */}
        <section className="pl-hero" aria-labelledby="pl-title">
          <HeroDecor />
          <div className="pl-hero-copy">
            <HeroGiftRow />
            <p className="eyebrow">
              <Gift size={16} aria-hidden />
              {CAMPAIGN.name}
            </p>
            <h1 id="pl-title" className="pl-title display-title">
              <span className="pl-title-a">{lineA}</span>
              {lineB && <span className="pl-title-b text-gold-gradient">{lineB}</span>}
            </h1>

            <div className="pl-status">
              <p className="pl-status-dates">
                <CalendarDays size={18} aria-hidden />
                <span>
                  <b>{dates}</b> <span className="pl-muted">· giờ Việt Nam (GMT+7)</span>
                </span>
              </p>
              {status.phase === 'NOT_STARTED' ? (
                <Countdown serverNow={now.toISOString()} target={campaign.startAt.toISOString()} label="Mở cổng sau" endedText="Hành trình đã mở!" />
              ) : status.phase === 'ACTIVE' ? (
                <Countdown serverNow={now.toISOString()} target={campaign.endAt.toISOString()} label="Kết thúc sau" endedText="Chương trình đã kết thúc" />
              ) : (
                <p className="pl-status-ended">Chương trình đã kết thúc. Cảm ơn bạn đã đồng hành cùng InterData!</p>
              )}
              {status.reason && status.phase === 'ACTIVE' && <p className="pl-status-note">{status.reason}</p>}
            </div>

            <div className="pl-ctas">
              {user ? (
                <Link href="/game" className="btn btn-primary btn-hero btn-cta">
                  Vào hành trình
                  <span className="btn-cta-icon" aria-hidden>
                    <ArrowUpRight size={22} />
                  </span>
                </Link>
              ) : (
                <>
                  <Link href="/dang-ky" className="btn btn-primary btn-hero btn-cta">
                    Đăng ký để chơi
                    <span className="btn-cta-icon" aria-hidden>
                      <ArrowUpRight size={22} />
                    </span>
                  </Link>
                  <Link href="/dang-nhap" className="btn btn-secondary btn-hero">
                    <LogIn size={20} aria-hidden /> Đăng nhập
                  </Link>
                </>
              )}
            </div>
          </div>

        </section>

        {/* Dải băng đỏ kiểu Canh Me — chỉ nhắc lại thông tin đã có trên trang (trang trí, ẩn với trình đọc màn hình) */}
        <div className="pl-ribbon ribbon-red" aria-hidden>
          <div className="pl-ribbon-track">
            {[0, 1].map((k) => (
              <span key={k} className="pl-ribbon-group">
                {RIBBON.map((t) => (
                  <span key={t} className="pl-ribbon-item">
                    {t}
                  </span>
                ))}
              </span>
            ))}
          </div>
        </div>

        {/* GIẢI NỔI BẬT — chỉ 4 tên giải, không bảng quà / tồn kho / xác suất (V2 §6) */}
        <section className="pl-prizes panel-program" aria-labelledby="pl-prizes-title">
          <div className="pl-prizes-head">
            <h2 id="pl-prizes-title" className="eyebrow">
              <Gift size={16} aria-hidden /> Giải thưởng nổi bật
            </h2>
            <p className="pl-prizes-note">
              Số lượng giới hạn, áp dụng điều kiện — <Link href="/rules#giai-thuong">xem thể lệ</Link>
            </p>
          </div>
          <ul className="pl-prize-list">
            {TEASER_PRIZES.map((p) => {
              const Icon = PRIZE_ICON[p.icon];
              return (
                <li key={p.name} className="pl-prize">
                  <span className="pl-prize-icon" aria-hidden>
                    <Icon size={22} strokeWidth={2.2} />
                  </span>
                  <span className="pl-prize-name">
                    {p.title}
                    {p.spec && (
                      <span className="pl-prize-spec">
                        <Keep text={p.spec} sep=" - " />
                      </span>
                    )}
                    <span className="pl-prize-em">
                      <Keep text={p.highlight} sep=" / " />
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}

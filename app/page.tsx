import { Fragment } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight, CalendarDays, Cloud, Gift, Hourglass, Server, Snowflake, TicketPercent } from 'lucide-react';
import { HeroJourney } from '@/app/_components/HeroJourney';
import { HeroSnow, HeroSnowbank } from '@/app/_components/HeroSnow';
import { PublicFooter, PublicHeader } from '@/components/campaign/PublicShell';
import { Countdown } from '@/components/ui/Countdown';
import { getSessionUser } from '@/lib/auth/session';
import { CAMPAIGN, POINTS, REFERRAL, TEASER_PRIZES } from '@/lib/campaign/definition';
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

const PRIZE_ICON = { cloud: Cloud, server: Server, voucher: TicketPercent } as const;
const PRIZE_TONE = { 'Cloud Platinum': 'ice', 'VPS AMD': 'pine', 'VPS Platinum': 'berry', Voucher: 'gold' } as const;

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
    <div className="pub-page pl-landing">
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
                <span>Bạn được bạn bè mời tham gia. Hãy đăng ký, xác minh email và hoàn thành {REFERRAL.qualifyingLevels} màn đầu để lượt mời được tính.</span>
              </div>
            )}
          </div>
        )}

        {/* HERO */}
        <section className="pl-hero" aria-labelledby="pl-title">
          <HeroSnowbank />
          <HeroSnow />
          <div className="pl-hero-copy">
            <p className="pl-eyebrow">
              <Snowflake size={17} aria-hidden />
              {CAMPAIGN.name}
            </p>
            <h1 id="pl-title" className="pl-title display-title">
              <span className="pl-title-a">{lineA}</span>
              {lineB && <span className="pl-title-b">{lineB}</span>}
            </h1>
            <p className="pl-intro">Thử sức với {POINTS.totalChallenges} màn chơi logic cùng DATO và săn quà Giáng sinh từ InterData.</p>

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
              {status.accepting && (
                <p className="pl-offer-notice">
                  <Hourglass size={16} aria-hidden />
                  <span>SỐ LƯỢNG ƯU ĐÃI CÓ HẠN - CÓ THỂ KẾT THÚC SỚM HƠN DỰ KIẾN</span>
                </p>
              )}
            </div>

            <div className="pl-ctas">
              <Link href={user ? '/game' : '/dang-ky'} className="btn btn-primary">
                {user ? 'Vào hành trình' : 'Đăng ký để chơi'} <ArrowUpRight size={20} aria-hidden />
              </Link>
              {!user && <Link href="/dang-nhap" className="btn btn-secondary">Đăng nhập</Link>}
            </div>
          </div>
          <HeroJourney />
        </section>

        <div className="pl-snowfield">
          {/* GIẢI NỔI BẬT — chỉ 4 tên giải, không bảng quà / tồn kho / xác suất (V2 §6) */}
          <section className="pl-prizes" aria-labelledby="pl-prizes-title">
            <div className="pl-prizes-head">
              <h2 id="pl-prizes-title" className="section-title pl-prizes-title">
                <Gift size={23} aria-hidden /> Giải thưởng nổi bật
              </h2>
              <p className="pl-prizes-note">
                <Link href="/rules#giai-thuong">Xem thể lệ và điều kiện nhận quà</Link>
              </p>
            </div>
            <ul className="pl-prize-list">
              {TEASER_PRIZES.map((p) => {
                const Icon = PRIZE_ICON[p.icon];
                return (
                  <li key={p.name} className="pl-prize" data-tone={PRIZE_TONE[p.title]}>
                    <Snowflake className="pl-prize-ornament" size={104} strokeWidth={1.1} aria-hidden />
                    <span className="pl-prize-icon" aria-hidden>
                      <Icon size={22} strokeWidth={2.2} />
                    </span>
                    <span className="pl-prize-name">{p.title}</span>
                    {p.spec && (
                      <span className="pl-prize-spec">
                        <Keep text={p.spec} sep=" - " />
                      </span>
                    )}
                    <strong className="pl-prize-em"><Keep text={p.highlight} sep=" / " /></strong>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}

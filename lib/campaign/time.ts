/**
 * Thời gian nghiệp vụ. Lưu UTC trong DB; hiển thị theo Asia/Ho_Chi_Minh.
 * V2: không còn mở màn theo ngày và không còn điểm danh — chỉ còn cửa sổ thời gian chương trình.
 * Các hàm ở đây là thuần (nhận `now` làm tham số) để test được ranh giới bắt đầu/kết thúc.
 */
import { CAMPAIGN } from './definition';

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function formatter(tz: string): Intl.DateTimeFormat {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' });
    fmtCache.set(tz, f);
  }
  return f;
}

/** YYYY-MM-DD theo múi giờ nghiệp vụ */
export function toLocalDate(at: Date, tz: string = CAMPAIGN.timezone): string {
  return formatter(tz).format(at);
}

export interface CampaignWindow {
  startAt: Date;
  endAt: Date;
  redeemUntil: Date;
}

export const DEFAULT_WINDOW: CampaignWindow = {
  startAt: new Date(CAMPAIGN.startAt),
  endAt: new Date(CAMPAIGN.endAt),
  redeemUntil: new Date(CAMPAIGN.redeemUntil),
};

export type WindowPhase = 'NOT_STARTED' | 'ACTIVE' | 'ENDED';

export function windowPhase(now: Date, w: CampaignWindow = DEFAULT_WINDOW): WindowPhase {
  if (now.getTime() < w.startAt.getTime()) return 'NOT_STARTED';
  if (now.getTime() >= w.endAt.getTime()) return 'ENDED';
  return 'ACTIVE';
}

/** Định dạng ngày kiểu Việt Nam dd/MM/yyyy cho một chuỗi YYYY-MM-DD */
export function formatLocalDateVi(localDate: string): string {
  return `${localDate.slice(8, 10)}/${localDate.slice(5, 7)}/${localDate.slice(0, 4)}`;
}

export function formatDateTimeVi(at: Date, tz: string = CAMPAIGN.timezone): string {
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(at);
}

export function formatExpiryVi(expiresAt: Date, tz: string = CAMPAIGN.timezone): string {
  const lastValidDay = toLocalDate(new Date(expiresAt.getTime() - 1), tz);
  if (lastValidDay !== toLocalDate(expiresAt, tz)) {
    return `đến hết ngày ${formatLocalDateVi(lastValidDay)}`;
  }
  return `trước ${formatDateTimeVi(expiresAt, tz)}`;
}

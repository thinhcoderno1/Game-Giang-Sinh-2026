/** Mã lỗi nghiệp vụ theo §9 đặc tả */
export type ErrorCode =
  | 'AUTH_REQUIRED'
  | 'ACCOUNT_NOT_VERIFIED'
  | 'ACCOUNT_BLOCKED'
  | 'CAMPAIGN_NOT_STARTED'
  | 'CAMPAIGN_ENDED'
  | 'CAMPAIGN_PAUSED'
  | 'CAMPAIGN_NOT_ACTIVE'
  | 'NO_RUN_AVAILABLE'
  | 'RUN_ALREADY_ACTIVE'
  | 'LEVEL_LOCKED_BY_ORDER'
  | 'CHALLENGE_NOT_STARTED'
  | 'CHALLENGE_LOCKED'
  | 'EMAIL_NOT_VERIFIED'
  | 'PHONE_NOT_VERIFIED'
  | 'CAPTCHA_REQUIRED'
  | 'INVALID_PUZZLE_SOLUTION'
  | 'INVALID_SUBMISSION'
  | 'FINAL_NOT_ELIGIBLE'
  | 'REVIEW_REQUIRED'
  | 'REWARD_EXPIRED'
  | 'REWARD_NOT_REDEEMABLE'
  | 'ORDER_NOT_ELIGIBLE'
  | 'RATE_LIMITED'
  | 'INTEGRATION_UNAVAILABLE'
  | 'NOT_FOUND'
  | 'FORBIDDEN'
  | 'CSRF_FAILED'
  | 'VALIDATION_FAILED'
  | 'CONFIG_LOCKED'
  | 'CONFLICT'
  | 'EMAIL_TAKEN'
  | 'INVALID_CREDENTIALS'
  | 'INVALID_TOKEN'
  | 'INTERNAL';

const STATUS: Partial<Record<ErrorCode, number>> = {
  AUTH_REQUIRED: 401,
  ACCOUNT_NOT_VERIFIED: 403,
  EMAIL_NOT_VERIFIED: 403,
  PHONE_NOT_VERIFIED: 403,
  CAPTCHA_REQUIRED: 428,
  ACCOUNT_BLOCKED: 403,
  FORBIDDEN: 403,
  CSRF_FAILED: 403,
  NOT_FOUND: 404,
  RATE_LIMITED: 429,
  VALIDATION_FAILED: 400,
  INVALID_SUBMISSION: 400,
  INTEGRATION_UNAVAILABLE: 503,
  INVALID_CREDENTIALS: 401,
  INVALID_TOKEN: 400,
  INTERNAL: 500,
};

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly retryable: boolean;
  readonly status: number;
  readonly retryAfterSec?: number;
  constructor(code: ErrorCode, message: string, opts: { retryable?: boolean; status?: number; retryAfterSec?: number } = {}) {
    super(message);
    this.code = code;
    this.retryable = opts.retryable ?? false;
    this.status = opts.status ?? STATUS[code] ?? 409;
    this.retryAfterSec = opts.retryAfterSec;
  }
}

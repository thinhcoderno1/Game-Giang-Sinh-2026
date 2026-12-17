import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '@/lib/admin/password';
import { base32Decode, base32Encode, generateTotpSecret, hotp, otpauthUri, totp, verifyTotp } from '@/lib/admin/totp';
import { csvCell, toCsv } from '@/lib/admin/csv';
import { assertRole, maskId } from '@/lib/admin/rbac';
import { AppError } from '@/lib/server/errors';

describe('admin password (scrypt)', () => {
  it('hash + verify đúng/sai, salt ngẫu nhiên', () => {
    const h1 = hashPassword('correct horse battery');
    const h2 = hashPassword('correct horse battery');
    expect(h1).not.toBe(h2);
    expect(h1.startsWith('scrypt$')).toBe(true);
    expect(verifyPassword('correct horse battery', h1)).toBe(true);
    expect(verifyPassword('correct horse batterY', h1)).toBe(false);
    expect(verifyPassword('x', 'garbage')).toBe(false);
  });
  it('từ chối mật khẩu ngắn hơn 12 ký tự', () => {
    expect(() => hashPassword('short')).toThrow();
  });
});

describe('TOTP RFC 6238', () => {
  // RFC 6238 Appendix B: secret ASCII "12345678901234567890", SHA1, 8 chữ số → ta dùng 6 chữ số cuối
  const secret = base32Encode(Buffer.from('12345678901234567890'));
  it('base32 round-trip', () => {
    expect(base32Decode(secret).toString()).toBe('12345678901234567890');
  });
  it('khớp vector chuẩn RFC (6 chữ số cuối)', () => {
    expect(totp(secret, 59_000)).toBe('287082');
    expect(totp(secret, 1_111_111_109_000)).toBe('081804');
    expect(totp(secret, 1_234_567_890_000)).toBe('005924');
    expect(totp(secret, 2_000_000_000_000)).toBe('279037');
  });
  it('RFC 4226 HOTP vector', () => {
    expect(hotp(secret, 0)).toBe('755224');
    expect(hotp(secret, 1)).toBe('287082');
  });
  it('chấp nhận ±1 bước, từ chối ngoài cửa sổ và mã sai định dạng', () => {
    const s = generateTotpSecret();
    const t = 1_800_000_000_000;
    expect(verifyTotp(s, totp(s, t), t)).toBe(true);
    expect(verifyTotp(s, totp(s, t - 30_000), t)).toBe(true);
    expect(verifyTotp(s, totp(s, t + 30_000), t)).toBe(true);
    expect(verifyTotp(s, totp(s, t - 90_000), t)).toBe(false);
    expect(verifyTotp(s, 'abcdef', t)).toBe(false);
    expect(verifyTotp(s, '', t)).toBe(false);
  });
  it('otpauth URI có secret và issuer', () => {
    const uri = otpauthUri('JBSWY3DPEHPK3PXP', 'ops01');
    expect(uri.startsWith('otpauth://totp/')).toBe(true);
    expect(uri).toContain('secret=JBSWY3DPEHPK3PXP');
  });
});

describe('CSV injection', () => {
  it('vô hiệu hóa ô bắt đầu bằng = + - @ tab CR', () => {
    expect(csvCell('=HYPERLINK("http://x","y")')).toBe(`"'=HYPERLINK(""http://x"",""y"")"`);
    expect(csvCell('+1+1')).toBe("'+1+1");
    expect(csvCell('-2+3')).toBe("'-2+3");
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(csvCell('\tcmd')).toBe("'\tcmd");
    expect(csvCell('bình thường')).toBe('bình thường');
    expect(csvCell(-5)).toBe('-5');
    expect(csvCell(null)).toBe('');
  });
  it('escape dấu phẩy/ngoặc kép/xuống dòng và có BOM + CRLF', () => {
    const out = toCsv(['a', 'b'], [['x,y', 'line\nbreak']]);
    expect(out.charCodeAt(0)).toBe(0xfeff);
    expect(out).toContain('"x,y","line\nbreak"\r\n');
  });
});

describe('RBAC guard', () => {
  it('ADMIN-01: không có phiên admin → AUTH_REQUIRED; sai vai trò → FORBIDDEN', () => {
    expect(() => assertRole(null, ['OWNER'])).toThrow(AppError);
    try {
      assertRole(null, ['OWNER']);
    } catch (e) {
      expect((e as AppError).code).toBe('AUTH_REQUIRED');
    }
    try {
      assertRole({ id: 'x', username: 'a', role: 'ANALYST' }, ['OWNER', 'OPERATOR']);
    } catch (e) {
      expect((e as AppError).code).toBe('FORBIDDEN');
    }
  });
  it('Analyst thấy ID đã che', () => {
    expect(maskId('portal-123456', { id: 'a', username: 'a', role: 'ANALYST' })).toBe('po…456');
    expect(maskId('portal-123456', { id: 'a', username: 'a', role: 'OPERATOR' })).toBe('portal-123456');
  });
});

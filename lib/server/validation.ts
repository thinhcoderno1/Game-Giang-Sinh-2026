import { z } from 'zod';

export const uuid = z.uuid();
export const levelParam = z.coerce.number().int().min(1).max(8);
export const stageParam = z.coerce.number().int().min(1).max(3);
export const runLevelParams = z.object({ runId: uuid, level: levelParam });
export const runStageParams = z.object({ runId: uuid, level: levelParam, stage: stageParam });
/** Trạng thái bảng của mọi engine: mảng số nguyên nhỏ (miền chi tiết do engine.stateDomain kiểm tra ở service) */
export const stateSchema = z.array(z.number().int().min(0).max(15)).min(1).max(256);
const movesSchema = z.number().int().min(0).max(100_000).optional();

export const progressBody = z.object({ state: stateSchema.optional(), reset: z.boolean().optional(), moves: movesSchema }).strict()
  .refine((b) => b.reset === true || b.state !== undefined, { message: 'state bắt buộc khi không reset' });
export const submitBody = z.object({ state: stateSchema, moves: movesSchema }).strict();
export const captchaBody = z.object({ token: z.string().min(1).max(4096) }).strict();
export const redeemBody = z
  .object({
    orderRef: z.string().trim().max(40).regex(/^[A-Za-z0-9._-]*$/, 'Mã đơn chỉ gồm chữ, số, dấu chấm, gạch').optional(),
    note: z.string().trim().max(300).optional(),
    /** Email tài khoản Portal (chỉ với quà cấp vào Portal). Chuẩn hóa chữ thường. */
    portalEmail: z
      .string()
      .trim()
      .toLowerCase()
      .max(254)
      .pipe(z.email('Email Portal không đúng định dạng.'))
      .optional(),
  })
  .strict();

export async function readJson(req: Request, maxBytes = 16_384): Promise<unknown> {
  const ct = req.headers.get('content-type') ?? '';
  if (!ct.includes('application/json')) throw new z.ZodError([{ code: 'custom', message: 'content-type', path: [], input: ct }]);
  const text = await req.text();
  if (text.length > maxBytes) throw new z.ZodError([{ code: 'custom', message: 'too large', path: [], input: text.length }]);
  return text ? JSON.parse(text) : {};
}

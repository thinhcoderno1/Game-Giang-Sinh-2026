import { config } from 'dotenv';
config({ path: '.env', quiet: true });
// Integration test dùng database riêng, không đụng dữ liệu dev
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgresql://dato:dato_dev_only@localhost:54329/dato_test';
process.env.APP_ENV = 'test';
process.env.DEV_TOOLS_ENABLED = 'true';
process.env.EMAIL_TRANSPORT = 'dev';
process.env.ALLOW_MOCK_AUTH = 'true';
// Mặc định tắt CAPTCHA cho test (kết quả không phụ thuộc .env local); test riêng về CAPTCHA tự bật 'mock'
process.env.CAPTCHA_PROVIDER = 'none';

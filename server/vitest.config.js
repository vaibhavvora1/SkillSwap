import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/tests/**/*.test.js'],
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      MONGODB_URI: 'mongodb://127.0.0.1:27017/skillswap_test',
      ACCESS_TOKEN_SECRET: 'test_access_secret_which_is_at_least_32_characters_long',
      CSRF_SECRET: 'test_csrf_secret_which_is_at_least_32_characters_long',
      COOKIE_SECURE: 'false',
      CLIENT_URL: 'http://localhost:5173',
      EMAIL_MODE: 'console',
      DEV_AUTO_VERIFY: 'false',
      RAZORPAY_KEY_ID: 'rzp_test_skillswap_fixture',
      RAZORPAY_KEY_SECRET: 'test_razorpay_key_secret_at_least_32_bytes',
      RAZORPAY_WEBHOOK_SECRET: 'test_razorpay_webhook_secret_at_least_32_bytes',
      OWNER_NAME: 'SkillSwap Owner',
      OWNER_EMAIL: 'owner_test@skillswap.local',
      OWNER_PASSWORD: 'OwnerTest!Password#2026',
      OWNER_ROLE: 'owner',
    },
    testTimeout: 30000,
    hookTimeout: 30000,
  },
});

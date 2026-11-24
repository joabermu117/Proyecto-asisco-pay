// src/config/env.config.ts
import 'dotenv/config';

const rawFoundationEmails =
  process.env.FOUNDATION_ALERT_EMAILS || 'admin@asiscoup.com,orientacion@asiscoup.com';

export const ENV = {
  PORT: Number(process.env.PORT) || 3001,
  NODE_ENV: process.env.NODE_ENV || 'development',
  NOTIFICATION_API_KEY:
    process.env.NOTIFICATION_API_KEY || 'asisco_secret_notification_key_2026',
  RESEND_API_KEY: process.env.RESEND_API_KEY || '',
  EMAIL_FROM:
    process.env.EMAIL_FROM || 'Fundación ASISCO UP <notificaciones@asiscoup.org>',
  FOUNDATION_ALERT_EMAILS: rawFoundationEmails
    .split(',')
    .map((e) => e.trim())
    .filter(Boolean),
  MS_DONATIONS_URL: process.env.MS_DONATIONS_URL || 'http://localhost:3000',
  isDevelopment: (process.env.NODE_ENV || 'development') === 'development',
  isTest: process.env.NODE_ENV === 'test',
};

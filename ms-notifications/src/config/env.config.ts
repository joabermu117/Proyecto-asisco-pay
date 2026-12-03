// src/config/env.config.ts
import 'dotenv/config';

const rawFoundationEmails =
  process.env.FOUNDATION_ALERT_EMAILS || 'admin@asiscoup.com,orientacion@asiscoup.com';

const smtpPort = Number(process.env.SMTP_PORT) || 587;
const smtpUser = (process.env.SMTP_USER || '').trim();
const smtpPass = (process.env.SMTP_PASS || '').trim();

export const ENV = {
  PORT: Number(process.env.PORT) || 3001,
  NODE_ENV: process.env.NODE_ENV || 'development',
  NOTIFICATION_API_KEY:
    process.env.NOTIFICATION_API_KEY || 'asisco_secret_notification_key_2026',
  SMTP_HOST: (process.env.SMTP_HOST || 'smtp.gmail.com').trim(),
  SMTP_PORT: smtpPort,
  SMTP_SECURE: process.env.SMTP_SECURE
    ? process.env.SMTP_SECURE === 'true'
    : smtpPort === 465,
  SMTP_USER: smtpUser,
  SMTP_PASS: smtpPass,
  EMAIL_FROM:
    process.env.EMAIL_FROM ||
    (smtpUser
      ? `Fundación ASISCO UP <${smtpUser}>`
      : 'Fundación ASISCO UP <notificaciones@asiscoup.org>'),
  FOUNDATION_ALERT_EMAILS: rawFoundationEmails
    .split(',')
    .map((e) => e.trim())
    .filter(Boolean),
  MS_DONATIONS_URL: process.env.MS_DONATIONS_URL || 'http://localhost:3000',
  isDevelopment: (process.env.NODE_ENV || 'development') === 'development',
  isTest: process.env.NODE_ENV === 'test',
};

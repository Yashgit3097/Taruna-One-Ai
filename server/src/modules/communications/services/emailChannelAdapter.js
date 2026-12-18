import nodemailer from 'nodemailer';
import { env } from '../../../config/env.js';
import { getDecryptedChannelSecrets } from './channelService.js';

export function sanitizeEmailText(raw) {
  return String(raw || '')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const emailChannelAdapter = {
  async sendEmail({
    channel = null,
    to,
    cc = [],
    bcc = [],
    subject,
    body,
    inReplyTo = null,
    references = null,
    transportOverride = null,
  }) {
    const secrets = channel ? getDecryptedChannelSecrets(channel) : {};
    const cfg = channel?.connectionConfig || {};

    if (!transportOverride && env.isTest) {
      return {
        deliveryStatus: 'FAILED',
        providerMessageId: null,
        error: 'Live SMTP transport is not configured in test environment without transportOverride.',
      };
    }

    const host = cfg.smtpHost || env.SMTP_HOST;
    const user = cfg.smtpUser || env.SMTP_USER;
    const pass = secrets.smtpPass || env.SMTP_PASS;
    const from = cfg.fromEmail || env.SMTP_FROM || user;

    if (!transportOverride && (!host || !user || !pass || !from)) {
      return {
        deliveryStatus: 'FAILED',
        providerMessageId: null,
        error: 'Email SMTP provider credentials are not configured for this workspace.',
      };
    }

    try {
      const transport =
        transportOverride ||
        nodemailer.createTransport({
          host,
          port: Number(cfg.smtpPort || env.SMTP_PORT || 587),
          secure: Boolean(cfg.smtpSecure),
          auth: { user, pass },
        });

      const info = await transport.sendMail({
        from,
        to,
        cc: cc.length > 0 ? cc : undefined,
        bcc: bcc.length > 0 ? bcc : undefined,
        subject: subject || '(No subject)',
        text: body,
        inReplyTo: inReplyTo || undefined,
        references: references || undefined,
      });

      return {
        deliveryStatus: 'SUBMITTED',
        providerMessageId: info?.messageId || null,
        error: null,
      };
    } catch (err) {
      return {
        deliveryStatus: 'FAILED',
        providerMessageId: null,
        error: err.message,
      };
    }
  },
};

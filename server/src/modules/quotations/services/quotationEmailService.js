import nodemailer from 'nodemailer';
import { env } from '../../../config/env.js';
import { AppError, BadRequestError } from '../../../common/errors/AppError.js';
import { logger } from '../../../common/logger/logger.js';
import { formatCurrency } from '../../../common/utils/currency.js';

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDateLabel(val) {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

let cachedSmtpTransport = null;

function getSmtpTransport() {
  if (cachedSmtpTransport) return cachedSmtpTransport;
  cachedSmtpTransport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: env.SMTP_USER
      ? {
          user: env.SMTP_USER,
          pass: env.SMTP_PASS,
        }
      : undefined,
  });
  return cachedSmtpTransport;
}

export const quotationEmailService = {
  buildEmailContent({ quotation, workspace, template, publicUrl, subject, message }) {
    const companyName = template?.companyName || workspace?.name || 'TARUNA ONE AI';
    const finalSubject =
      subject?.trim() || `Quotation ${quotation.quotationNumber}: ${quotation.title}`;
    const totalFormatted = formatCurrency(quotation.grandTotal, quotation.currency);
    const validLabel = formatDateLabel(quotation.validUntil);
    const customMsg = message?.trim()
      ? message.trim()
      : `Please find your quotation ${quotation.quotationNumber} from ${companyName}.`;

    const text = [
      `Hello ${quotation.customerNameSnapshot || 'Customer'},`,
      '',
      customMsg,
      '',
      `Quotation Number: ${quotation.quotationNumber}`,
      `Total Amount: ${totalFormatted}`,
      `Valid Until: ${validLabel}`,
      '',
      `View & respond to your quotation online: ${publicUrl}`,
      '',
      `Regards,`,
      companyName,
    ].join('\n');

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a; line-height: 1.5;">
        <h2 style="margin-bottom: 8px; color: #0f172a;">${escapeHtml(companyName)}</h2>
        <p style="color: #334155;">Hello ${escapeHtml(quotation.customerNameSnapshot || 'Customer')},</p>
        <p style="color: #334155; white-space: pre-line;">${escapeHtml(customMsg)}</p>
        <div style="border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 20px 0; background: #f8fafc;">
          <p style="margin: 4px 0;"><strong>Quotation:</strong> ${escapeHtml(quotation.quotationNumber)}</p>
          <p style="margin: 4px 0;"><strong>Total Amount:</strong> ${escapeHtml(totalFormatted)}</p>
          <p style="margin: 4px 0;"><strong>Valid Until:</strong> ${escapeHtml(validLabel)}</p>
        </div>
        <p style="margin: 24px 0;">
          <a href="${escapeHtml(publicUrl)}" style="display: inline-block; background: #0f172a; color: #ffffff; text-decoration: none; padding: 12px 20px; border-radius: 6px; font-weight: 600;">
            Review Quotation Online
          </a>
        </p>
        <p style="font-size: 12px; color: #64748b;">
          If the button does not work, copy this link: ${escapeHtml(publicUrl)}
        </p>
      </div>
    `;

    return { subject: finalSubject, text, html };
  },

  /**
   * Sends a quotation email through the configured provider.
   * Never reports success unless the active provider confirms submission.
   */
  async sendQuotationEmail({
    to,
    quotation,
    workspace,
    template,
    publicUrl,
    subject,
    message,
    pdfBuffer = null,
    transportOverride = null,
  }) {
    if (!to) {
      throw new BadRequestError('Customer email address is required to send a quotation');
    }

    const provider = transportOverride
      ? 'custom'
      : env.isTest
        ? env.EMAIL_PROVIDER === 'disabled'
          ? 'disabled'
          : 'dev'
        : env.SMTP_HOST
          ? 'smtp'
          : env.EMAIL_PROVIDER;
    if (provider === 'disabled') {
      throw new AppError(
        'Email delivery is disabled by server configuration',
        503,
        'EMAIL_DISABLED'
      );
    }

    const { subject: finalSubject, text, html } = this.buildEmailContent({
      quotation,
      workspace,
      template,
      publicUrl,
      subject,
      message,
    });

    const attachments =
      Buffer.isBuffer(pdfBuffer) && pdfBuffer.length > 0 && pdfBuffer.length <= 10 * 1024 * 1024
        ? [
            {
              filename: `${quotation.quotationNumber}.pdf`,
              content: pdfBuffer,
              contentType: 'application/pdf',
            },
          ]
        : [];

    const mailOptions = {
      from: env.SMTP_FROM || template?.companyEmail || 'no-reply@tarunaone.local',
      to,
      subject: finalSubject,
      text,
      html,
      attachments,
    };

    if (transportOverride) {
      const info = await transportOverride.sendMail(mailOptions);
      return {
        provider: 'smtp',
        messageId: info?.messageId || null,
        deliveryStatus: 'SUBMITTED',
      };
    }

    if (provider === 'smtp') {
      if (!env.SMTP_HOST) {
        throw new AppError(
          'SMTP email provider is not configured (SMTP_HOST missing)',
          503,
          'EMAIL_NOT_CONFIGURED'
        );
      }
      if (env.SMTP_USER && !env.SMTP_PASS) {
        throw new AppError(
          'SMTP_PASS is empty in server/.env. Add your Gmail App Password and restart the server.',
          503,
          'EMAIL_NOT_CONFIGURED'
        );
      }
      const transport = getSmtpTransport();
      const info = await transport.sendMail(mailOptions);
      return {
        provider: 'smtp',
        messageId: info?.messageId || null,
        deliveryStatus: 'SUBMITTED',
      };
    }

    // Development/test adapter: only allowed in non-production environments
    if (env.isProd) {
      throw new AppError(
        'Production email provider is not configured. Configure EMAIL_PROVIDER=smtp and SMTP_HOST.',
        503,
        'EMAIL_NOT_CONFIGURED'
      );
    }

    if (env.isDev) {
      logger.devOnly('Quotation email (dev mail adapter)', {
        to,
        quotationNumber: quotation.quotationNumber,
        subject: finalSubject,
        publicUrl,
        hasPdfAttachment: attachments.length > 0,
      });
    }

    return {
      provider: 'dev',
      messageId: `dev-${Date.now()}`,
      deliveryStatus: 'SUBMITTED',
    };
  },
};

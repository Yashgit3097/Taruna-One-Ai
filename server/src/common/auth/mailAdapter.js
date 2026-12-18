import nodemailer from 'nodemailer';
import { env } from '../../config/env.js';
import { logger } from '../logger/logger.js';

let smtpTransport = null;

function getSmtpTransport() {
  if (env.isTest || env.EMAIL_PROVIDER !== 'smtp' || !env.SMTP_HOST || !env.SMTP_USER) {
    return null;
  }
  if (!smtpTransport) {
    smtpTransport = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    });
  }
  return smtpTransport;
}

export const devMailAdapter = {
  async sendPasswordResetEmail({ to, name, resetUrl }) {
    const transport = getSmtpTransport();
    if (transport) {
      await transport.sendMail({
        from: env.SMTP_FROM || 'no-reply@tarunaone.local',
        to,
        subject: 'Reset your TARUNA ONE AI password',
        text: `Hello ${name},\n\nReset your password using this link:\n${resetUrl}\n`,
      });
      return;
    }

    if (env.isDev) {
      logger.devOnly('Password reset email (dev mail adapter)', {
        to,
        name,
        resetUrl,
      });
    } else if (!env.isTest) {
      logger.info('Password reset email queued', { to });
    }
  },

  async sendWorkspaceInvitationEmail({ to, workspaceName, role, inviterName, acceptUrl }) {
    const transport = getSmtpTransport();
    if (transport) {
      await transport.sendMail({
        from: env.SMTP_FROM || 'no-reply@tarunaone.local',
        to,
        subject: `You are invited to ${workspaceName} on TARUNA ONE AI`,
        text: `Hello,\n\n${inviterName} invited you to join ${workspaceName} as ${role}.\nAccept your invitation here:\n${acceptUrl}\n`,
      });
      return;
    }

    if (env.isDev) {
      logger.devOnly('Workspace invitation email (dev mail adapter)', {
        to,
        workspaceName,
        role,
        inviterName,
        acceptUrl,
      });
    } else if (!env.isTest) {
      logger.info('Workspace invitation email queued', { to, workspaceName, role });
    }
  },
};

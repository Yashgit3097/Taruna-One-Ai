import { env } from '../../config/env.js';
import { logger } from '../logger/logger.js';

export const devMailAdapter = {
  async sendPasswordResetEmail({ to, name, resetUrl }) {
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

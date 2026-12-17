import { env } from '../../../config/env.js';
import { db } from '../../../database/db.js';
import { generateRandomToken, hashToken } from '../../../common/auth/crypto.js';
import { PERMISSIONS } from '../../../common/auth/permissions.js';
import { BadRequestError, NotFoundError } from '../../../common/errors/AppError.js';
import { assertWorkspaceAccess } from '../../workspaces/middleware/requireWorkspaceContext.js';
import { quotationActivityRepository } from '../repositories/quotationActivityRepository.js';
import { quotationLifecycleRepository } from '../repositories/quotationLifecycleRepository.js';
import { quotationRepository } from '../repositories/quotationRepository.js';

export const quotationPublicLinkService = {
  buildPublicUrl(rawToken) {
    return `${env.APP_BASE_URL}/public/quotations/${rawToken}`;
  },

  async createLinkInTx(
    { workspaceId, quotation, actorUserId, expiresInDays = 15, revokePrevious = true },
    tx
  ) {
    if (['CANCELLED', 'CONVERTED', 'EXPIRED'].includes(quotation.status)) {
      throw new BadRequestError(
        `Cannot create a customer link for a ${quotation.status} quotation`
      );
    }

    if (revokePrevious) {
      await quotationLifecycleRepository.revokeAllActiveLinksForQuotation(
        { workspaceId, quotationId: quotation.id },
        tx
      );
    }

    const rawToken = generateRandomToken(32);
    const tokenHash = hashToken(rawToken);
    const safeDays = Math.min(Math.max(Number(expiresInDays || 15), 1), 90);
    const expiresAt = new Date(Date.now() + safeDays * 24 * 60 * 60 * 1000);

    const link = await quotationLifecycleRepository.createPublicLink(
      {
        workspaceId,
        quotationId: quotation.id,
        quotationVersion: quotation.currentVersion,
        tokenHash,
        expiresAt,
        createdBy: actorUserId,
      },
      tx
    );

    await quotationActivityRepository.create(
      {
        workspaceId,
        quotationId: quotation.id,
        performedBy: actorUserId,
        activityType: 'UPDATED',
        description: `Generated customer portal link for v${quotation.currentVersion}`,
        metadata: { linkId: link.id, quotationVersion: quotation.currentVersion, expiresAt },
      },
      tx
    );

    return {
      link: {
        id: link.id,
        quotationId: link.quotationId,
        quotationVersion: link.quotationVersion,
        expiresAt: link.expiresAt,
        revokedAt: link.revokedAt,
        viewCount: link.viewCount,
        createdAt: link.createdAt,
      },
      publicUrl: this.buildPublicUrl(rawToken),
      rawToken,
    };
  },

  async generateLink({
    quotationId,
    actorUser,
    headerWorkspaceId,
    expiresInDays = 15,
    revokePrevious = true,
  }) {
    const quotation = await quotationRepository.findByIdRaw(quotationId);
    if (!quotation) {
      throw new NotFoundError('Quotation not found');
    }

    await assertWorkspaceAccess({
      workspaceId: quotation.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.QUOTATIONS_SEND,
      headerWorkspaceId,
    });

    return db.transaction((tx) =>
      this.createLinkInTx(
        {
          workspaceId: quotation.workspaceId,
          quotation,
          actorUserId: actorUser.id,
          expiresInDays,
          revokePrevious,
        },
        tx
      )
    );
  },

  async listLinks({ quotationId, actorUser, headerWorkspaceId }) {
    const quotation = await quotationRepository.findByIdRaw(quotationId);
    if (!quotation) {
      throw new NotFoundError('Quotation not found');
    }

    await assertWorkspaceAccess({
      workspaceId: quotation.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.QUOTATIONS_READ,
      headerWorkspaceId,
    });

    return quotationLifecycleRepository.listPublicLinks({
      workspaceId: quotation.workspaceId,
      quotationId,
    });
  },

  async revokeLink({ quotationId, linkId, actorUser, headerWorkspaceId }) {
    const quotation = await quotationRepository.findByIdRaw(quotationId);
    if (!quotation) {
      throw new NotFoundError('Quotation not found');
    }

    await assertWorkspaceAccess({
      workspaceId: quotation.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.QUOTATIONS_SEND,
      headerWorkspaceId,
    });

    const existing = await quotationLifecycleRepository.findPublicLinkById({
      linkId,
      quotationId,
      workspaceId: quotation.workspaceId,
    });
    if (!existing) {
      throw new NotFoundError('Public link not found');
    }

    if (existing.revokedAt) {
      return existing;
    }

    return db.transaction(async (tx) => {
      const revoked = await quotationLifecycleRepository.revokePublicLink(
        { linkId, workspaceId: quotation.workspaceId },
        tx
      );
      await quotationActivityRepository.create(
        {
          workspaceId: quotation.workspaceId,
          quotationId: quotation.id,
          performedBy: actorUser.id,
          activityType: 'UPDATED',
          description: `Revoked customer portal link (v${existing.quotationVersion})`,
          metadata: { linkId },
        },
        tx
      );
      return revoked;
    });
  },
};

import { and, desc, eq } from 'drizzle-orm';
import nodemailer from 'nodemailer';
import { env } from '../../../config/env.js';
import { db } from '../../../database/db.js';
import { communicationChannels } from '../../../database/schema/index.js';
import { decryptSecret, encryptSecret } from '../../../common/auth/crypto.js';
import { NotFoundError } from '../../../common/errors/AppError.js';

function toChannelDto(row) {
  let hasSecrets = false;
  if (row.encryptedSecrets) hasSecrets = true;
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    channelType: row.channelType,
    provider: row.provider,
    displayName: row.displayName,
    connectionConfig: row.connectionConfig || {},
    hasConfiguredSecrets: hasSecrets,
    connectionStatus: row.connectionStatus,
    lastError: row.lastError,
    lastSyncedAt: row.lastSyncedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function getDecryptedChannelSecrets(channel) {
  if (!channel?.encryptedSecrets) return {};
  const raw = decryptSecret(channel.encryptedSecrets, env.COOKIE_SECRET);
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export const channelService = {
  async listChannels(workspaceId) {
    const rows = await db
      .select()
      .from(communicationChannels)
      .where(eq(communicationChannels.workspaceId, workspaceId))
      .orderBy(desc(communicationChannels.createdAt));
    return rows.map(toChannelDto);
  },

  async getChannelRaw(workspaceId, channelId) {
    const [row] = await db
      .select()
      .from(communicationChannels)
      .where(and(eq(communicationChannels.id, channelId), eq(communicationChannels.workspaceId, workspaceId)))
      .limit(1);
    if (!row) throw new NotFoundError('Communication channel not found');
    return row;
  },

  async getChannelByIdGlobal(channelId) {
    const [row] = await db
      .select()
      .from(communicationChannels)
      .where(eq(communicationChannels.id, channelId))
      .limit(1);
    return row || null;
  },

  async createChannel({ workspaceId, actorUser, payload }) {
    const secretsJson =
      payload.secrets && Object.keys(payload.secrets).length > 0
        ? encryptSecret(JSON.stringify(payload.secrets), env.COOKIE_SECRET)
        : null;

    const [created] = await db
      .insert(communicationChannels)
      .values({
        workspaceId,
        channelType: payload.channelType,
        provider: payload.provider,
        displayName: payload.displayName.trim(),
        connectionConfig: payload.connectionConfig || {},
        encryptedSecrets: secretsJson,
        connectionStatus: 'CONFIGURATION_REQUIRED',
        createdBy: actorUser.id,
        updatedBy: actorUser.id,
      })
      .returning();

    return toChannelDto(created);
  },

  async updateChannel({ workspaceId, channelId, actorUser, payload }) {
    const existing = await this.getChannelRaw(workspaceId, channelId);
    const patch = {
      updatedBy: actorUser.id,
      updatedAt: new Date(),
    };
    if (payload.displayName !== undefined) patch.displayName = payload.displayName.trim();
    if (payload.connectionConfig !== undefined) {
      patch.connectionConfig = { ...(existing.connectionConfig || {}), ...payload.connectionConfig };
    }
    if (payload.secrets && Object.keys(payload.secrets).length > 0) {
      const mergedSecrets = { ...getDecryptedChannelSecrets(existing), ...payload.secrets };
      patch.encryptedSecrets = encryptSecret(JSON.stringify(mergedSecrets), env.COOKIE_SECRET);
    }

    const [updated] = await db
      .update(communicationChannels)
      .set(patch)
      .where(and(eq(communicationChannels.id, channelId), eq(communicationChannels.workspaceId, workspaceId)))
      .returning();

    return toChannelDto(updated);
  },

  async deleteChannel({ workspaceId, channelId }) {
    await this.getChannelRaw(workspaceId, channelId);
    await db
      .delete(communicationChannels)
      .where(and(eq(communicationChannels.id, channelId), eq(communicationChannels.workspaceId, workspaceId)));
  },

  async testConnection({ workspaceId, channelId, fetchOverride = null, transportOverride = null }) {
    const channel = await this.getChannelRaw(workspaceId, channelId);
    const secrets = getDecryptedChannelSecrets(channel);
    const cfg = channel.connectionConfig || {};
    const now = new Date();

    try {
      if (channel.channelType === 'EMAIL') {
        const host = cfg.smtpHost || env.SMTP_HOST;
        const user = cfg.smtpUser || env.SMTP_USER;
        const pass = secrets.smtpPass || env.SMTP_PASS;
        if (!host || !user || !pass) {
          throw new Error('SMTP host, user, and password are required to verify email connection.');
        }
        const transport =
          transportOverride ||
          nodemailer.createTransport({
            host,
            port: Number(cfg.smtpPort || env.SMTP_PORT || 587),
            secure: Boolean(cfg.smtpSecure),
            auth: { user, pass },
          });
        await transport.verify();
      } else if (channel.channelType === 'WHATSAPP') {
        if (!cfg.phoneNumberId || !secrets.accessToken) {
          throw new Error('WhatsApp Phone Number ID and Access Token are required.');
        }
        const fetcher = fetchOverride || fetch;
        const res = await fetcher(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(cfg.phoneNumberId)}?fields=id,display_phone_number`,
          {
            headers: { Authorization: `Bearer ${secrets.accessToken}` },
            signal: AbortSignal.timeout(5000),
          }
        );
        if (!res.ok) {
          const text = await res.text().catch(() => '');
          throw new Error(`WhatsApp Cloud API verification failed (${res.status}): ${text.slice(0, 160)}`);
        }
      }

      const [updated] = await db
        .update(communicationChannels)
        .set({
          connectionStatus: 'CONNECTED',
          lastError: null,
          lastSyncedAt: now,
          updatedAt: now,
        })
        .where(eq(communicationChannels.id, channel.id))
        .returning();

      return toChannelDto(updated);
    } catch (err) {
      const [updated] = await db
        .update(communicationChannels)
        .set({
          connectionStatus: 'ERROR',
          lastError: err.message,
          updatedAt: now,
        })
        .where(eq(communicationChannels.id, channel.id))
        .returning();

      return toChannelDto(updated);
    }
  },
};

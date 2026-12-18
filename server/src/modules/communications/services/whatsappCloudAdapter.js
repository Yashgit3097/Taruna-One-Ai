import crypto from 'node:crypto';
import { getDecryptedChannelSecrets } from './channelService.js';

export function verifyMetaSignature(rawBody, signatureHeader, appSecret) {
  if (!signatureHeader || !appSecret) return false;
  const expected =
    'sha256=' +
    crypto.createHmac('sha256', String(appSecret)).update(rawBody || '').digest('hex');
  const a = Buffer.from(String(signatureHeader));
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export const whatsappCloudAdapter = {
  async sendMessage({
    channel,
    toPhone,
    body,
    templateName = null,
    templateVariables = [],
    fetchOverride = null,
  }) {
    const cfg = channel?.connectionConfig || {};
    const secrets = getDecryptedChannelSecrets(channel);

    if (!cfg.phoneNumberId || !secrets.accessToken) {
      return {
        deliveryStatus: 'FAILED',
        providerMessageId: null,
        error: 'WhatsApp Business Cloud API credentials are not configured.',
      };
    }

    const cleanPhone = String(toPhone || '').replace(/[^\d+]/g, '');
    const payload = templateName
      ? {
          messaging_product: 'whatsapp',
          to: cleanPhone,
          type: 'template',
          template: {
            name: templateName,
            language: { code: cfg.defaultLanguage || 'en_US' },
            ...(templateVariables.length > 0
              ? {
                  components: [
                    {
                      type: 'body',
                      parameters: templateVariables.map((v) => ({ type: 'text', text: String(v) })),
                    },
                  ],
                }
              : {}),
          },
        }
      : {
          messaging_product: 'whatsapp',
          to: cleanPhone,
          type: 'text',
          text: { body: String(body || '') },
        };

    try {
      const fetcher = fetchOverride || fetch;
      const res = await fetcher(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(cfg.phoneNumberId)}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${secrets.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(8000),
        }
      );

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          deliveryStatus: 'FAILED',
          providerMessageId: null,
          error: json?.error?.message || `WhatsApp API error (${res.status})`,
        };
      }

      return {
        deliveryStatus: 'SUBMITTED',
        providerMessageId: json?.messages?.[0]?.id || null,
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

  async listTemplates({ channel, fetchOverride = null }) {
    const cfg = channel?.connectionConfig || {};
    const secrets = getDecryptedChannelSecrets(channel);
    if (!cfg.wabaId || !secrets.accessToken) {
      return { connected: false, templates: [] };
    }
    const fetcher = fetchOverride || fetch;
    const res = await fetcher(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(cfg.wabaId)}/message_templates?limit=50`,
      {
        headers: { Authorization: `Bearer ${secrets.accessToken}` },
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!res.ok) return { connected: false, templates: [] };
    const json = await res.json().catch(() => ({}));
    const approved = (json.data || []).filter((t) => t.status === 'APPROVED');
    return { connected: true, templates: approved };
  },
};

import { BadRequestError } from '../../../common/errors/AppError.js';

export const QUOTATION_STATUSES = Object.freeze([
  'DRAFT',
  'SENT',
  'VIEWED',
  'NEGOTIATION',
  'ACCEPTED',
  'REJECTED',
  'EXPIRED',
  'CANCELLED',
  'CONVERTED',
]);

export const ALLOWED_TRANSITIONS = Object.freeze({
  DRAFT: new Set(['SENT', 'CANCELLED']),
  SENT: new Set(['VIEWED', 'NEGOTIATION', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'CANCELLED']),
  VIEWED: new Set(['NEGOTIATION', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'CANCELLED']),
  NEGOTIATION: new Set(['ACCEPTED', 'REJECTED', 'EXPIRED', 'CANCELLED']),
  ACCEPTED: new Set([]),
  REJECTED: new Set([]),
  EXPIRED: new Set([]),
  CANCELLED: new Set([]),
  CONVERTED: new Set([]),
});

export const EXPIRABLE_STATUSES = Object.freeze(['SENT', 'VIEWED', 'NEGOTIATION']);
export const REVISABLE_STATUSES = Object.freeze([
  'DRAFT',
  'SENT',
  'VIEWED',
  'NEGOTIATION',
  'REJECTED',
  'EXPIRED',
]);
export const TERMINAL_STATUSES = Object.freeze(['CANCELLED', 'CONVERTED']);

function toDateKeyInTimezone(dateValue, timezone = 'Asia/Kolkata') {
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return null;
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone || 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
  } catch {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
  }
}

export const quotationLifecycleService = {
  canTransition(fromStatus, toStatus) {
    if (!fromStatus || !toStatus) return false;
    const allowed = ALLOWED_TRANSITIONS[fromStatus];
    return Boolean(allowed && allowed.has(toStatus));
  },

  assertTransition(fromStatus, toStatus) {
    if (!this.canTransition(fromStatus, toStatus)) {
      throw new BadRequestError(
        `Cannot transition quotation from ${fromStatus} to ${toStatus}`,
        undefined,
        'INVALID_QUOTATION_TRANSITION'
      );
    }
  },

  canRevise(status) {
    return REVISABLE_STATUSES.includes(status);
  },

  isExpiredByTimezone(validUntil, timezone = 'Asia/Kolkata', now = new Date()) {
    const validKey = toDateKeyInTimezone(validUntil, timezone);
    const todayKey = toDateKeyInTimezone(now, timezone);
    if (!validKey || !todayKey) return false;
    return validKey < todayKey;
  },
};

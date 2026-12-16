import { formatCurrency, formatDate, formatDateTime } from '../../../utils/formatters.js';

export const QUOTATION_STATUSES = [
  'DRAFT',
  'SENT',
  'VIEWED',
  'NEGOTIATION',
  'ACCEPTED',
  'REJECTED',
  'EXPIRED',
  'CANCELLED',
  'CONVERTED',
];

export const STATUS_META = {
  DRAFT: { label: 'Draft', tone: 'neutral' },
  SENT: { label: 'Sent', tone: 'brand' },
  VIEWED: { label: 'Viewed', tone: 'brand' },
  NEGOTIATION: { label: 'Negotiation', tone: 'warning' },
  ACCEPTED: { label: 'Accepted', tone: 'success' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
  EXPIRED: { label: 'Expired', tone: 'neutral' },
  CANCELLED: { label: 'Cancelled', tone: 'danger' },
  CONVERTED: { label: 'Converted', tone: 'success' },
};

export function formatMoney(amount, currency = 'INR') {
  return formatCurrency(amount, currency);
}

export function formatQuotationDate(value) {
  return formatDate(value);
}

export function formatQuotationDateTime(value) {
  return formatDateTime(value);
}

export function toLocalDateInput(date = new Date()) {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDaysToDateInput(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toLocalDateInput(d);
}

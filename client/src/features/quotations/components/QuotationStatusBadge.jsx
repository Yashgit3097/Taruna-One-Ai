import React from 'react';
import { Badge } from '../../../components/ui/Badge.jsx';
import { STATUS_META } from '../utils/quotationFormatters.js';

export function QuotationStatusBadge({ status }) {
  const meta = STATUS_META[status] || { label: status, tone: 'neutral' };
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

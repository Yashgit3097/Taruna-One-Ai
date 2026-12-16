export const LEAD_STATUSES = [
  'NEW',
  'CONTACTED',
  'QUALIFIED',
  'PROPOSAL',
  'NEGOTIATION',
  'WON',
  'LOST',
];

export const LEAD_SOURCES = [
  'Website',
  'Referral',
  'Social Media',
  'Advertisement',
  'Cold Call',
  'Email',
  'Other',
];

export const LEAD_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'];

export const STATUS_META = {
  NEW: { label: 'New', tone: 'neutral', isOutcome: false },
  CONTACTED: { label: 'Contacted', tone: 'neutral', isOutcome: false },
  QUALIFIED: { label: 'Qualified', tone: 'brand', isOutcome: false },
  PROPOSAL: { label: 'Proposal', tone: 'warning', isOutcome: false },
  NEGOTIATION: { label: 'Negotiation', tone: 'warning', isOutcome: false },
  WON: { label: 'Won', tone: 'success', isOutcome: true },
  LOST: { label: 'Lost', tone: 'danger', isOutcome: true },
};

export const PRIORITY_TONE = {
  LOW: 'neutral',
  MEDIUM: 'warning',
  HIGH: 'danger',
};

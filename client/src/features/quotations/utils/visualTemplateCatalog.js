import { formatPricingBasis, formatPricingRate } from './quotationCalculations.js';
import { formatMoney } from './quotationFormatters.js';

export const A4_DIMENSIONS = Object.freeze({
  portrait: { width: 595, height: 842 },
  landscape: { width: 842, height: 595 },
});

export const DEFAULT_TABLE_COLUMNS = [
  { key: 'index', label: '#', visible: true },
  { key: 'name', label: 'ITEM & DESCRIPTION', visible: true },
  { key: 'pricingBasis', label: 'QTY / BASIS', visible: true },
  { key: 'rate', label: 'RATE', visible: true },
  { key: 'discount', label: 'DISC.', visible: true },
  { key: 'tax', label: 'TAX', visible: true },
  { key: 'total', label: 'AMOUNT', visible: true },
];

export const BINDING_GROUPS = [
  {
    group: 'Workspace Branding',
    options: [
      { value: 'workspace.companyName', label: 'Company Name' },
      { value: 'workspace.contactSummary', label: 'Company Contact Block' },
      { value: 'workspace.address', label: 'Company Address' },
      { value: 'workspace.email', label: 'Company Email' },
      { value: 'workspace.phone', label: 'Company Phone' },
      { value: 'workspace.website', label: 'Company Website' },
      { value: 'workspace.gstin', label: 'Company GSTIN / Tax ID' },
    ],
  },
  {
    group: 'Quotation Details',
    options: [
      { value: 'quotation.title', label: 'Quotation Title' },
      { value: 'quotation.quotationNumber', label: 'Quotation Number' },
      { value: 'quotation.issueDate', label: 'Issue Date' },
      { value: 'quotation.validUntil', label: 'Valid Until Date' },
      { value: 'quotation.referenceNumber', label: 'Reference / Lead' },
      { value: 'quotation.currency', label: 'Currency Code' },
    ],
  },
  {
    group: 'Customer Details',
    options: [
      { value: 'customer.fullBlock', label: 'Full Customer Block' },
      { value: 'customer.name', label: 'Customer Name' },
      { value: 'customer.email', label: 'Customer Email' },
      { value: 'customer.phone', label: 'Customer Phone' },
      { value: 'customer.address', label: 'Customer Address' },
    ],
  },
  {
    group: 'Financial Totals',
    options: [
      { value: 'quotation.subtotal', label: 'Subtotal' },
      { value: 'quotation.itemDiscount', label: 'Item Discounts' },
      { value: 'quotation.overallDiscount', label: 'Overall Discount' },
      { value: 'quotation.taxAmount', label: 'Tax Amount' },
      { value: 'quotation.grandTotal', label: 'Grand Total' },
      { value: 'quotation.amountInWords', label: 'Amount in Words' },
    ],
  },
  {
    group: 'Notes & Terms',
    options: [
      { value: 'quotation.notes', label: 'Customer Notes' },
      { value: 'quotation.termsAndConditions', label: 'Terms & Conditions' },
    ],
  },
];

export const ELEMENT_LIBRARY = [
  // Branding
  { type: 'company-logo', category: 'Branding', name: 'Company Logo', description: 'Workspace brand logo', size: { width: 120, height: 48 }, flowMode: 'fixed', repeatOnEveryPage: true, style: { align: 'left' } },
  { type: 'company-name', category: 'Branding', name: 'Company Name', description: 'Bound to company name', size: { width: 260, height: 28 }, flowMode: 'fixed', repeatOnEveryPage: true, binding: { source: 'workspace.companyName' }, style: { fontSize: 18, fontWeight: 'bold', color: '#0f172a', align: 'left' } },
  { type: 'company-contact', category: 'Branding', name: 'Company Contact Block', description: 'Address, email, phone & GSTIN', size: { width: 260, height: 44 }, flowMode: 'fixed', binding: { source: 'workspace.contactSummary' }, style: { fontSize: 8.5, color: '#475569', align: 'left' } },
  { type: 'company-address', category: 'Branding', name: 'Company Address', description: 'Registered office address', size: { width: 240, height: 32 }, flowMode: 'fixed', binding: { source: 'workspace.address' }, style: { fontSize: 8.5, color: '#475569' } },
  { type: 'company-website', category: 'Branding', name: 'Company Website', description: 'Company website URL', size: { width: 180, height: 18 }, flowMode: 'fixed', binding: { source: 'workspace.website' }, style: { fontSize: 8.5, color: '#475569' } },
  { type: 'company-gstin', category: 'Branding', name: 'Tax Registration / GSTIN', description: 'Business tax registration', size: { width: 180, height: 18 }, flowMode: 'fixed', label: 'GSTIN:', binding: { source: 'workspace.gstin' }, style: { fontSize: 8.5, color: '#334155' } },

  // Quotation Details
  { type: 'quotation-title', category: 'Quotation', name: 'Quotation Title', description: 'Commercial offer title', size: { width: 340, height: 24 }, flowMode: 'flow', binding: { source: 'quotation.title' }, style: { fontSize: 13, fontWeight: 'bold', color: '#0f172a' } },
  { type: 'quotation-number', category: 'Quotation', name: 'Quotation Number', description: 'e.g. QUO-2026-0001', size: { width: 190, height: 18 }, flowMode: 'fixed', repeatOnEveryPage: true, label: 'No:', binding: { source: 'quotation.quotationNumber' }, style: { fontSize: 9.5, fontWeight: 'bold', color: '#0f172a', align: 'right' } },
  { type: 'issue-date', category: 'Quotation', name: 'Issue Date', description: 'Quotation issue date', size: { width: 190, height: 16 }, flowMode: 'fixed', label: 'Issued:', binding: { source: 'quotation.issueDate', dateFormat: 'DD MMM YYYY' }, style: { fontSize: 8.5, color: '#475569', align: 'right' } },
  { type: 'valid-until', category: 'Quotation', name: 'Valid Until', description: 'Offer expiry date', size: { width: 190, height: 16 }, flowMode: 'fixed', label: 'Valid Until:', binding: { source: 'quotation.validUntil', dateFormat: 'DD MMM YYYY' }, style: { fontSize: 8.5, color: '#475569', align: 'right' } },
  { type: 'reference-number', category: 'Quotation', name: 'Reference / Lead', description: 'Linked lead or reference', size: { width: 200, height: 16 }, flowMode: 'fixed', binding: { source: 'quotation.referenceNumber' }, style: { fontSize: 8.5, color: '#475569' } },

  // Customer Details
  { type: 'customer-block', category: 'Customer', name: 'Customer Info Block', description: 'Name, email, phone & address', size: { width: 270, height: 64 }, flowMode: 'flow', label: 'PREPARED FOR', binding: { source: 'customer.fullBlock' }, style: { fontSize: 9, color: '#0f172a', backgroundColor: '#f8fafc', borderColor: '#e2e8f0', borderWidth: 1, borderRadius: 4, padding: 8 } },
  { type: 'customer-name', category: 'Customer', name: 'Customer Name', description: 'Customer or company name', size: { width: 220, height: 18 }, flowMode: 'fixed', binding: { source: 'customer.name' }, style: { fontSize: 10, fontWeight: 'bold', color: '#0f172a' } },
  { type: 'customer-email', category: 'Customer', name: 'Customer Email', description: 'Customer email address', size: { width: 220, height: 16 }, flowMode: 'fixed', binding: { source: 'customer.email' }, style: { fontSize: 8.5, color: '#475569' } },
  { type: 'customer-phone', category: 'Customer', name: 'Customer Phone', description: 'Customer phone number', size: { width: 180, height: 16 }, flowMode: 'fixed', binding: { source: 'customer.phone' }, style: { fontSize: 8.5, color: '#475569' } },
  { type: 'customer-address', category: 'Customer', name: 'Billing Address', description: 'Customer billing address', size: { width: 240, height: 32 }, flowMode: 'fixed', binding: { source: 'customer.address' }, style: { fontSize: 8.5, color: '#475569' } },

  // Content
  { type: 'heading', category: 'Content', name: 'Heading', description: 'Section or document title', size: { width: 200, height: 28 }, flowMode: 'fixed', content: 'QUOTATION', style: { fontSize: 20, fontWeight: 'bold', color: '#0f172a', align: 'left' } },
  { type: 'subheading', category: 'Content', name: 'Subheading', description: 'Secondary section header', size: { width: 220, height: 20 }, flowMode: 'fixed', content: 'Commercial Proposal', style: { fontSize: 12, fontWeight: 'bold', color: '#334155' } },
  { type: 'text-block', category: 'Content', name: 'Text Block', description: 'Custom text or bound value', size: { width: 220, height: 24 }, flowMode: 'fixed', content: 'Custom text block', style: { fontSize: 9.5, color: '#0f172a' } },
  { type: 'paragraph', category: 'Content', name: 'Paragraph', description: 'Multi-line flowing paragraph', size: { width: 500, height: 44 }, flowMode: 'flow', content: 'Thank you for the opportunity to submit this quotation.', style: { fontSize: 9, color: '#334155' } },
  { type: 'divider', category: 'Content', name: 'Divider Line', description: 'Horizontal accent rule', size: { width: 523, height: 4 }, flowMode: 'fixed', style: { color: '#0f172a', borderWidth: 1.5 } },
  { type: 'shape-rect', category: 'Content', name: 'Rectangle / Box', description: 'Background or border frame', size: { width: 220, height: 60 }, flowMode: 'fixed', style: { backgroundColor: '#f8fafc', borderColor: '#cbd5e1', borderWidth: 1, borderRadius: 4 } },
  { type: 'spacer', category: 'Content', name: 'Spacer', description: 'Vertical flow spacing', size: { width: 200, height: 18 }, flowMode: 'flow' },

  // Financial
  { type: 'line-items-table', category: 'Financial', name: 'Line Items Table', description: 'Pricing-aware dynamic items', size: { width: 523, height: 180 }, flowMode: 'flow', style: { fontSize: 8.5, color: '#0f172a', borderColor: '#e2e8f0', borderWidth: 1 }, tableConfig: { columns: DEFAULT_TABLE_COLUMNS, headerStyle: 'solid', stripedRows: true, showDescriptions: true, repeatHeader: true } },
  { type: 'subtotal', category: 'Financial', name: 'Subtotal', description: 'Pre-tax quotation subtotal', size: { width: 200, height: 20 }, flowMode: 'flow', label: 'Subtotal:', binding: { source: 'quotation.subtotal' }, style: { fontSize: 9.5, color: '#334155', align: 'right' } },
  { type: 'overall-discount', category: 'Financial', name: 'Discount', description: 'Overall discount amount', size: { width: 200, height: 20 }, flowMode: 'flow', label: 'Discount:', binding: { source: 'quotation.overallDiscount' }, style: { fontSize: 9.5, color: '#334155', align: 'right' } },
  { type: 'tax-summary', category: 'Financial', name: 'Tax Summary', description: 'Total calculated tax', size: { width: 200, height: 20 }, flowMode: 'flow', label: 'Tax:', binding: { source: 'quotation.taxAmount' }, style: { fontSize: 9.5, color: '#334155', align: 'right' } },
  { type: 'grand-total', category: 'Financial', name: 'Grand Total', description: 'Highlighted final payable total', size: { width: 220, height: 34 }, flowMode: 'flow', label: 'GRAND TOTAL', binding: { source: 'quotation.grandTotal' }, style: { fontSize: 11, fontWeight: 'bold', color: '#ffffff', backgroundColor: '#0f172a', borderRadius: 4, padding: 8, align: 'right' } },
  { type: 'amount-in-words', category: 'Financial', name: 'Amount in Words', description: 'Spelled out grand total', size: { width: 300, height: 26 }, flowMode: 'flow', label: 'In Words:', binding: { source: 'quotation.amountInWords' }, style: { fontSize: 8.5, color: '#475569' } },

  // Terms & Footer
  { type: 'notes', category: 'Terms & Footer', name: 'Customer Notes', description: 'Public quotation notes', size: { width: 523, height: 48 }, flowMode: 'flow', label: 'Notes:', binding: { source: 'quotation.notes' }, style: { fontSize: 8.5, color: '#334155' } },
  { type: 'terms', category: 'Terms & Footer', name: 'Terms & Conditions', description: 'Commercial & payment terms', size: { width: 523, height: 60 }, flowMode: 'flow', label: 'Terms & Conditions:', binding: { source: 'quotation.termsAndConditions' }, style: { fontSize: 8.5, color: '#334155' } },
  { type: 'signature-area', category: 'Terms & Footer', name: 'Signature Area', description: 'Authorized signatory line', size: { width: 190, height: 52 }, flowMode: 'flow', content: 'Authorized Signatory', style: { fontSize: 8.5, color: '#0f172a', align: 'right' } },
  { type: 'footer-text', category: 'Terms & Footer', name: 'Footer Text', description: 'Repeating page footer text', size: { width: 320, height: 16 }, flowMode: 'fixed', repeatOnEveryPage: true, content: 'Thank you for your business.', style: { fontSize: 8, color: '#64748b', align: 'left' } },
  { type: 'page-number', category: 'Terms & Footer', name: 'Page X of Y', description: 'Dynamic page numbering', size: { width: 160, height: 16 }, flowMode: 'fixed', repeatOnEveryPage: true, style: { fontSize: 8, color: '#64748b', align: 'right' } },
];

export const SAMPLE_QUOTATION_DATA = {
  quotation: {
    quotationNumber: 'QUO-2026-0042',
    title: 'Enterprise Cloud Platform & Implementation Proposal',
    issueDate: '2026-12-17',
    validUntil: '2027-01-16',
    currency: 'INR',
    customerNameSnapshot: 'Apex Manufacturing & Automation Pvt Ltd',
    customerEmailSnapshot: 'procurement@apexmfg.example',
    customerPhoneSnapshot: '+91 98765 43210',
    customerAddressSnapshot: 'Plot 42, Industrial Estate Phase II, Bengaluru, Karnataka 560058',
    subtotal: '107000.00',
    discountAmount: '0.00',
    taxAmount: '19260.00',
    grandTotal: '126260.00',
    notes: 'Prices exclude third-party hardware shipping if requested separately.',
    termsAndConditions: '1. 50% advance on PO confirmation.\n2. Delivery within 14 business days.',
    customFields: {},
  },
  items: [
    {
      name: 'Annual Cloud Hosting & Monitoring',
      description: 'Dedicated cluster with automated daily backups and 99.9% SLA',
      pricingModel: 'PER_YEAR',
      durationValue: '1',
      billingPeriod: 'year',
      quantity: '1',
      unitPrice: '30000.00',
      discountAmount: '0.00',
      taxRate: '18.00',
      lineTotal: '35400.00',
    },
    {
      name: 'Enterprise User Licenses',
      description: 'Annual workspace seats with role-based permissions',
      pricingModel: 'PER_USER_PER_YEAR',
      quantity: '20',
      durationValue: '1',
      unitPrice: '1200.00',
      discountAmount: '0.00',
      taxRate: '18.00',
      lineTotal: '28320.00',
    },
    {
      name: 'Implementation & Data Migration',
      description: 'Fixed-scope onboarding, schema mapping, and UAT sign-off',
      pricingModel: 'FIXED',
      quantity: '1',
      unitPrice: '35000.00',
      discountAmount: '0.00',
      taxRate: '18.00',
      lineTotal: '41300.00',
    },
    {
      name: 'Onsite Engineering Support',
      description: 'Senior solutions architect onsite deployment',
      pricingModel: 'PER_DAY',
      durationValue: '3',
      billingPeriod: 'day',
      quantity: '3',
      unitPrice: '6000.00',
      discountAmount: '0.00',
      taxRate: '18.00',
      lineTotal: '21240.00',
    },
  ],
};

export function buildStarterDesignDocument(template = {}) {
  const brand = template.primaryColor || '#0f172a';
  return {
    schemaVersion: 1,
    page: {
      size: 'A4',
      orientation: 'portrait',
      margin: { top: 36, right: 36, bottom: 40, left: 36 },
      backgroundColor: '#ffffff',
      repeatHeaderOnContinuation: true,
      showContinuationFooter: true,
    },
    elements: [
      ...(template.logoUrl
        ? [
            { id: 'el_company_logo', type: 'company-logo', flowMode: 'fixed', repeatOnEveryPage: true, position: { x: 36, y: 36 }, size: { width: 84, height: 34 }, style: { align: 'left' } },
          ]
        : []),
      { id: 'el_company_name', type: 'company-name', flowMode: 'fixed', repeatOnEveryPage: true, position: { x: template.logoUrl ? 128 : 36, y: 36 }, size: { width: template.logoUrl ? 200 : 290, height: 28 }, binding: { source: 'workspace.companyName' }, style: { fontFamily: 'NotoRegular', fontSize: 18, fontWeight: 'bold', color: brand, align: 'left' } },
      { id: 'el_company_contact', type: 'company-contact', flowMode: 'fixed', repeatOnEveryPage: false, position: { x: 36, y: 66 }, size: { width: 290, height: 34 }, binding: { source: 'workspace.contactSummary' }, style: { fontFamily: 'NotoRegular', fontSize: 8.5, fontWeight: 'normal', color: '#475569', align: 'left' } },
      { id: 'el_quote_heading', type: 'heading', flowMode: 'fixed', repeatOnEveryPage: false, position: { x: 355, y: 36 }, size: { width: 204, height: 26 }, content: 'QUOTATION', style: { fontFamily: 'NotoRegular', fontSize: 20, fontWeight: 'bold', color: brand, align: 'right' } },
      { id: 'el_quote_number', type: 'quotation-number', flowMode: 'fixed', repeatOnEveryPage: true, position: { x: 355, y: 64 }, size: { width: 204, height: 18 }, label: 'No:', binding: { source: 'quotation.quotationNumber' }, style: { fontFamily: 'NotoRegular', fontSize: 9.5, fontWeight: 'bold', color: '#0f172a', align: 'right' } },
      { id: 'el_issue_date', type: 'issue-date', flowMode: 'fixed', repeatOnEveryPage: false, position: { x: 355, y: 84 }, size: { width: 204, height: 16 }, label: 'Issued:', binding: { source: 'quotation.issueDate', dateFormat: 'DD MMM YYYY' }, style: { fontFamily: 'NotoRegular', fontSize: 8.5, fontWeight: 'normal', color: '#475569', align: 'right' } },
      { id: 'el_valid_until', type: 'valid-until', flowMode: 'fixed', repeatOnEveryPage: false, position: { x: 355, y: 100 }, size: { width: 204, height: 16 }, label: 'Valid Until:', binding: { source: 'quotation.validUntil', dateFormat: 'DD MMM YYYY' }, style: { fontFamily: 'NotoRegular', fontSize: 8.5, fontWeight: 'normal', color: '#475569', align: 'right' } },
      { id: 'el_header_divider', type: 'divider', flowMode: 'fixed', repeatOnEveryPage: false, position: { x: 36, y: 124 }, size: { width: 523, height: 4 }, style: { color: brand, borderWidth: 1.5 } },
      { id: 'el_customer_block', type: 'customer-block', flowMode: 'flow', repeatOnEveryPage: false, position: { x: 36, y: 138 }, size: { width: 280, height: 64 }, label: 'PREPARED FOR', binding: { source: 'customer.fullBlock' }, style: { fontFamily: 'NotoRegular', fontSize: 9, color: '#0f172a', backgroundColor: '#f8fafc', borderColor: '#e2e8f0', borderWidth: 1, borderRadius: 4, padding: 8 } },
      { id: 'el_quote_title', type: 'quotation-title', flowMode: 'flow', repeatOnEveryPage: false, position: { x: 36, y: 214 }, size: { width: 523, height: 24 }, binding: { source: 'quotation.title' }, style: { fontFamily: 'NotoRegular', fontSize: 13, fontWeight: 'bold', color: '#0f172a', align: 'left' } },
      { id: 'el_items_table', type: 'line-items-table', flowMode: 'flow', repeatOnEveryPage: false, position: { x: 36, y: 246 }, size: { width: 523, height: 180 }, style: { fontFamily: 'NotoRegular', fontSize: 8.5, color: '#0f172a', borderColor: '#e2e8f0', borderWidth: 1 }, tableConfig: { columns: DEFAULT_TABLE_COLUMNS, headerStyle: 'solid', stripedRows: true, showDescriptions: true, repeatHeader: true } },
      { id: 'el_grand_total', type: 'grand-total', flowMode: 'flow', repeatOnEveryPage: false, position: { x: 339, y: 440 }, size: { width: 220, height: 34 }, label: 'GRAND TOTAL', binding: { source: 'quotation.grandTotal' }, style: { fontFamily: 'NotoRegular', fontSize: 11, fontWeight: 'bold', color: '#ffffff', backgroundColor: brand, borderRadius: 4, padding: 8, align: 'right' } },
      { id: 'el_notes', type: 'notes', flowMode: 'flow', repeatOnEveryPage: false, position: { x: 36, y: 490 }, size: { width: 523, height: 48 }, label: 'Notes', binding: { source: 'quotation.notes' }, style: { fontFamily: 'NotoRegular', fontSize: 8.5, color: '#334155' } },
      { id: 'el_terms', type: 'terms', flowMode: 'flow', repeatOnEveryPage: false, position: { x: 36, y: 546 }, size: { width: 523, height: 60 }, label: 'Terms & Conditions', binding: { source: 'quotation.termsAndConditions' }, style: { fontFamily: 'NotoRegular', fontSize: 8.5, color: '#334155' } },
      { id: 'el_page_number', type: 'page-number', flowMode: 'fixed', repeatOnEveryPage: true, position: { x: 355, y: 806 }, size: { width: 204, height: 16 }, style: { fontFamily: 'NotoRegular', fontSize: 8, color: '#64748b', align: 'right' } },
    ],
  };
}

export function resolvePreviewElementValue(el, { quotation, items, template, workspaceName, quotationFields = [] }) {
  const q = quotation || SAMPLE_QUOTATION_DATA.quotation;
  const lineItems = items || SAMPLE_QUOTATION_DATA.items;
  const currency = (q.currency || template?.defaultCurrency || 'INR').toUpperCase();
  const companyName = template?.companyName || workspaceName || 'TARUNA ONE AI';
  const b = el.binding || {};
  const source = b.source;

  let val = el.content || '';
  if (source === 'workspace.companyName') val = companyName;
  else if (source === 'workspace.address') val = template?.companyAddress || '100 Business Park, Bengaluru';
  else if (source === 'workspace.phone') val = template?.companyPhone || '+91 80 4000 1000';
  else if (source === 'workspace.email') val = template?.companyEmail || 'sales@company.example';
  else if (source === 'workspace.website') val = template?.companyWebsite || 'https://company.example';
  else if (source === 'workspace.gstin') val = template?.gstin || '29ABCDE1234F1Z5';
  else if (source === 'workspace.contactSummary') {
    val = [
      template?.companyAddress || '100 Business Park, Bengaluru',
      [template?.companyEmail || 'sales@company.example', template?.companyPhone || '+91 80 4000 1000'].filter(Boolean).join(' • '),
      template?.gstin ? `GSTIN: ${template.gstin}` : null,
    ].filter(Boolean).join('\n');
  } else if (source === 'quotation.title') val = q.title || '';
  else if (source === 'quotation.quotationNumber') val = q.quotationNumber || '';
  else if (source === 'quotation.issueDate') val = q.issueDate || '2026-12-17';
  else if (source === 'quotation.validUntil') val = q.validUntil || '2027-01-16';
  else if (source === 'quotation.currency') val = currency;
  else if (source === 'quotation.referenceNumber') val = q.lead?.title ? `Ref: ${q.lead.title}` : q.quotationNumber || '';
  else if (source === 'quotation.subtotal') val = formatMoney(q.subtotal || 0, currency);
  else if (source === 'quotation.itemDiscount') {
    const disc = lineItems.reduce((acc, it) => acc + Number(it.discountAmount || 0), 0);
    val = formatMoney(disc, currency);
  } else if (source === 'quotation.overallDiscount') val = formatMoney(q.discountAmount || 0, currency);
  else if (source === 'quotation.taxAmount') val = formatMoney(q.taxAmount || 0, currency);
  else if (source === 'quotation.grandTotal') val = formatMoney(q.grandTotal || 0, currency);
  else if (source === 'quotation.amountInWords') val = `${currency} ${q.grandTotal || '0.00'} Only`;
  else if (source === 'quotation.notes') val = q.notes || template?.defaultNotes || '';
  else if (source === 'quotation.termsAndConditions') val = q.termsAndConditions || template?.defaultTerms || '';
  else if (source === 'customer.name') val = q.customerNameSnapshot || '';
  else if (source === 'customer.email') val = q.customerEmailSnapshot || '';
  else if (source === 'customer.phone') val = q.customerPhoneSnapshot || '';
  else if (source === 'customer.address') val = q.customerAddressSnapshot || '';
  else if (source === 'customer.fullBlock') {
    val = [q.customerNameSnapshot, q.customerEmailSnapshot, q.customerPhoneSnapshot, q.customerAddressSnapshot]
      .filter(Boolean)
      .join('\n');
  } else if (source === 'quotation.customField' && b.customFieldKey) {
    const fieldDef = quotationFields.find((f) => f.fieldKey === b.customFieldKey);
    const raw = q.customFields?.[b.customFieldKey];
    val = raw !== undefined && raw !== null && raw !== '' ? String(raw) : `[${fieldDef?.label || b.customFieldKey}]`;
  }

  if (b.textTransform === 'uppercase') val = String(val).toUpperCase();
  if (el.type === 'page-number') return `${el.label ? `${el.label} ` : ''}Page 1 of 1`;
  const labelPrefix = el.label ? `${el.label} ` : '';
  return `${labelPrefix}${b.prefix || ''}${val}${b.suffix || ''}`.trim();
}

export function formatCanvasCell(colKey, item, idx, currency) {
  if (colKey === 'index') return String(idx + 1);
  if (colKey === 'name') return item.name || 'Item';
  if (colKey === 'pricingBasis') return formatPricingBasis(item);
  if (colKey === 'rate') return formatPricingRate(item, currency, formatMoney);
  if (colKey === 'discount') {
    return Number(item.discountAmount) > 0 ? `-${formatMoney(item.discountAmount, currency)}` : '—';
  }
  if (colKey === 'tax') return `${Number(item.taxRate || 0)}%`;
  if (colKey === 'total') return formatMoney(item.lineTotal, currency);
  return '';
}

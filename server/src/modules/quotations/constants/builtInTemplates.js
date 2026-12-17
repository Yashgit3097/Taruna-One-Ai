export const TEMPLATE_CATEGORIES = Object.freeze([
  'CLASSIC',
  'MODERN_MINIMAL',
  'CORPORATE',
  'INDUSTRIAL',
  'ELEGANT',
  'CUSTOM',
]);

export const LAYOUT_KEYS = Object.freeze([
  'classic',
  'modern_minimal',
  'corporate',
  'industrial',
  'elegant',
]);

export const DEFAULT_LAYOUT_CONFIG = Object.freeze({
  headerStyle: 'split', // split | minimal | banner | technical | centered
  footerStyle: 'standard', // standard | minimal | detailed
  typography: 'clean', // clean | compact | editorial
  tableStyle: 'striped', // striped | clean | grid
  customerLayout: 'two_column', // two_column | stacked | boxed
  totalsLayout: 'boxed', // boxed | inline | minimal
  borderStyle: 'subtle', // subtle | none | crisp
  logoPosition: 'left', // left | right | center
  showPageNumbers: true,
});

export const DEFAULT_VISIBILITY_CONFIG = Object.freeze({
  showLogo: true,
  showCompanyAddress: true,
  showCustomerAddress: true,
  showCustomerGstin: true,
  showQuotationNumber: true,
  showIssueDate: true,
  showValidUntil: true,
  showLeadReference: true,
  showItemDescriptions: true,
  showQuantityUnit: true,
  showUnitPrice: true,
  showDiscount: true,
  showTax: true,
  showSubtotal: true,
  showGrandTotal: true,
  showNotes: true,
  showTerms: true,
  showSignatureArea: false,
  signatoryName: '',
  signatoryTitle: 'Authorized Signatory',
});

export const BUILT_IN_TEMPLATES = Object.freeze([
  {
    name: 'Professional Classic',
    description: 'Balanced B2B quotation layout with structured customer card and shaded totals.',
    category: 'CLASSIC',
    layoutKey: 'classic',
    primaryColor: '#0f172a',
    isDefault: true,
    layoutConfig: {
      ...DEFAULT_LAYOUT_CONFIG,
      headerStyle: 'split',
      tableStyle: 'striped',
      totalsLayout: 'boxed',
    },
    visibilityConfig: { ...DEFAULT_VISIBILITY_CONFIG },
  },
  {
    name: 'Modern Minimal',
    description: 'Airy minimalist design with generous whitespace, borderless header, and clean lines.',
    category: 'MODERN_MINIMAL',
    layoutKey: 'modern_minimal',
    primaryColor: '#18181b',
    isDefault: false,
    layoutConfig: {
      ...DEFAULT_LAYOUT_CONFIG,
      headerStyle: 'minimal',
      tableStyle: 'clean',
      customerLayout: 'stacked',
      totalsLayout: 'inline',
      borderStyle: 'none',
    },
    visibilityConfig: { ...DEFAULT_VISIBILITY_CONFIG, showLeadReference: false },
  },
  {
    name: 'Corporate',
    description: 'Bold dark header banner and crisp bordered tables suited for enterprise B2B offers.',
    category: 'CORPORATE',
    layoutKey: 'corporate',
    primaryColor: '#1e293b',
    isDefault: false,
    layoutConfig: {
      ...DEFAULT_LAYOUT_CONFIG,
      headerStyle: 'banner',
      tableStyle: 'grid',
      customerLayout: 'boxed',
      totalsLayout: 'boxed',
      borderStyle: 'crisp',
    },
    visibilityConfig: { ...DEFAULT_VISIBILITY_CONFIG, showSignatureArea: true },
  },
  {
    name: 'Industrial / Manufacturing',
    description: 'Technical specification layout highlighting SKUs, part descriptions, and signatory.',
    category: 'INDUSTRIAL',
    layoutKey: 'industrial',
    primaryColor: '#0f172a',
    isDefault: false,
    layoutConfig: {
      ...DEFAULT_LAYOUT_CONFIG,
      headerStyle: 'technical',
      tableStyle: 'grid',
      customerLayout: 'boxed',
      totalsLayout: 'boxed',
      borderStyle: 'crisp',
      footerStyle: 'detailed',
    },
    visibilityConfig: {
      ...DEFAULT_VISIBILITY_CONFIG,
      showLeadReference: true,
      showSignatureArea: true,
      signatoryTitle: 'Plant / Sales Head',
    },
  },
  {
    name: 'Elegant',
    description: 'Refined editorial header with centered branding and understated summary rules.',
    category: 'ELEGANT',
    layoutKey: 'elegant',
    primaryColor: '#27272a',
    isDefault: false,
    layoutConfig: {
      ...DEFAULT_LAYOUT_CONFIG,
      headerStyle: 'centered',
      typography: 'editorial',
      tableStyle: 'clean',
      totalsLayout: 'minimal',
      logoPosition: 'center',
    },
    visibilityConfig: {
      ...DEFAULT_VISIBILITY_CONFIG,
      showSignatureArea: true,
    },
  },
]);

export const SAMPLE_PREVIEW_QUOTATION = Object.freeze({
  quotation: {
    quotationNumber: 'QUO-2026-0001',
    title: 'Precision Machining & Assembly Supply',
    status: 'DRAFT',
    currency: 'INR',
    issueDate: new Date('2026-12-17T00:00:00Z'),
    validUntil: new Date('2027-01-01T00:00:00Z'),
    customerNameSnapshot: 'ABC Manufacturing Pvt Ltd',
    customerEmailSnapshot: 'procurement@abcmfg.example',
    customerPhoneSnapshot: '+91 98765 43210',
    customerAddressSnapshot: 'Plot 14, MIDC Industrial Area, Pune 411019',
    subtotal: '62000.00',
    discountType: 'PERCENTAGE',
    discountValue: '5.00',
    discountAmount: '3100.00',
    taxAmount: '10602.00',
    grandTotal: '69502.00',
    notes: 'Delivery within 10 business days of confirmed purchase order.',
    termsAndConditions: '1. Prices are ex-works.\n2. 50% advance, 50% prior to dispatch.',
    lead: { title: 'Q4 CNC Valve Requirement' },
  },
  items: [
    {
      itemType: 'PRODUCT',
      name: 'SS316L High-Pressure Control Valve',
      sku: 'VLV-316L-50',
      description: 'Precision CNC-machined industrial valve with pneumatic actuator.',
      quantity: '4',
      unit: 'pcs',
      unitPrice: '12500.00',
      discountType: 'NONE',
      discountValue: '0.00',
      discountAmount: '0.00',
      taxRate: '18.00',
      taxAmount: '9000.00',
      lineSubtotal: '50000.00',
      lineTotal: '59000.00',
    },
    {
      itemType: 'SERVICE',
      name: 'On-Site Commissioning & Calibration',
      sku: 'SRV-CAL-01',
      description: 'Hydrostatic pressure test and operator handover.',
      quantity: '1',
      unit: 'lot',
      unitPrice: '12000.00',
      discountType: 'NONE',
      discountValue: '0.00',
      discountAmount: '0.00',
      taxRate: '18.00',
      taxAmount: '2160.00',
      lineSubtotal: '12000.00',
      lineTotal: '14160.00',
    },
  ],
});

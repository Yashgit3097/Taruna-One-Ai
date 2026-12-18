export const INDUSTRY_KEYS = Object.freeze([
  'IT_SERVICES',
  'SOFTWARE_PRODUCTS',
  'MANUFACTURING',
  'TRADING',
  'DISTRIBUTION',
  'REAL_ESTATE',
  'CONSULTANCY',
  'EDUCATION',
  'HEALTHCARE',
  'OTHER',
]);

export const CUSTOM_FIELD_TYPES = Object.freeze([
  'TEXT',
  'TEXTAREA',
  'NUMBER',
  'CURRENCY',
  'EMAIL',
  'PHONE',
  'URL',
  'DATE',
  'DATETIME',
  'BOOLEAN',
  'SELECT',
  'MULTI_SELECT',
  'CHECKBOX',
  'RADIO',
]);

export const DEFAULT_TERMINOLOGY = Object.freeze({
  contactLabel: 'Contact',
  contactsLabel: 'Contacts',
  leadLabel: 'Lead',
  leadsLabel: 'Leads',
  followUpLabel: 'Follow-up',
  followUpsLabel: 'Follow-ups',
});

export const PRICING_MODELS = Object.freeze([
  'FIXED',
  'PER_UNIT',
  'PER_HOUR',
  'PER_DAY',
  'PER_MONTH',
  'PER_YEAR',
  'PER_USER',
  'PER_USER_PER_YEAR',
  'PER_MILESTONE',
  'PERCENTAGE',
  'CUSTOM',
]);

export const DEFAULT_PRICING_CONFIG = Object.freeze({
  enabledModels: [
    'FIXED',
    'PER_UNIT',
    'PER_HOUR',
    'PER_DAY',
    'PER_MONTH',
    'PER_YEAR',
    'PER_USER',
    'PER_USER_PER_YEAR',
    'PER_MILESTONE',
    'PERCENTAGE',
  ],
  defaultModel: 'PER_UNIT',
  customUnits: [],
  allowCustomModel: true,
});

export const DEFAULT_LEAD_STAGES = Object.freeze([
  { stageKey: 'NEW', label: 'New', displayOrder: 0, colour: '#475569', isDefault: true, isClosed: false, outcome: 'OPEN' },
  { stageKey: 'CONTACTED', label: 'Contacted', displayOrder: 1, colour: '#334155', isDefault: false, isClosed: false, outcome: 'OPEN' },
  { stageKey: 'QUALIFIED', label: 'Qualified', displayOrder: 2, colour: '#1e293b', isDefault: false, isClosed: false, outcome: 'OPEN' },
  { stageKey: 'PROPOSAL', label: 'Proposal', displayOrder: 3, colour: '#0f172a', isDefault: false, isClosed: false, outcome: 'OPEN' },
  { stageKey: 'NEGOTIATION', label: 'Negotiation', displayOrder: 4, colour: '#b45309', isDefault: false, isClosed: false, outcome: 'OPEN' },
  { stageKey: 'WON', label: 'Won', displayOrder: 5, colour: '#15803d', isDefault: false, isClosed: true, outcome: 'WON' },
  { stageKey: 'LOST', label: 'Lost', displayOrder: 6, colour: '#b91c1c', isDefault: false, isClosed: true, outcome: 'LOST' },
]);

export const DEFAULT_ACTIVITY_TYPES = Object.freeze([
  { activityKey: 'CALL', label: 'Phone Call', defaultDuration: 15, icon: 'Phone', colour: '#0f172a', displayOrder: 0 },
  { activityKey: 'MEETING', label: 'Client Meeting', defaultDuration: 45, icon: 'Users', colour: '#1e293b', displayOrder: 1 },
  { activityKey: 'FOLLOW_UP', label: 'Follow-up', defaultDuration: 15, icon: 'Clock', colour: '#334155', displayOrder: 2 },
  { activityKey: 'EMAIL', label: 'Email Follow-up', defaultDuration: 10, icon: 'Mail', colour: '#475569', displayOrder: 3 },
]);

function field(fieldKey, label, fieldType, opts = {}) {
  return {
    fieldKey,
    label,
    fieldType,
    description: opts.description || '',
    options: (opts.options || []).map((o) =>
      typeof o === 'string' ? { value: o, label: o } : o
    ),
    validationRules: opts.validationRules || {},
    required: Boolean(opts.required),
    searchable: opts.searchable !== false,
    filterable: Boolean(opts.filterable),
    visibleInList: Boolean(opts.visibleInList),
    visibleInDetails: opts.visibleInDetails !== false,
    visibleInForm: opts.visibleInForm !== false,
    defaultValue: opts.defaultValue ?? null,
    displayOrder: opts.displayOrder ?? 0,
  };
}

export const INDUSTRY_STARTER_PROFILES = Object.freeze({
  IT_SERVICES: {
    industryKey: 'IT_SERVICES',
    title: 'IT Services & Software',
    description: 'Custom software, web/mobile development, cloud, and AMC support teams.',
    terminology: { ...DEFAULT_TERMINOLOGY, contactLabel: 'Client', contactsLabel: 'Clients', leadLabel: 'Opportunity', leadsLabel: 'Opportunities' },
    contactFields: [
      field('software_requirement', 'Software Requirement', 'MULTI_SELECT', { options: ['Web App', 'Mobile App', 'CRM / ERP', 'Cloud Migration', 'AI Automation'], filterable: true, visibleInList: true, displayOrder: 0 }),
      field('technology_stack', 'Technology Preference', 'MULTI_SELECT', { options: ['React / Node.js', 'Python / AI', 'Java / Spring', '.NET', 'AWS / GCP'], filterable: true, displayOrder: 1 }),
      field('contract_type', 'Contract Type', 'SELECT', { options: ['FIXED_PRICE', 'TIME_AND_MATERIAL', 'RETAINER', 'ANNUAL_AMC'], filterable: true, visibleInList: true, displayOrder: 2 }),
      field('amc_status', 'AMC Active', 'BOOLEAN', { filterable: true, displayOrder: 3 }),
      field('renewal_date', 'AMC / Contract Renewal Date', 'DATE', { filterable: true, displayOrder: 4 }),
    ],
    leadFields: [
      field('project_type', 'Project Type', 'SELECT', { options: ['New Build', 'Modernization', 'Staff Augmentation', 'AMC Support'], filterable: true, visibleInList: true, displayOrder: 0 }),
      field('estimated_budget', 'Estimated Budget', 'CURRENCY', { filterable: true, visibleInList: true, displayOrder: 1 }),
      field('hosting_requirement', 'Hosting / Deployment', 'TEXT', { displayOrder: 2 }),
    ],
    quotationFields: [
      field('project_timeline', 'Estimated Project Timeline', 'TEXT', { displayOrder: 0 }),
      field('deployment_model', 'Deployment Model', 'SELECT', { options: ['Cloud', 'On-Premise', 'Hybrid'], filterable: true, displayOrder: 1 }),
      field('amc_included', 'AMC Included', 'BOOLEAN', { displayOrder: 2 }),
      field('warranty_months', 'Support / Warranty (Months)', 'NUMBER', { displayOrder: 3 }),
    ],
    leadStages: [
      { stageKey: 'NEW', label: 'New Inquiry', displayOrder: 0, colour: '#475569', isDefault: true, isClosed: false, outcome: 'OPEN' },
      { stageKey: 'CONTACTED', label: 'Requirement Discussion', displayOrder: 1, colour: '#334155', isDefault: false, isClosed: false, outcome: 'OPEN' },
      { stageKey: 'QUALIFIED', label: 'Technical Discussion', displayOrder: 2, colour: '#1e293b', isDefault: false, isClosed: false, outcome: 'OPEN' },
      { stageKey: 'PROPOSAL', label: 'Proposal Sent', displayOrder: 3, colour: '#0f172a', isDefault: false, isClosed: false, outcome: 'OPEN' },
      { stageKey: 'NEGOTIATION', label: 'Negotiation', displayOrder: 4, colour: '#b45309', isDefault: false, isClosed: false, outcome: 'OPEN' },
      { stageKey: 'WON', label: 'Won', displayOrder: 5, colour: '#15803d', isDefault: false, isClosed: true, outcome: 'WON' },
      { stageKey: 'LOST', label: 'Lost', displayOrder: 6, colour: '#b91c1c', isDefault: false, isClosed: true, outcome: 'LOST' },
    ],
    activityTypes: [
      { activityKey: 'REQUIREMENT_CALL', label: 'Requirement Call', defaultDuration: 30, icon: 'Phone', colour: '#0f172a', displayOrder: 0 },
      { activityKey: 'PRODUCT_DEMO', label: 'Product Demo', defaultDuration: 45, icon: 'Monitor', colour: '#1e293b', displayOrder: 1 },
      { activityKey: 'TECH_DISCUSSION', label: 'Technical Discussion', defaultDuration: 60, icon: 'Code', colour: '#334155', displayOrder: 2 },
      { activityKey: 'PROPOSAL_FOLLOW_UP', label: 'Proposal Follow-up', defaultDuration: 15, icon: 'Clock', colour: '#475569', displayOrder: 3 },
      { activityKey: 'AMC_RENEWAL', label: 'AMC Renewal Call', defaultDuration: 20, icon: 'RefreshCw', colour: '#0f172a', displayOrder: 4 },
    ],
    aiContext: 'IT services workspace handling custom software projects, retainers, and Annual Maintenance Contracts (AMC). Track renewal dates, tech stack, and project budgets.',
  },

  MANUFACTURING: {
    industryKey: 'MANUFACTURING',
    title: 'Manufacturing & Industrial',
    description: 'Industrial suppliers, OEMs, machining units, and B2B component manufacturers.',
    terminology: { ...DEFAULT_TERMINOLOGY, contactLabel: 'Buyer', contactsLabel: 'Buyers', leadLabel: 'Enquiry', leadsLabel: 'Enquiries' },
    contactFields: [
      field('industry_segment', 'Industry Segment', 'TEXT', { filterable: true, visibleInList: true, displayOrder: 0 }),
      field('buyer_designation', 'Buyer Designation', 'TEXT', { displayOrder: 1 }),
      field('product_category', 'Required Product Category', 'SELECT', { options: ['Valves & Fittings', 'CNC Components', 'Sheet Metal', 'Electrical Panels', 'Packaging', 'Other'], filterable: true, visibleInList: true, displayOrder: 2 }),
      field('material_preference', 'Material Preference', 'TEXT', { displayOrder: 3 }),
      field('monthly_requirement', 'Estimated Monthly Units', 'NUMBER', { filterable: true, displayOrder: 4 }),
      field('preferred_communication', 'Preferred Communication', 'RADIO', { options: ['Phone', 'Email', 'WhatsApp', 'In-Person'], displayOrder: 5 }),
    ],
    leadFields: [
      field('technical_specifications', 'Technical Specifications', 'TEXTAREA', { displayOrder: 0 }),
      field('monthly_quantity', 'Monthly Order Quantity', 'NUMBER', { filterable: true, visibleInList: true, displayOrder: 1 }),
      field('sample_required', 'Sample Required', 'BOOLEAN', { filterable: true, displayOrder: 2 }),
    ],
    quotationFields: [
      field('delivery_terms', 'Delivery / Incoterms', 'SELECT', { options: ['Ex-Works', 'FOB', 'CIF', 'Door Delivery'], filterable: true, displayOrder: 0 }),
      field('lead_time_days', 'Production Lead Time (Days)', 'NUMBER', { displayOrder: 1 }),
      field('inspection_standard', 'Inspection / Quality Standard', 'TEXT', { displayOrder: 2 }),
      field('packaging_type', 'Packaging Type', 'TEXT', { displayOrder: 3 }),
    ],
    leadStages: [
      { stageKey: 'NEW', label: 'New Enquiry', displayOrder: 0, colour: '#475569', isDefault: true, isClosed: false, outcome: 'OPEN' },
      { stageKey: 'CONTACTED', label: 'Requirement Review', displayOrder: 1, colour: '#334155', isDefault: false, isClosed: false, outcome: 'OPEN' },
      { stageKey: 'QUALIFIED', label: 'Specification Discussion', displayOrder: 2, colour: '#1e293b', isDefault: false, isClosed: false, outcome: 'OPEN' },
      { stageKey: 'PROPOSAL', label: 'Quotation Sent', displayOrder: 3, colour: '#0f172a', isDefault: false, isClosed: false, outcome: 'OPEN' },
      { stageKey: 'NEGOTIATION', label: 'Commercial Negotiation', displayOrder: 4, colour: '#b45309', isDefault: false, isClosed: false, outcome: 'OPEN' },
      { stageKey: 'WON', label: 'Won', displayOrder: 5, colour: '#15803d', isDefault: false, isClosed: true, outcome: 'WON' },
      { stageKey: 'LOST', label: 'Lost', displayOrder: 6, colour: '#b91c1c', isDefault: false, isClosed: true, outcome: 'LOST' },
    ],
    activityTypes: [
      { activityKey: 'REQUIREMENT_MEETING', label: 'Requirement Discussion', defaultDuration: 30, icon: 'Users', colour: '#0f172a', displayOrder: 0 },
      { activityKey: 'SPEC_MEETING', label: 'Technical Spec Meeting', defaultDuration: 45, icon: 'Wrench', colour: '#1e293b', displayOrder: 1 },
      { activityKey: 'SAMPLE_DISCUSSION', label: 'Sample Review', defaultDuration: 30, icon: 'Package', colour: '#334155', displayOrder: 2 },
      { activityKey: 'QUOTATION_FOLLOW_UP', label: 'Quotation Follow-up', defaultDuration: 15, icon: 'FileText', colour: '#475569', displayOrder: 3 },
    ],
    aiContext: 'Manufacturing & industrial B2B workspace tracking buyer specifications, material preferences, monthly unit volumes, sample reviews, and commercial quotations.',
  },

  REAL_ESTATE: {
    industryKey: 'REAL_ESTATE',
    title: 'Real Estate & Property',
    description: 'Residential/commercial brokers, developers, and property advisory teams.',
    terminology: { ...DEFAULT_TERMINOLOGY, contactLabel: 'Buyer', contactsLabel: 'Buyers', leadLabel: 'Enquiry', leadsLabel: 'Enquiries' },
    contactFields: [
      field('preferred_location', 'Preferred Location', 'TEXT', { filterable: true, visibleInList: true, displayOrder: 0 }),
      field('property_type', 'Property Type', 'SELECT', { options: ['Apartment', 'Villa', 'Commercial Office', 'Industrial Plot', 'Retail'], filterable: true, visibleInList: true, displayOrder: 1 }),
      field('transaction_type', 'Purchase / Rental', 'RADIO', { options: ['Buy', 'Rent', 'Lease'], filterable: true, displayOrder: 2 }),
      field('budget', 'Budget', 'CURRENCY', { filterable: true, visibleInList: true, displayOrder: 3 }),
      field('possession_timeline', 'Expected Possession Timeline', 'TEXT', { displayOrder: 4 }),
    ],
    leadFields: [
      field('site_visit_status', 'Site Visit Status', 'SELECT', { options: ['Not Scheduled', 'Scheduled', 'Completed', 'Rescheduled'], filterable: true, visibleInList: true, displayOrder: 0 }),
      field('preferred_area_sqft', 'Preferred Area (Sq. Ft.)', 'NUMBER', { displayOrder: 1 }),
    ],
    quotationFields: [
      field('rera_number', 'RERA Registration Number', 'TEXT', { displayOrder: 0 }),
      field('possession_date', 'Expected Possession Date', 'DATE', { displayOrder: 1 }),
      field('payment_plan', 'Payment Plan', 'SELECT', { options: ['Construction-Linked', 'Down Payment', 'Flexi Plan'], displayOrder: 2 }),
    ],
    leadStages: [
      { stageKey: 'NEW', label: 'New Enquiry', displayOrder: 0, colour: '#475569', isDefault: true, isClosed: false, outcome: 'OPEN' },
      { stageKey: 'CONTACTED', label: 'Requirement Captured', displayOrder: 1, colour: '#334155', isDefault: false, isClosed: false, outcome: 'OPEN' },
      { stageKey: 'QUALIFIED', label: 'Site Visit', displayOrder: 2, colour: '#1e293b', isDefault: false, isClosed: false, outcome: 'OPEN' },
      { stageKey: 'PROPOSAL', label: 'Offer / Shortlisted', displayOrder: 3, colour: '#0f172a', isDefault: false, isClosed: false, outcome: 'OPEN' },
      { stageKey: 'NEGOTIATION', label: 'Price Negotiation', displayOrder: 4, colour: '#b45309', isDefault: false, isClosed: false, outcome: 'OPEN' },
      { stageKey: 'WON', label: 'Closed Won', displayOrder: 5, colour: '#15803d', isDefault: false, isClosed: true, outcome: 'WON' },
      { stageKey: 'LOST', label: 'Lost', displayOrder: 6, colour: '#b91c1c', isDefault: false, isClosed: true, outcome: 'LOST' },
    ],
    activityTypes: [
      { activityKey: 'INITIAL_CALL', label: 'Initial Call', defaultDuration: 15, icon: 'Phone', colour: '#0f172a', displayOrder: 0 },
      { activityKey: 'SITE_VISIT', label: 'Site Visit', defaultDuration: 60, icon: 'MapPin', colour: '#1e293b', displayOrder: 1 },
      { activityKey: 'PROPERTY_DISCUSSION', label: 'Property Discussion', defaultDuration: 30, icon: 'Home', colour: '#334155', displayOrder: 2 },
    ],
    aiContext: 'Real estate workspace managing property buyers, location preferences, budgets, site visits, and price negotiations.',
  },

  CONSULTANCY: {
    industryKey: 'CONSULTANCY',
    title: 'Consultancy & Professional Services',
    description: 'Management, legal, financial, HR, or strategy advisory firms.',
    terminology: { ...DEFAULT_TERMINOLOGY, contactLabel: 'Client', contactsLabel: 'Clients', leadLabel: 'Engagement', leadsLabel: 'Engagements' },
    contactFields: [
      field('consulting_domain', 'Consulting Domain', 'SELECT', { options: ['Strategy', 'Finance & Tax', 'Legal', 'HR & Talent', 'Operations', 'Digital'], filterable: true, visibleInList: true, displayOrder: 0 }),
      field('engagement_type', 'Engagement Type', 'SELECT', { options: ['Hourly', 'Monthly Retainer', 'Fixed Scope'], filterable: true, visibleInList: true, displayOrder: 1 }),
      field('expected_budget', 'Expected Budget', 'CURRENCY', { filterable: true, displayOrder: 2 }),
    ],
    leadFields: [
      field('business_requirement', 'Business Requirement', 'TEXTAREA', { displayOrder: 0 }),
      field('estimated_duration', 'Estimated Duration', 'TEXT', { displayOrder: 1 }),
      field('decision_timeline', 'Decision Timeline', 'TEXT', { displayOrder: 2 }),
    ],
    quotationFields: [
      field('engagement_duration', 'Engagement Duration', 'TEXT', { displayOrder: 0 }),
      field('retainer_cycle', 'Billing / Retainer Cycle', 'SELECT', { options: ['Milestone', 'Monthly', 'Quarterly', 'One-Time'], displayOrder: 1 }),
      field('deliverables_summary', 'Key Deliverables Summary', 'TEXTAREA', { displayOrder: 2 }),
    ],
    leadStages: DEFAULT_LEAD_STAGES,
    activityTypes: [
      { activityKey: 'DISCOVERY_CALL', label: 'Discovery Call', defaultDuration: 30, icon: 'Phone', colour: '#0f172a', displayOrder: 0 },
      { activityKey: 'CONSULTATION', label: 'Consultation Session', defaultDuration: 60, icon: 'Users', colour: '#1e293b', displayOrder: 1 },
      { activityKey: 'PROPOSAL_FOLLOW_UP', label: 'Proposal Follow-up', defaultDuration: 15, icon: 'Clock', colour: '#334155', displayOrder: 2 },
    ],
    aiContext: 'Consultancy workspace managing client discovery, advisory retainers, engagement scope, and proposal follow-ups.',
  },

  OTHER: {
    industryKey: 'OTHER',
    title: 'Other / Custom Business',
    description: 'Flexible starter CRM ready for your custom fields and sales workflow.',
    terminology: { ...DEFAULT_TERMINOLOGY },
    pricingConfig: { ...DEFAULT_PRICING_CONFIG },
    contactFields: [],
    leadFields: [],
    quotationFields: [],
    leadStages: DEFAULT_LEAD_STAGES,
    activityTypes: DEFAULT_ACTIVITY_TYPES,
    aiContext: 'General B2B CRM workspace.',
  },
});

export function getStarterProfile(industryKey) {
  const profile = INDUSTRY_STARTER_PROFILES[industryKey] || INDUSTRY_STARTER_PROFILES.OTHER;
  if (profile.pricingConfig) return profile;
  const byIndustry = {
    IT_SERVICES: {
      ...DEFAULT_PRICING_CONFIG,
      defaultModel: 'FIXED',
      enabledModels: ['FIXED', 'PER_USER', 'PER_USER_PER_YEAR', 'PER_YEAR', 'PER_MONTH', 'PER_HOUR', 'PER_DAY', 'PER_MILESTONE'],
    },
    SOFTWARE_PRODUCTS: {
      ...DEFAULT_PRICING_CONFIG,
      defaultModel: 'PER_USER_PER_YEAR',
      enabledModels: ['PER_USER_PER_YEAR', 'PER_USER', 'PER_YEAR', 'PER_MONTH', 'FIXED'],
    },
    MANUFACTURING: {
      ...DEFAULT_PRICING_CONFIG,
      defaultModel: 'PER_UNIT',
      enabledModels: ['PER_UNIT', 'FIXED', 'PER_DAY', 'PER_MILESTONE'],
    },
    CONSULTANCY: {
      ...DEFAULT_PRICING_CONFIG,
      defaultModel: 'PER_DAY',
      enabledModels: ['FIXED', 'PER_HOUR', 'PER_DAY', 'PER_MONTH', 'PER_MILESTONE', 'PERCENTAGE'],
    },
    REAL_ESTATE: {
      ...DEFAULT_PRICING_CONFIG,
      defaultModel: 'FIXED',
      enabledModels: ['FIXED', 'PER_UNIT', 'PERCENTAGE', 'PER_MILESTONE'],
    },
  };
  return {
    ...profile,
    pricingConfig: byIndustry[profile.industryKey] || { ...DEFAULT_PRICING_CONFIG },
  };
}

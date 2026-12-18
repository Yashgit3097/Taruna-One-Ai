import { daysAgo, daysFromNow, isoDateOnly } from './seedHelpers.js';

export const DEMO_WORKSPACES = [
  {
    slug: 'demo-it-services',
    name: 'Demo Apex Technologies',
    industryKey: 'IT_SERVICES',
    businessType: 'Custom Software & Cloud Consulting',
    businessDescription:
      'Fictional IT services company providing web apps, mobile apps, CRM systems, cloud hosting, software subscriptions, and annual maintenance contracts.',
    productsOrServices:
      'CRM Development, Web Application Development, Mobile Application Development, Cloud Hosting, Software Subscription, Annual Maintenance Contract, Technical Consulting',
    currency: 'INR',
    timezone: 'Asia/Kolkata',
    gstin: '27AABCD1234E1Z5',
    email: 'hello@apex-tech-demo.test',
    phone: '+91-22-4001-9000',
    address: 'Tower B, Cyber Park, Baner, Pune 411045',
    companies: [
      { company: 'BrightPath Digital', first: 'Rohan', last: 'Kulkarni', title: 'VP Engineering', city: 'Pune', state: 'Maharashtra' },
      { company: 'Nova Retail Systems', first: 'Ananya', last: 'Desai', title: 'Head of IT', city: 'Mumbai', state: 'Maharashtra' },
      { company: 'GreenField Logistics', first: 'Vikram', last: 'Nair', title: 'CTO', city: 'Bengaluru', state: 'Karnataka' },
      { company: 'Vertex Education', first: 'Meera', last: 'Iyer', title: 'Director Digital', city: 'Chennai', state: 'Tamil Nadu' },
      { company: 'Orbit Healthcare', first: 'Siddharth', last: 'Joshi', title: 'CIO', city: 'Hyderabad', state: 'Telangana' },
      { company: 'CloudScale FinTech', first: 'Priya', last: 'Menon', title: 'Product Lead', city: 'Bengaluru', state: 'Karnataka' },
      { company: 'SwiftCart Commerce', first: 'Arjun', last: 'Kapoor', title: 'Founder', city: 'Gurugram', state: 'Haryana' },
      { company: 'BlueWave Media', first: 'Neha', last: 'Sharma', title: 'Operations Head', city: 'Noida', state: 'Uttar Pradesh' },
      { company: 'Zenith Pharma', first: 'Karan', last: 'Patel', title: 'IT Manager', city: 'Ahmedabad', state: 'Gujarat' },
      { company: 'FinEdge Advisory', first: 'Divya', last: 'Rao', title: 'Managing Partner', city: 'Mumbai', state: 'Maharashtra' },
      { company: 'Pulse Fitness Labs', first: 'Kabir', last: 'Malhotra', title: 'Co-Founder', city: 'Delhi', state: 'Delhi' },
      { company: 'Skyline Travel Tech', first: 'Sneha', last: 'Bhat', title: 'Tech Architect', city: 'Bengaluru', state: 'Karnataka' },
      { company: 'AgriSmart Solutions', first: 'Manish', last: 'Verma', title: 'Director', city: 'Indore', state: 'Madhya Pradesh' },
      { company: 'MetroPay Systems', first: 'Pooja', last: 'Agarwal', title: 'Engineering Lead', city: 'Jaipur', state: 'Rajasthan' },
      { company: 'CoreGrid Energy', first: 'Nikhil', last: 'Sinha', title: 'Head of Digital', city: 'Kolkata', state: 'West Bengal' },
      { company: 'Vanguard Security', first: 'Tarun', last: 'Chawla', title: 'CISO', city: 'Pune', state: 'Maharashtra' },
      { company: 'ClearView Analytics', first: 'Ritika', last: 'Saxena', title: 'VP Product', city: 'Noida', state: 'Uttar Pradesh' },
      { company: 'EduSpark Learning', first: 'Harsh', last: 'Gupta', title: 'CEO', city: 'Bengaluru', state: 'Karnataka' },
      { company: 'MedLink Diagnostics', first: 'Aditi', last: 'Bansal', title: 'IT Coordinator', city: 'Chandigarh', state: 'Chandigarh' },
      { company: 'NextGen Mobility', first: 'Deepak', last: 'Shetty', title: 'Platform Lead', city: 'Mangaluru', state: 'Karnataka' },
    ],
    buildContactCustomFields(idx) {
      const reqs = [['Web App', 'CRM / ERP'], ['Mobile App'], ['Cloud Migration', 'AI Automation'], ['Web App', 'Mobile App']];
      const stacks = [['React / Node.js'], ['Python / AI', 'AWS / GCP'], ['Java / Spring'], ['React / Node.js', 'AWS / GCP']];
      const contracts = ['FIXED_PRICE', 'TIME_AND_MATERIAL', 'RETAINER', 'ANNUAL_AMC'];
      return {
        software_requirement: reqs[idx % reqs.length],
        technology_stack: stacks[idx % stacks.length],
        contract_type: contracts[idx % contracts.length],
        amc_status: idx % 3 === 0,
        renewal_date: isoDateOnly(daysFromNow(15 + idx * 5)),
      };
    },
    buildLeadCustomFields(idx) {
      const types = ['New Build', 'Modernization', 'Staff Augmentation', 'AMC Support'];
      return {
        project_type: types[idx % types.length],
        estimated_budget: 250000 + (idx % 6) * 150000,
        hosting_requirement: idx % 2 === 0 ? 'AWS Mumbai Region' : 'GCP Asia South',
      };
    },
    buildQuotationCustomFields(idx) {
      const models = ['Cloud', 'On-Premise', 'Hybrid'];
      return {
        project_timeline: `${6 + (idx % 4) * 2} weeks`,
        deployment_model: models[idx % models.length],
        amc_included: idx % 2 === 0,
        warranty_months: 6 + (idx % 3) * 6,
      };
    },
    quotationItemsCatalog: [
      { itemName: 'CRM Web Application Development', description: 'Custom React & Node.js CRM workspace build', pricingModel: 'FIXED', pricingUnit: 'project', quantity: 1, durationValue: 1, unitPrice: 350000, taxRate: 18 },
      { itemName: 'Annual Cloud Hosting (AWS)', description: 'Managed production cluster and backups', pricingModel: 'PER_YEAR', pricingUnit: 'year', quantity: 1, durationValue: 1, unitPrice: 96000, taxRate: 18 },
      { itemName: 'Per-User SaaS License', description: 'Enterprise workspace user seats', pricingModel: 'PER_USER_PER_YEAR', pricingUnit: 'user/year', quantity: 25, durationValue: 1, unitPrice: 4800, taxRate: 18 },
      { itemName: 'Annual Maintenance Contract (AMC)', description: 'SLA support, patches, and monitoring', pricingModel: 'PER_YEAR', pricingUnit: 'year', quantity: 1, durationValue: 1, unitPrice: 120000, taxRate: 18 },
      { itemName: 'Technical Architecture Consulting', description: 'Senior solution architect advisory', pricingModel: 'PER_DAY', pricingUnit: 'day', quantity: 5, durationValue: 1, unitPrice: 18000, taxRate: 18 },
    ],
  },

  {
    slug: 'demo-manufacturing',
    name: 'Demo Precision Manufacturing',
    industryKey: 'MANUFACTURING',
    businessType: 'Industrial Components & Custom Fabrication',
    businessDescription:
      'Fictional industrial manufacturing supplier producing CNC components, steel assemblies, valves, and custom fabrication services.',
    productsOrServices:
      'CNC Machined Components, Steel Assemblies, Custom Sheet Metal Fabrication, Industrial Valves & Fittings, Tooling & Inspection',
    currency: 'INR',
    timezone: 'Asia/Kolkata',
    gstin: '24AAACP5678F1Z2',
    email: 'sales@precision-mfg-demo.test',
    phone: '+91-265-233-4500',
    address: 'Plot 42, GIDC Industrial Estate, Vadodara 390010',
    companies: [
      { company: 'Precision Auto Parts', first: 'Suresh', last: 'Patel', title: 'Procurement Head', city: 'Vadodara', state: 'Gujarat' },
      { company: 'Sunrise Industrial Works', first: 'Rajesh', last: 'Tiwari', title: 'Plant Manager', city: 'Pune', state: 'Maharashtra' },
      { company: 'Metro Fabrication', first: 'Amit', last: 'Deshmukh', title: 'Director', city: 'Nashik', state: 'Maharashtra' },
      { company: 'Apex Machine Components', first: 'Kavita', last: 'Jain', title: 'Purchase Lead', city: 'Coimbatore', state: 'Tamil Nadu' },
      { company: 'Sterling Engineering', first: 'Prakash', last: 'Rao', title: 'VP Operations', city: 'Chennai', state: 'Tamil Nadu' },
      { company: 'Bharat Heavy Valves', first: 'Mahesh', last: 'Solanki', title: 'Chief Buyer', city: 'Rajkot', state: 'Gujarat' },
      { company: 'Titan Steel Assemblies', first: 'Gaurav', last: 'Chaudhary', title: 'Supply Chain Head', city: 'Faridabad', state: 'Haryana' },
      { company: 'Omega Hydraulics', first: 'Deepa', last: 'Krishnan', title: 'Quality Lead', city: 'Bengaluru', state: 'Karnataka' },
      { company: 'Indus Tooling Co', first: 'Sanjay', last: 'Mishra', title: 'Partner', city: 'Ludhiana', state: 'Punjab' },
      { company: 'Vortex Pumps Ltd', first: 'Anil', last: 'Kamble', title: 'Procurement Manager', city: 'Kolhapur', state: 'Maharashtra' },
      { company: 'Delta Switchgear', first: 'Ritu', last: 'Chopra', title: 'Vendor Manager', city: 'Noida', state: 'Uttar Pradesh' },
      { company: 'Kaveri Castings', first: 'Venkat', last: 'Subramanian', title: 'Director', city: 'Hosur', state: 'Tamil Nadu' },
      { company: 'Shakti Packaging Systems', first: 'Nitin', last: 'Gokhale', title: 'Plant Head', city: 'Aurangabad', state: 'Maharashtra' },
      { company: 'Prime Bearings India', first: 'Alok', last: 'Bhattacharya', title: 'Buyer', city: 'Jamshedpur', state: 'Jharkhand' },
      { company: 'Excel Sheet Metal', first: 'Farhan', last: 'Qureshi', title: 'Owner', city: 'Surat', state: 'Gujarat' },
      { company: 'Monarch Turbines', first: 'Shilpa', last: 'Kulkarni', title: 'Sourcing Lead', city: 'Hyderabad', state: 'Telangana' },
      { company: 'Global Boiler Works', first: 'Ramesh', last: 'Yadav', title: 'Engineering Buyer', city: 'Bhopal', state: 'Madhya Pradesh' },
      { company: 'Kiran Fasteners', first: 'Bhavna', last: 'Shah', title: 'Director', city: 'Ahmedabad', state: 'Gujarat' },
      { company: 'Nova Robotics Mfg', first: 'Zubin', last: 'Mehta', title: 'Hardware Lead', city: 'Pune', state: 'Maharashtra' },
      { company: 'Surya Solar Frames', first: 'Vivek', last: 'Bhardwaj', title: 'Procurement Lead', city: 'Jaipur', state: 'Rajasthan' },
    ],
    buildContactCustomFields(idx) {
      const cats = ['Valves & Fittings', 'CNC Components', 'Sheet Metal', 'Electrical Panels', 'Packaging'];
      const comms = ['Phone', 'Email', 'WhatsApp', 'In-Person'];
      return {
        industry_segment: idx % 2 === 0 ? 'Automotive OEM' : 'Industrial Machinery',
        buyer_designation: 'Procurement Head',
        product_category: cats[idx % cats.length],
        material_preference: idx % 2 === 0 ? 'SS 316L Stainless Steel' : 'EN24 Alloy Steel',
        monthly_requirement: 500 + (idx % 5) * 250,
        preferred_communication: comms[idx % comms.length],
      };
    },
    buildLeadCustomFields(idx) {
      return {
        technical_specifications: `ISO 2768-mK tolerance, surface finish Ra 0.8um, batch #${idx + 1}`,
        monthly_quantity: 400 + (idx % 6) * 200,
        sample_required: idx % 2 === 0,
      };
    },
    buildQuotationCustomFields(idx) {
      const terms = ['Ex-Works', 'FOB', 'CIF', 'Door Delivery'];
      return {
        delivery_terms: terms[idx % terms.length],
        lead_time_days: 14 + (idx % 4) * 7,
        inspection_standard: 'ISO 9001:2015 Dimensional & Material Cert',
        packaging_type: idx % 2 === 0 ? 'Export Wooden Crate' : 'VCI Rust-Proof Pallet',
      };
    },
    quotationItemsCatalog: [
      { itemName: 'CNC Machined SS-316 Flange', description: 'Precision 5-axis machined flange assembly', pricingModel: 'PER_UNIT', pricingUnit: 'unit', quantity: 250, durationValue: 1, unitPrice: 1450, taxRate: 18 },
      { itemName: 'Custom Sheet Metal Enclosure', description: 'Powder-coated 2mm CRCA fabricated housing', pricingModel: 'FIXED', pricingUnit: 'lot', quantity: 1, durationValue: 1, unitPrice: 185000, taxRate: 18 },
      { itemName: 'Tooling & Die Setup Milestone', description: 'One-time fixture and die engineering milestone', pricingModel: 'PER_MILESTONE', pricingUnit: 'milestone', quantity: 1, durationValue: 1, unitPrice: 95000, taxRate: 18 },
      { itemName: 'Ultrasonic & CMM Inspection Fee', description: 'Third-party dimensional quality certification', pricingModel: 'FIXED', pricingUnit: 'batch', quantity: 1, durationValue: 1, unitPrice: 28000, taxRate: 18 },
    ],
  },

  {
    slug: 'demo-consultancy',
    name: 'Demo Growth Consulting',
    industryKey: 'CONSULTANCY',
    businessType: 'Business Strategy & Operations Advisory',
    businessDescription:
      'Fictional B2B management consultancy offering strategy engagements, process transformation, technology advisory, and monthly retainers.',
    productsOrServices:
      'Business Strategy, Operations Transformation, Technology Advisory, Monthly Executive Retainers, Financial Modeling',
    currency: 'INR',
    timezone: 'Asia/Kolkata',
    gstin: '07AAACG9012H1Z8',
    email: 'advisory@growth-consulting-demo.test',
    phone: '+91-11-4500-7800',
    address: 'Level 9, Connaught Place Business Centre, New Delhi 110001',
    companies: [
      { company: 'Northstar Advisory', first: 'Vikramaditya', last: 'Singh', title: 'Managing Director', city: 'New Delhi', state: 'Delhi' },
      { company: 'BluePeak Enterprises', first: 'Anjali', last: 'Kapoor', title: 'CEO', city: 'Mumbai', state: 'Maharashtra' },
      { company: 'Crestline Business Group', first: 'Devendra', last: 'Malhotra', title: 'Group CFO', city: 'Gurugram', state: 'Haryana' },
      { company: 'Horizon Retail Ventures', first: 'Shreya', last: 'Bose', title: 'COO', city: 'Kolkata', state: 'West Bengal' },
      { company: 'Meridian Logistics', first: 'Pranav', last: 'Nambiar', title: 'VP Strategy', city: 'Kochi', state: 'Kerala' },
      { company: 'Aurelia Hospitality', first: 'Nandini', last: 'Rathore', title: 'Director', city: 'Udaipur', state: 'Rajasthan' },
      { company: 'Summit Pharma Group', first: 'Raghav', last: 'Khandelwal', title: 'Head Transformation', city: 'Hyderabad', state: 'Telangana' },
      { company: 'Beacon Textiles', first: 'Sameer', last: 'Agarwal', title: 'Promoter', city: 'Surat', state: 'Gujarat' },
      { company: 'Veda Wellness Co', first: 'Ishita', last: 'Sen', title: 'Founder', city: 'Bengaluru', state: 'Karnataka' },
      { company: 'Trident Exports', first: 'Kunal', last: 'Khanna', title: 'Partner', city: 'Ludhiana', state: 'Punjab' },
      { company: 'Sterling FinServ', first: 'Maya', last: 'Deshpande', title: 'Risk Head', city: 'Pune', state: 'Maharashtra' },
      { company: 'Crown Foods India', first: 'varun', last: 'Bajaj', title: 'Director Ops', city: 'Noida', state: 'Uttar Pradesh' },
      { company: 'Zenith Infrastructure', first: 'Ashok', last: 'Reddy', title: 'VP Finance', city: 'Hyderabad', state: 'Telangana' },
      { company: 'Lumina Consumer Goods', first: 'Pallavi', last: 'Joshi', title: 'Brand Director', city: 'Mumbai', state: 'Maharashtra' },
      { company: 'Prism Media Networks', first: 'Gautam', last: 'Sethi', title: 'CEO', city: 'New Delhi', state: 'Delhi' },
      { company: 'Harbor Marine Services', first: 'Capt. Arvind', last: 'Pillai', title: 'MD', city: 'Chennai', state: 'Tamil Nadu' },
      { company: 'Oakridge Capital', first: 'Sonia', last: 'Tandon', title: 'Principal', city: 'Mumbai', state: 'Maharashtra' },
      { company: 'Evergreen Agri Corp', first: 'Mohan', last: 'Gowda', title: 'Director', city: 'Mysuru', state: 'Karnataka' },
      { company: 'Kinetix MedTech', first: 'Dr. Aparna', last: 'Vaidya', title: 'Founder', city: 'Pune', state: 'Maharashtra' },
      { company: 'Vector Aviation', first: 'Rohini', last: 'Mathur', title: 'VP Compliance', city: 'Gurugram', state: 'Haryana' },
    ],
    buildContactCustomFields(idx) {
      const domains = ['Strategy', 'Finance & Tax', 'Legal', 'HR & Talent', 'Operations', 'Digital'];
      const engagements = ['Hourly', 'Monthly Retainer', 'Fixed Scope'];
      return {
        consulting_domain: domains[idx % domains.length],
        engagement_type: engagements[idx % engagements.length],
        expected_budget: 300000 + (idx % 5) * 200000,
      };
    },
    buildLeadCustomFields(idx) {
      return {
        business_requirement: `GTM expansion & operational efficiency roadmap (Track ${idx + 1})`,
        estimated_duration: `${2 + (idx % 4)} months`,
        decision_timeline: idx % 2 === 0 ? 'Within 2 weeks' : 'End of quarter',
      };
    },
    buildQuotationCustomFields(idx) {
      const cycles = ['Milestone', 'Monthly', 'Quarterly', 'One-Time'];
      return {
        engagement_duration: `${3 + (idx % 3) * 3} months`,
        retainer_cycle: cycles[idx % cycles.length],
        deliverables_summary: 'Executive diagnostic report, financial KPI playbook, and weekly steering committee reviews.',
      };
    },
    quotationItemsCatalog: [
      { itemName: 'Executive Strategy Advisory', description: 'Senior partner consulting hours', pricingModel: 'PER_HOUR', pricingUnit: 'hour', quantity: 40, durationValue: 1, unitPrice: 6500, taxRate: 18 },
      { itemName: 'On-site Operations Workshop', description: 'Full-day leadership & plant transformation sprint', pricingModel: 'PER_DAY', pricingUnit: 'day', quantity: 4, durationValue: 1, unitPrice: 45000, taxRate: 18 },
      { itemName: 'Monthly Growth Retainer', description: 'Ongoing PMO & board advisory', pricingModel: 'PER_MONTH', pricingUnit: 'month', quantity: 1, durationValue: 3, unitPrice: 150000, taxRate: 18 },
      { itemName: 'Market Readiness Assessment', description: 'Fixed-scope competitive benchmark study', pricingModel: 'FIXED', pricingUnit: 'engagement', quantity: 1, durationValue: 1, unitPrice: 220000, taxRate: 18 },
    ],
  },

  {
    slug: 'demo-real-estate',
    name: 'Demo Horizon Realty',
    industryKey: 'REAL_ESTATE',
    businessType: 'Commercial & Residential Property Advisory',
    businessDescription:
      'Fictional real estate consultancy managing buyer enquiries, commercial leases, site visits, and property transaction advisory.',
    productsOrServices:
      'Buyer Representation, Commercial Office Leasing, Industrial Plot Advisory, Site Visit Coordination, Transaction Documentation',
    currency: 'INR',
    timezone: 'Asia/Kolkata',
    gstin: '27AAACH4321K1Z9',
    email: 'desk@horizon-realty-demo.test',
    phone: '+91-22-6600-3200',
    address: 'Suite 1402, Bandra Kurla Complex, Mumbai 400051',
    companies: [
      { company: 'Silverline Properties', first: 'Aakash', last: 'Oberoi', title: 'Managing Partner', city: 'Mumbai', state: 'Maharashtra' },
      { company: 'Maple Residency Buyers', first: 'Roshni', last: 'Mehta', title: 'Family Office Lead', city: 'Pune', state: 'Maharashtra' },
      { company: 'Horizon Commercial Estates', first: 'Sandeep', last: 'Bhatia', title: 'VP Expansion', city: 'Gurugram', state: 'Haryana' },
      { company: 'Emerald Developers', first: 'Kiran', last: 'Shetty', title: 'Director', city: 'Bengaluru', state: 'Karnataka' },
      { company: 'Crestview Retail Spaces', first: 'Neha', last: 'Parekh', title: 'Leasing Head', city: 'Ahmedabad', state: 'Gujarat' },
      { company: 'Gateway Warehousing', first: 'Harish', last: 'Nair', title: 'Ops Director', city: 'Navi Mumbai', state: 'Maharashtra' },
      { company: 'Lotus Healthcare Clinics', first: 'Dr. Kavita', last: 'Sood', title: 'Founder', city: 'Chandigarh', state: 'Chandigarh' },
      { company: 'Summit IT Parks', first: 'Arvind', last: 'Choudhary', title: 'Asset Manager', city: 'Hyderabad', state: 'Telangana' },
      { company: 'Banyan Tree Hotels', first: 'Devika', last: 'Rana', title: 'Acquisitions', city: 'Jaipur', state: 'Rajasthan' },
      { company: 'UrbanCo Workspaces', first: 'Tushar', last: 'Garg', title: 'Expansion Lead', city: 'Noida', state: 'Uttar Pradesh' },
      { company: 'Royal Orchid Estates', first: 'Manisha', last: 'Kamat', title: 'Investor', city: 'Goa', state: 'Goa' },
      { company: 'Vanguard Logistics Hubs', first: 'Pradeep', last: 'Jadhav', title: 'Land Acquisition', city: 'Thane', state: 'Maharashtra' },
      { company: 'Serene Senior Living', first: 'Anuradha', last: 'Murthy', title: 'Trustee', city: 'Coimbatore', state: 'Tamil Nadu' },
      { company: 'Metro Mart Franchises', first: 'Rakesh', last: 'Soni', title: 'Real Estate Head', city: 'Indore', state: 'Madhya Pradesh' },
      { company: 'Solitaire Jewellers', first: 'Chirag', last: 'Zaveri', title: 'Director', city: 'Surat', state: 'Gujarat' },
      { company: 'Apex Diagnostic Centers', first: 'Dr. Nitin', last: 'Kulkarni', title: 'Partner', city: 'Nagpur', state: 'Maharashtra' },
      { company: 'BlueSky Aviation Hub', first: 'Sanjeev', last: 'Batra', title: 'Facility Lead', city: 'Delhi', state: 'Delhi' },
      { company: 'Pacific Textile Mills', first: 'Gopal', last: 'Agrawal', title: 'Director', city: 'Bhiwandi', state: 'Maharashtra' },
      { company: 'Zenith Co-Living', first: 'Simran', last: 'Kaur', title: 'Head Acquisitions', city: 'Bengaluru', state: 'Karnataka' },
      { company: 'GreenValley Villas', first: 'Kishore', last: 'Desai', title: 'Buyer Representative', city: 'Nashik', state: 'Maharashtra' },
    ],
    buildContactCustomFields(idx) {
      const propTypes = ['Apartment', 'Villa', 'Commercial Office', 'Industrial Plot', 'Retail'];
      const txTypes = ['Buy', 'Rent', 'Lease'];
      return {
        preferred_location: idx % 2 === 0 ? 'BKC / Lower Parel' : 'Baner / Hinjawadi',
        property_type: propTypes[idx % propTypes.length],
        transaction_type: txTypes[idx % txTypes.length],
        budget: 15000000 + (idx % 5) * 5000000,
        possession_timeline: idx % 2 === 0 ? 'Ready to Move' : '6-12 Months',
      };
    },
    buildLeadCustomFields(idx) {
      const visitStatuses = ['Not Scheduled', 'Scheduled', 'Completed', 'Rescheduled'];
      return {
        site_visit_status: visitStatuses[idx % visitStatuses.length],
        preferred_area_sqft: 1800 + (idx % 6) * 1200,
      };
    },
    buildQuotationCustomFields(idx) {
      const plans = ['Construction-Linked', 'Down Payment', 'Flexi Plan'];
      return {
        rera_number: `P519000${12000 + idx}`,
        possession_date: isoDateOnly(daysFromNow(90 + idx * 10)),
        payment_plan: plans[idx % plans.length],
      };
    },
    quotationItemsCatalog: [
      { itemName: 'Property Transaction Advisory Fee', description: 'End-to-end due diligence and negotiation fee', pricingModel: 'FIXED', pricingUnit: 'deal', quantity: 1, durationValue: 1, unitPrice: 250000, taxRate: 18 },
      { itemName: 'Brokerage / Commission (2%)', description: 'Standard commercial transaction brokerage', pricingModel: 'PERCENTAGE', pricingUnit: 'of value', quantity: 1, durationValue: 1, unitPrice: 5000000, percentageRate: 2, taxRate: 18 },
      { itemName: 'Legal & RERA Verification Milestone', description: 'Title search and agreement drafting milestone', pricingModel: 'PER_MILESTONE', pricingUnit: 'milestone', quantity: 1, durationValue: 1, unitPrice: 75000, taxRate: 18 },
      { itemName: 'Site Visit & Valuation Coordination', description: 'Dedicated site inspection & valuation report', pricingModel: 'FIXED', pricingUnit: 'service', quantity: 1, durationValue: 1, unitPrice: 35000, taxRate: 18 },
    ],
  },
];

export function buildDemoDateBucket(index) {
  // Spread across today, yesterday, last 7 days, 30 days, 60 days, 90 days
  const offsets = [0, 1, 3, 6, 12, 18, 25, 35, 48, 62, 78, 88];
  return daysAgo(offsets[index % offsets.length], 9 + (index % 7), 15);
}

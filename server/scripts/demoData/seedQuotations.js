import { and, eq } from 'drizzle-orm';
import { ROLES } from '../../src/common/auth/permissions.js';
import { db } from '../../src/database/db.js';
import {
  quotationActivities,
  quotations,
  quotationTemplates,
} from '../../src/database/schema/index.js';
import { quotationService } from '../../src/modules/quotations/services/quotationService.js';
import { daysAgo, daysFromNow } from './seedHelpers.js';

const QUOTATION_STATUS_PLAN = [
  { status: 'DRAFT', ageDays: 1, titleSuffix: 'Draft Scope' },
  { status: 'DRAFT', ageDays: 3, titleSuffix: 'Preliminary Estimate' },
  { status: 'SENT', ageDays: 4, titleSuffix: 'Commercial Offer' },
  { status: 'SENT', ageDays: 9, titleSuffix: 'Annual Proposal' },
  { status: 'VIEWED', ageDays: 6, titleSuffix: 'Reviewed Proposal' },
  { status: 'VIEWED', ageDays: 12, titleSuffix: 'Phase 1 Quotation' },
  { status: 'NEGOTIATION', ageDays: 11, titleSuffix: 'Revised Pricing Offer' },
  { status: 'NEGOTIATION', ageDays: 18, titleSuffix: 'Volume Discount Offer' },
  { status: 'ACCEPTED', ageDays: 14, titleSuffix: 'Approved Engagement' },
  { status: 'ACCEPTED', ageDays: 32, titleSuffix: 'Signed Order Quote' },
  { status: 'ACCEPTED', ageDays: 58, titleSuffix: 'Enterprise Rollout Quote' },
  { status: 'REJECTED', ageDays: 24, titleSuffix: 'Alternative Option Quote' },
  { status: 'EXPIRED', ageDays: 45, titleSuffix: 'Q-Previous Offer' },
  { status: 'EXPIRED', ageDays: 75, titleSuffix: 'Initial Assessment Quote' },
];

export async function seedQuotationsForWorkspace({
  wsSpec,
  workspace,
  userMap,
  seededContacts,
  seededLeads,
  stats,
}) {
  const assignees = [userMap.owner.id, userMap.manager.id, userMap.sales.id];

  // 1. Create a workspace-specific Visual Template using validated designDocument schema
  const visualTplName = `${wsSpec.name} Visual Standard`;
  let [visualTpl] = await db
    .select()
    .from(quotationTemplates)
    .where(
      and(
        eq(quotationTemplates.workspaceId, workspace.id),
        eq(quotationTemplates.name, visualTplName)
      )
    )
    .limit(1);

  if (visualTpl) {
    stats.record(wsSpec.slug, wsSpec.name, 'quotationTemplates', 'reused');
  } else {
    [visualTpl] = await db
      .insert(quotationTemplates)
      .values({
        workspaceId: workspace.id,
        name: visualTplName,
        description: `Custom A4 visual quotation template for ${wsSpec.name}`,
        category: 'CORPORATE',
        layoutKey: 'corporate',
        isBuiltIn: false,
        isActive: true,
        isDefault: false,
        primaryColor: '#0f172a',
        companyName: wsSpec.name,
        companyAddress: wsSpec.address,
        companyEmail: wsSpec.email,
        companyPhone: wsSpec.phone,
        gstin: wsSpec.gstin,
        defaultCurrency: wsSpec.currency,
        defaultNotes: 'Thank you for your business. Please reach out for any clarifications.',
        defaultTerms: '1. Prices valid for 30 days. 2. Taxes extra as applicable.',
        designDocument: {
          schemaVersion: 1,
          page: { size: 'A4', orientation: 'portrait', margins: { top: 36, right: 36, bottom: 36, left: 36 } },
          elements: [
            { id: 'el_company', type: 'COMPANY_INFO', x: 36, y: 36, w: 260, h: 72, style: { fontSize: 12, fontWeight: 'bold' } },
            { id: 'el_meta', type: 'QUOTATION_META', x: 340, y: 36, w: 219, h: 72, style: { textAlign: 'right' } },
            { id: 'el_cust', type: 'CUSTOMER_INFO', x: 36, y: 124, w: 523, h: 80, style: {} },
            { id: 'el_items', type: 'ITEMS_TABLE', x: 36, y: 220, w: 523, h: 260, style: {} },
            { id: 'el_totals', type: 'TOTALS_SUMMARY', x: 320, y: 496, w: 239, h: 110, style: {} },
            { id: 'el_terms', type: 'TERMS_CONDITIONS', x: 36, y: 620, w: 523, h: 90, style: {} },
          ],
        },
        createdBy: userMap.owner.id,
        updatedBy: userMap.owner.id,
      })
      .returning();
    stats.record(wsSpec.slug, wsSpec.name, 'quotationTemplates', 'created');
  }

  // 2. Seed 14 Quotations using official quotationService.createQuotation (uses calculation service!)
  for (let i = 0; i < QUOTATION_STATUS_PLAN.length; i += 1) {
    const plan = QUOTATION_STATUS_PLAN[i];
    const lead = seededLeads[i % seededLeads.length];
    const contact =
      seededContacts.find((c) => c.id === lead.contactId) || seededContacts[i % seededContacts.length];
    const title = `${contact.companyName} — ${plan.titleSuffix} #${i + 1}`;

    const [existing] = await db
      .select()
      .from(quotations)
      .where(and(eq(quotations.workspaceId, workspace.id), eq(quotations.title, title)))
      .limit(1);

    if (existing) {
      stats.record(wsSpec.slug, wsSpec.name, 'quotations', 'reused');
      continue;
    }

    const issueDate = daysAgo(plan.ageDays, 10, 0);
    const validUntil =
      plan.status === 'EXPIRED'
        ? daysAgo(Math.max(1, plan.ageDays - 15), 18, 0)
        : daysFromNow(30 - Math.min(20, plan.ageDays), 18, 0);

    const catalog = wsSpec.quotationItemsCatalog;
    const toCalcItem = (it) => ({
      name: it.itemName,
      description: it.description,
      pricingModel: it.pricingModel,
      unit: it.pricingUnit,
      quantity: it.quantity,
      durationValue: it.durationValue,
      unitPrice: it.percentageRate !== undefined ? it.percentageRate : it.unitPrice,
      percentageBase: it.percentageRate !== undefined ? it.unitPrice : undefined,
      taxRate: it.taxRate,
    });
    const itemA = toCalcItem(catalog[i % catalog.length]);
    const itemB = toCalcItem(catalog[(i + 1) % catalog.length]);

    const created = await quotationService.createQuotation({
      workspaceId: workspace.id,
      actorUser: userMap.owner,
      actorRole: ROLES.OWNER,
      payload: {
        title,
        contactId: contact.id,
        leadId: lead.id,
        assignedTo: assignees[i % assignees.length],
        templateId: i % 3 === 0 ? visualTpl.id : undefined,
        issueDate: issueDate.toISOString(),
        validUntil: validUntil.toISOString(),
        currency: wsSpec.currency,
        discountType: i % 4 === 0 ? 'PERCENTAGE' : 'NONE',
        discountValue: i % 4 === 0 ? 5 : 0,
        notes: 'Demo commercial quotation generated via calculation engine.',
        termsAndConditions: 'Standard 30-day payment terms. Taxes extra as applicable.',
        customFields: wsSpec.buildQuotationCustomFields(i),
        items: [itemA, itemB],
      },
    });

    // Apply historical chronology & lifecycle status safely without sending real emails
    const sentAt =
      plan.status !== 'DRAFT' ? new Date(issueDate.getTime() + 2 * 60 * 60 * 1000) : null;
    const viewedAt = ['VIEWED', 'NEGOTIATION', 'ACCEPTED', 'REJECTED'].includes(plan.status)
      ? new Date(issueDate.getTime() + 14 * 60 * 60 * 1000)
      : null;
    const acceptedAt =
      plan.status === 'ACCEPTED' ? new Date(issueDate.getTime() + 48 * 60 * 60 * 1000) : null;
    const rejectedAt =
      plan.status === 'REJECTED' ? new Date(issueDate.getTime() + 48 * 60 * 60 * 1000) : null;
    const expiredAt = plan.status === 'EXPIRED' ? validUntil : null;

    const createdId = created.quotation?.id || created.id;

    await db
      .update(quotations)
      .set({
        status: plan.status,
        sentAt,
        viewedAt,
        acceptedAt,
        rejectedAt,
        expiredAt,
        createdAt: issueDate,
        updatedAt: acceptedAt || rejectedAt || viewedAt || sentAt || issueDate,
      })
      .where(eq(quotations.id, createdId));

    if (plan.status !== 'DRAFT') {
      await db.insert(quotationActivities).values({
        workspaceId: workspace.id,
        quotationId: createdId,
        performedBy: userMap.owner.id,
        activityType: `DEMO_LIFECYCLE_${plan.status}`,
        description: `Quotation marked ${plan.status} (demo historical state)`,
        createdAt: acceptedAt || rejectedAt || viewedAt || sentAt || issueDate,
      });
    }

    stats.record(wsSpec.slug, wsSpec.name, 'quotations', 'created');
  }
}

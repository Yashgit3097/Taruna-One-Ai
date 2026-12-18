import { quotationActivityRepository } from '../repositories/quotationActivityRepository.js';

export const quotationVersionService = {
  buildSnapshot({ quotation, items }) {
    return {
      quotationNumber: quotation.quotationNumber,
      title: quotation.title,
      status: quotation.status,
      currency: quotation.currency,
      issueDate: quotation.issueDate,
      validUntil: quotation.validUntil,
      customerSnapshot: {
        name: quotation.customerNameSnapshot,
        email: quotation.customerEmailSnapshot,
        phone: quotation.customerPhoneSnapshot,
        address: quotation.customerAddressSnapshot,
      },
      totals: {
        subtotal: quotation.subtotal,
        discountType: quotation.discountType,
        discountValue: quotation.discountValue,
        discountAmount: quotation.discountAmount,
        taxAmount: quotation.taxAmount,
        grandTotal: quotation.grandTotal,
      },
      notes: quotation.notes,
      termsAndConditions: quotation.termsAndConditions,
      customFields: quotation.customFields || {},
      items: items.map((item) => ({
        itemType: item.itemType,
        name: item.name,
        description: item.description,
        sku: item.sku,
        pricingModel: item.pricingModel || 'PER_UNIT',
        billingPeriod: item.billingPeriod || null,
        durationValue: item.durationValue || null,
        percentageBase: item.percentageBase || null,
        pricingMetadata: item.pricingMetadata || {},
        quantity: item.quantity,
        unit: item.unit,
        unitPrice: item.unitPrice,
        discountType: item.discountType,
        discountValue: item.discountValue,
        discountAmount: item.discountAmount,
        taxRate: item.taxRate,
        taxAmount: item.taxAmount,
        lineSubtotal: item.lineSubtotal,
        lineTotal: item.lineTotal,
      })),
    };
  },

  async createVersionSnapshot({ workspaceId, quotation, items, changeSummary, actorUserId }, executor) {
    const snapshot = this.buildSnapshot({ quotation, items });
    return quotationActivityRepository.createVersion(
      {
        workspaceId,
        quotationId: quotation.id,
        versionNumber: quotation.currentVersion,
        snapshot,
        changeSummary,
        createdBy: actorUserId,
      },
      executor
    );
  },
};

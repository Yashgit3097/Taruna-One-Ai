import { db } from '../../../database/db.js';
import { BadRequestError, NotFoundError } from '../../../common/errors/AppError.js';
import { quotationTemplateRepository } from '../repositories/quotationTemplateRepository.js';

function cleanOptional(value) {
  if (value === undefined) return undefined;
  const trimmed = String(value || '').trim();
  return trimmed ? trimmed : null;
}

export const quotationTemplateService = {
  async list({ workspaceId }) {
    return quotationTemplateRepository.listForWorkspace(workspaceId);
  },

  async create({ workspaceId, actorUser, payload }) {
    return db.transaction(async (tx) => {
      if (payload.isDefault) {
        await quotationTemplateRepository.clearDefaultForWorkspace(workspaceId, tx);
      }
      return quotationTemplateRepository.create(
        {
          workspaceId,
          name: payload.name.trim(),
          description: cleanOptional(payload.description) ?? null,
          isDefault: payload.isDefault,
          logoUrl: cleanOptional(payload.logoUrl) ?? null,
          primaryColor: payload.primaryColor || '#0f172a',
          companyName: cleanOptional(payload.companyName) ?? null,
          companyAddress: cleanOptional(payload.companyAddress) ?? null,
          companyEmail: cleanOptional(payload.companyEmail) ?? null,
          companyPhone: cleanOptional(payload.companyPhone) ?? null,
          gstin: cleanOptional(payload.gstin) ?? null,
          defaultCurrency: (payload.defaultCurrency || 'INR').toUpperCase(),
          defaultNotes: cleanOptional(payload.defaultNotes) ?? null,
          defaultTerms: cleanOptional(payload.defaultTerms) ?? null,
          createdBy: actorUser.id,
        },
        tx
      );
    });
  },

  async update({ templateId, workspaceId, payload }) {
    const existing = await quotationTemplateRepository.findById(templateId, workspaceId);
    if (!existing) {
      throw new NotFoundError('Quotation template not found');
    }

    const patch = {};
    if (payload.name !== undefined) patch.name = payload.name.trim();
    if (payload.description !== undefined) patch.description = cleanOptional(payload.description);
    if (payload.isDefault !== undefined) patch.isDefault = payload.isDefault;
    if (payload.logoUrl !== undefined) patch.logoUrl = cleanOptional(payload.logoUrl);
    if (payload.primaryColor !== undefined) patch.primaryColor = payload.primaryColor;
    if (payload.companyName !== undefined) patch.companyName = cleanOptional(payload.companyName);
    if (payload.companyAddress !== undefined) patch.companyAddress = cleanOptional(payload.companyAddress);
    if (payload.companyEmail !== undefined) patch.companyEmail = cleanOptional(payload.companyEmail);
    if (payload.companyPhone !== undefined) patch.companyPhone = cleanOptional(payload.companyPhone);
    if (payload.gstin !== undefined) patch.gstin = cleanOptional(payload.gstin);
    if (payload.defaultCurrency !== undefined) {
      patch.defaultCurrency = payload.defaultCurrency.toUpperCase();
    }
    if (payload.defaultNotes !== undefined) patch.defaultNotes = cleanOptional(payload.defaultNotes);
    if (payload.defaultTerms !== undefined) patch.defaultTerms = cleanOptional(payload.defaultTerms);

    return db.transaction(async (tx) => {
      if (patch.isDefault) {
        await quotationTemplateRepository.clearDefaultForWorkspace(workspaceId, tx);
      }
      return quotationTemplateRepository.update(templateId, workspaceId, patch, tx);
    });
  },

  async remove({ templateId, workspaceId }) {
    const existing = await quotationTemplateRepository.findById(templateId, workspaceId);
    if (!existing) {
      throw new NotFoundError('Quotation template not found');
    }
    if (existing.isDefault) {
      throw new BadRequestError(
        'Cannot delete the default quotation template. Set another template as default first.',
        undefined,
        'CANNOT_DELETE_DEFAULT_TEMPLATE'
      );
    }
    await quotationTemplateRepository.remove(templateId, workspaceId);
  },
};

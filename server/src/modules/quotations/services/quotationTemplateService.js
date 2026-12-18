import { db } from '../../../database/db.js';
import { BadRequestError, NotFoundError } from '../../../common/errors/AppError.js';
import {
  BUILT_IN_TEMPLATES,
  DEFAULT_LAYOUT_CONFIG,
  DEFAULT_VISIBILITY_CONFIG,
  SAMPLE_PREVIEW_QUOTATION,
} from '../constants/builtInTemplates.js';
import { quotationItemRepository } from '../repositories/quotationItemRepository.js';
import { quotationRepository } from '../repositories/quotationRepository.js';
import { quotationTemplateRepository } from '../repositories/quotationTemplateRepository.js';
import { quotationPdfService } from './quotationPdfService.js';

function cleanOptional(value) {
  if (value === undefined) return undefined;
  const trimmed = String(value || '').trim();
  return trimmed ? trimmed : null;
}

function mergeLayoutConfig(cfg) {
  return { ...DEFAULT_LAYOUT_CONFIG, ...(cfg || {}) };
}

function mergeVisibilityConfig(cfg) {
  return { ...DEFAULT_VISIBILITY_CONFIG, ...(cfg || {}) };
}

export const quotationTemplateService = {
  async ensureBuiltInTemplates({ workspace, actorUserId }) {
    const existing = await quotationTemplateRepository.listForWorkspace(workspace.id);
    const existingLayoutKeys = new Set(
      existing.filter((t) => t.isBuiltIn).map((t) => t.layoutKey)
    );
    const hasDefault = existing.some((t) => t.isDefault);
    const missing = BUILT_IN_TEMPLATES.filter((b) => !existingLayoutKeys.has(b.layoutKey));
    if (missing.length === 0) return existing;

    const ownerUserId = workspace.ownerId || actorUserId;
    await db.transaction(async (tx) => {
      for (const tpl of missing) {
        await quotationTemplateRepository.create(
          {
            workspaceId: workspace.id,
            name: tpl.name,
            description: tpl.description,
            category: tpl.category,
            layoutKey: tpl.layoutKey,
            isBuiltIn: true,
            isActive: true,
            isDefault: !hasDefault && tpl.isDefault,
            primaryColor: tpl.primaryColor,
            companyName: workspace.name,
            defaultCurrency: (workspace.currency || 'INR').toUpperCase(),
            layoutConfig: tpl.layoutConfig,
            visibilityConfig: tpl.visibilityConfig,
            createdBy: ownerUserId,
            updatedBy: ownerUserId,
          },
          tx
        );
      }
    });

    return quotationTemplateRepository.listForWorkspace(workspace.id);
  },

  async list({ workspaceId, workspace = null, actorUserId = null, q = '', category = '', activeOnly = false }) {
    let templates = workspace
      ? await this.ensureBuiltInTemplates({ workspace, actorUserId })
      : await quotationTemplateRepository.listForWorkspace(workspaceId);

    const search = String(q || '').trim().toLowerCase();
    if (search) {
      templates = templates.filter(
        (t) =>
          t.name.toLowerCase().includes(search) ||
          (t.description || '').toLowerCase().includes(search)
      );
    }
    if (category) {
      templates = templates.filter((t) => t.category === category);
    }
    if (activeOnly) {
      templates = templates.filter((t) => t.isActive !== false);
    }
    return templates;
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
          category: payload.category || 'CUSTOM',
          layoutKey: payload.layoutKey || 'classic',
          isBuiltIn: false,
          isActive: payload.isActive ?? true,
          isDefault: payload.isDefault,
          logoUrl: cleanOptional(payload.logoUrl) ?? null,
          primaryColor: payload.primaryColor || '#0f172a',
          companyName: cleanOptional(payload.companyName) ?? null,
          companyAddress: cleanOptional(payload.companyAddress) ?? null,
          companyEmail: cleanOptional(payload.companyEmail) ?? null,
          companyPhone: cleanOptional(payload.companyPhone) ?? null,
          companyWebsite: cleanOptional(payload.companyWebsite) ?? null,
          gstin: cleanOptional(payload.gstin) ?? null,
          defaultCurrency: (payload.defaultCurrency || 'INR').toUpperCase(),
          defaultNotes: cleanOptional(payload.defaultNotes) ?? null,
          defaultTerms: cleanOptional(payload.defaultTerms) ?? null,
          layoutConfig: mergeLayoutConfig(payload.layoutConfig),
          visibilityConfig: mergeVisibilityConfig(payload.visibilityConfig),
          designDocument: payload.designDocument ?? null,
          createdBy: actorUser.id,
          updatedBy: actorUser.id,
        },
        tx
      );
    });
  },

  async update({ templateId, workspaceId, actorUser = null, payload }) {
    const existing = await quotationTemplateRepository.findById(templateId, workspaceId);
    if (!existing) {
      throw new NotFoundError('Quotation template not found');
    }

    if (existing.isDefault && payload.isActive === false) {
      throw new BadRequestError(
        'Cannot deactivate the default template. Set another template as default first.',
        undefined,
        'CANNOT_DEACTIVATE_DEFAULT_TEMPLATE'
      );
    }

    const patch = { updatedAt: new Date() };
    if (actorUser?.id) patch.updatedBy = actorUser.id;
    if (payload.name !== undefined) patch.name = payload.name.trim();
    if (payload.description !== undefined) patch.description = cleanOptional(payload.description);
    if (payload.category !== undefined) patch.category = payload.category;
    if (payload.layoutKey !== undefined) patch.layoutKey = payload.layoutKey;
    if (payload.isActive !== undefined) patch.isActive = payload.isActive;
    if (payload.isDefault !== undefined) patch.isDefault = payload.isDefault;
    if (payload.logoUrl !== undefined) patch.logoUrl = cleanOptional(payload.logoUrl);
    if (payload.primaryColor !== undefined) patch.primaryColor = payload.primaryColor;
    if (payload.companyName !== undefined) patch.companyName = cleanOptional(payload.companyName);
    if (payload.companyAddress !== undefined) patch.companyAddress = cleanOptional(payload.companyAddress);
    if (payload.companyEmail !== undefined) patch.companyEmail = cleanOptional(payload.companyEmail);
    if (payload.companyPhone !== undefined) patch.companyPhone = cleanOptional(payload.companyPhone);
    if (payload.companyWebsite !== undefined) patch.companyWebsite = cleanOptional(payload.companyWebsite);
    if (payload.gstin !== undefined) patch.gstin = cleanOptional(payload.gstin);
    if (payload.defaultCurrency !== undefined) {
      patch.defaultCurrency = payload.defaultCurrency.toUpperCase();
    }
    if (payload.defaultNotes !== undefined) patch.defaultNotes = cleanOptional(payload.defaultNotes);
    if (payload.defaultTerms !== undefined) patch.defaultTerms = cleanOptional(payload.defaultTerms);
    if (payload.layoutConfig !== undefined) {
      patch.layoutConfig = {
        ...mergeLayoutConfig(existing.layoutConfig),
        ...payload.layoutConfig,
      };
    }
    if (payload.visibilityConfig !== undefined) {
      patch.visibilityConfig = {
        ...mergeVisibilityConfig(existing.visibilityConfig),
        ...payload.visibilityConfig,
      };
    }
    if (payload.designDocument !== undefined) {
      patch.designDocument = payload.designDocument;
    }

    return db.transaction(async (tx) => {
      if (patch.isDefault) {
        await quotationTemplateRepository.clearDefaultForWorkspace(workspaceId, tx);
      }
      return quotationTemplateRepository.update(templateId, workspaceId, patch, tx);
    });
  },

  async duplicate({ templateId, workspaceId, actorUser }) {
    const existing = await quotationTemplateRepository.findById(templateId, workspaceId);
    if (!existing) {
      throw new NotFoundError('Quotation template not found');
    }

    return quotationTemplateRepository.create({
      workspaceId,
      name: `${existing.name} (Copy)`.slice(0, 150),
      description: existing.description,
      category: existing.category === 'CLASSIC' || existing.category === 'CUSTOM' ? 'CUSTOM' : existing.category,
      layoutKey: existing.layoutKey || 'classic',
      isBuiltIn: false,
      isActive: true,
      isDefault: false,
      logoUrl: existing.logoUrl,
      primaryColor: existing.primaryColor,
      companyName: existing.companyName,
      companyAddress: existing.companyAddress,
      companyEmail: existing.companyEmail,
      companyPhone: existing.companyPhone,
      companyWebsite: existing.companyWebsite,
      gstin: existing.gstin,
      defaultCurrency: existing.defaultCurrency,
      defaultNotes: existing.defaultNotes,
      defaultTerms: existing.defaultTerms,
      layoutConfig: mergeLayoutConfig(existing.layoutConfig),
      visibilityConfig: mergeVisibilityConfig(existing.visibilityConfig),
      designDocument: existing.designDocument ?? null,
      createdBy: actorUser.id,
      updatedBy: actorUser.id,
    });
  },

  async remove({ templateId, workspaceId }) {
    const existing = await quotationTemplateRepository.findById(templateId, workspaceId);
    if (!existing) {
      throw new NotFoundError('Quotation template not found');
    }
    if (existing.isBuiltIn) {
      throw new BadRequestError(
        'Built-in templates cannot be deleted. You can duplicate or deactivate them instead.',
        undefined,
        'CANNOT_DELETE_BUILT_IN_TEMPLATE'
      );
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

  async previewPdf({ templateId, workspace, quotationId = null, overrideConfig = null }) {
    const existing = await quotationTemplateRepository.findById(templateId, workspace.id);
    if (!existing) {
      throw new NotFoundError('Quotation template not found');
    }

    const mergedTemplate = overrideConfig
      ? {
          ...existing,
          ...overrideConfig,
          layoutConfig: {
            ...mergeLayoutConfig(existing.layoutConfig),
            ...(overrideConfig.layoutConfig || {}),
          },
          visibilityConfig: {
            ...mergeVisibilityConfig(existing.visibilityConfig),
            ...(overrideConfig.visibilityConfig || {}),
          },
          designDocument:
            overrideConfig.designDocument !== undefined
              ? overrideConfig.designDocument
              : existing.designDocument,
        }
      : existing;

    let quotation = SAMPLE_PREVIEW_QUOTATION.quotation;
    let items = SAMPLE_PREVIEW_QUOTATION.items;

    if (quotationId) {
      const record = await quotationRepository.findByIdWithRelations(quotationId);
      if (!record || record.quotation.workspaceId !== workspace.id) {
        throw new NotFoundError('Quotation not found in this workspace');
      }
      quotation = {
        ...record.quotation,
        creator: record.creator,
        assignee: record.assignee,
        lead: record.lead,
      };
      items = await quotationItemRepository.listForQuotation(quotationId);
    }

    const buffer = await quotationPdfService.generateBuffer({
      quotation,
      items,
      workspace,
      template: mergedTemplate,
    });

    return {
      buffer,
      fileName: `${existing.layoutKey || 'template'}-preview.pdf`,
    };
  },
};

import { env } from '../../../config/env.js';
import { db } from '../../../database/db.js';
import { mergeAutomationConfig } from '../../automation/constants/automationDefaults.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../../common/errors/AppError.js';
import { logger } from '../../../common/logger/logger.js';
import { createGeminiProvider } from '../../ai/providers/geminiProvider.js';
import {
  DEFAULT_ACTIVITY_TYPES,
  DEFAULT_LEAD_STAGES,
  DEFAULT_PRICING_CONFIG,
  DEFAULT_TERMINOLOGY,
  getStarterProfile,
  INDUSTRY_STARTER_PROFILES,
} from '../constants/industryProfiles.js';
import { crmConfigRepository } from '../repositories/crmConfigRepository.js';
import { approveCrmSetupSchema } from '../validators/crmConfigValidators.js';

function assertUniqueKeys(items, keyProp, label) {
  const seen = new Set();
  for (const item of items) {
    const val = item[keyProp];
    if (seen.has(val)) {
      throw new BadRequestError(`Duplicate ${label} key "${val}"`, undefined, 'DUPLICATE_KEY');
    }
    seen.add(val);
  }
}

function buildAiSetupPrompt(input) {
  return [
    'You are designing a B2B CRM configuration for a business workspace.',
    'Return ONLY valid JSON matching the exact schema below. No markdown, no code fences, no SQL, no HTML.',
    `Business Name: ${input.businessName || 'Business'}`,
    `Industry Key: ${input.industryKey}`,
    `Business Type: ${input.businessType || ''}`,
    `Description: ${input.businessDescription || ''}`,
    `Products/Services: ${input.productsOrServices || ''}`,
    `Typical Customer: ${input.customerType || ''}`,
    `Lead/Follow-up Workflow: ${input.leadWorkflowNotes || ''}`,
    '',
    'Allowed fieldType values: TEXT, TEXTAREA, NUMBER, CURRENCY, EMAIL, PHONE, URL, DATE, DATETIME, BOOLEAN, SELECT, MULTI_SELECT, CHECKBOX, RADIO',
    'Rules:',
    '- fieldKey must be lowercase snake_case (e.g. software_requirement). Do NOT duplicate core fields (name, email, phone, companyName, status, priority, source, title, subtotal, grandTotal).',
    '- stageKey must be UPPER_SNAKE_CASE. Include at least one OPEN default stage and terminal WON and LOST stages.',
    '- activityKey must be UPPER_SNAKE_CASE.',
    '- JSON shape: { industryKey, businessType, businessDescription, productsOrServices, terminology: { contactLabel, contactsLabel, leadLabel, leadsLabel, followUpLabel, followUpsLabel }, aiContext, contactFields: [...], leadFields: [...], quotationFields: [...], leadStages: [...], activityTypes: [...] }',
  ].join('\n');
}

export const crmConfigService = {
  listStarterProfiles() {
    return Object.values(INDUSTRY_STARTER_PROFILES);
  },

  async getWorkspaceConfig(workspaceId) {
    const [profile, allFields, stages, activities] = await Promise.all([
      crmConfigRepository.findProfile(workspaceId),
      crmConfigRepository.listFields(workspaceId),
      crmConfigRepository.listLeadStages(workspaceId),
      crmConfigRepository.listActivityTypes(workspaceId),
    ]);

    const terminology = { ...DEFAULT_TERMINOLOGY, ...(profile?.terminology || {}) };
    const pricingConfig = { ...DEFAULT_PRICING_CONFIG, ...(profile?.pricingConfig || {}) };
    const automationConfig = mergeAutomationConfig(profile?.automationConfig || {});
    const activeStages = stages.filter((s) => s.isActive !== false);
    const activeActivities = activities.filter((a) => a.isActive !== false);

    return {
      profile: profile || {
        workspaceId,
        industryKey: 'OTHER',
        businessType: null,
        businessDescription: null,
        productsOrServices: null,
        terminology,
        pricingConfig,
        automationConfig,
        aiContext: null,
        configurationVersion: 0,
        setupCompleted: false,
      },
      terminology,
      pricingConfig,
      automationConfig,
      contactFields: allFields.filter((f) => f.entityType === 'CONTACT'),
      leadFields: allFields.filter((f) => f.entityType === 'LEAD'),
      quotationFields: allFields.filter((f) => f.entityType === 'QUOTATION'),
      leadStages: activeStages.length > 0 ? stages : DEFAULT_LEAD_STAGES,
      activityTypes: activeActivities.length > 0 ? activities : DEFAULT_ACTIVITY_TYPES,
      usesDefaultStages: stages.length === 0,
      usesDefaultActivities: activities.length === 0,
    };
  },

  async updateProfile({ workspaceId, payload }) {
    const existing = await crmConfigRepository.findProfile(workspaceId);
    const mergedTerminology = payload.terminology
      ? { ...DEFAULT_TERMINOLOGY, ...(existing?.terminology || {}), ...payload.terminology }
      : existing?.terminology || DEFAULT_TERMINOLOGY;
    const mergedPricingConfig = payload.pricingConfig
      ? { ...DEFAULT_PRICING_CONFIG, ...(existing?.pricingConfig || {}), ...payload.pricingConfig }
      : existing?.pricingConfig || DEFAULT_PRICING_CONFIG;
    const mergedAutomationConfig = payload.automationConfig
      ? mergeAutomationConfig({ ...(existing?.automationConfig || {}), ...payload.automationConfig })
      : mergeAutomationConfig(existing?.automationConfig || {});

    return crmConfigRepository.upsertProfile(workspaceId, {
      industryKey: payload.industryKey ?? existing?.industryKey ?? 'OTHER',
      businessType: payload.businessType !== undefined ? payload.businessType : existing?.businessType,
      businessDescription:
        payload.businessDescription !== undefined
          ? payload.businessDescription
          : existing?.businessDescription,
      productsOrServices:
        payload.productsOrServices !== undefined
          ? payload.productsOrServices
          : existing?.productsOrServices,
      terminology: mergedTerminology,
      pricingConfig: mergedPricingConfig,
      automationConfig: mergedAutomationConfig,
      aiContext: payload.aiContext !== undefined ? payload.aiContext : existing?.aiContext,
    });
  },

  async generateSetupProposal({ input, providerOverride = null }) {
    const starter = getStarterProfile(input.industryKey);
    const fallbackProposal = approveCrmSetupSchema.parse({
      industryKey: input.industryKey,
      businessType: input.businessType || starter.title,
      businessDescription: input.businessDescription || starter.description,
      productsOrServices: input.productsOrServices || '',
      terminology: starter.terminology,
      pricingConfig: starter.pricingConfig || DEFAULT_PRICING_CONFIG,
      aiContext: starter.aiContext,
      contactFields: starter.contactFields,
      leadFields: starter.leadFields,
      quotationFields: starter.quotationFields || [],
      leadStages: starter.leadStages,
      activityTypes: starter.activityTypes,
    });

    if (!providerOverride && !env.GEMINI_API_KEY) {
      return {
        source: 'starter_profile',
        proposal: fallbackProposal,
      };
    }

    try {
      const provider = providerOverride || createGeminiProvider({ temperature: 0.2 });
      const res = await provider.generate({
        systemInstruction:
          'You output strict JSON CRM configuration schemas for B2B workspaces. Never output markdown or code fences.',
        contents: [{ role: 'user', parts: [{ text: buildAiSetupPrompt(input) }] }],
        toolDeclarations: [],
      });

      const rawText = String(res?.text || '')
        .trim()
        .replace(/^```json\s*/i, '')
        .replace(/```$/i, '')
        .trim();

      const parsedJson = JSON.parse(rawText);
      const validated = approveCrmSetupSchema.parse(parsedJson);
      assertUniqueKeys(validated.contactFields, 'fieldKey', 'contact field');
      assertUniqueKeys(validated.leadFields, 'fieldKey', 'lead field');
      assertUniqueKeys(validated.quotationFields, 'fieldKey', 'quotation field');
      assertUniqueKeys(validated.leadStages, 'stageKey', 'lead stage');
      assertUniqueKeys(validated.activityTypes, 'activityKey', 'activity type');

      return {
        source: 'gemini',
        proposal: validated,
      };
    } catch (err) {
      logger.warn('AI CRM setup generation fell back to starter profile', {
        message: err.message,
      });
      return {
        source: 'starter_profile',
        proposal: fallbackProposal,
        fallbackReason: err.message,
      };
    }
  },

  validateSetupProposal(proposal) {
    const validated = approveCrmSetupSchema.parse(proposal);
    assertUniqueKeys(validated.contactFields, 'fieldKey', 'contact field');
    assertUniqueKeys(validated.leadFields, 'fieldKey', 'lead field');
    assertUniqueKeys(validated.quotationFields, 'fieldKey', 'quotation field');
    assertUniqueKeys(validated.leadStages, 'stageKey', 'lead stage');
    assertUniqueKeys(validated.activityTypes, 'activityKey', 'activity type');

    const hasOpenDefault = validated.leadStages.some((s) => s.outcome === 'OPEN' && s.isDefault);
    const hasWon = validated.leadStages.some((s) => s.outcome === 'WON');
    const hasLost = validated.leadStages.some((s) => s.outcome === 'LOST');
    if (!hasOpenDefault || !hasWon || !hasLost) {
      throw new BadRequestError(
        'Lead pipeline must include at least one default OPEN stage, a WON stage, and a LOST stage'
      );
    }
    return validated;
  },

  async approveSetup({ workspaceId, proposal }) {
    const validated = this.validateSetupProposal(proposal);

    await db.transaction(async (tx) => {
      await crmConfigRepository.upsertProfile(
        workspaceId,
        {
          industryKey: validated.industryKey,
          businessType: validated.businessType || null,
          businessDescription: validated.businessDescription || null,
          productsOrServices: validated.productsOrServices || null,
          terminology: { ...DEFAULT_TERMINOLOGY, ...validated.terminology },
          pricingConfig: { ...DEFAULT_PRICING_CONFIG, ...(validated.pricingConfig || {}) },
          aiContext: validated.aiContext || null,
          setupCompleted: true,
        },
        tx
      );

      // Sync custom fields safely (preserve existing archived values, upsert keys)
      const existingFields = await crmConfigRepository.listFields(workspaceId, {}, tx);
      const existingMap = new Map(existingFields.map((f) => [`${f.entityType}:${f.fieldKey}`, f]));
      const incomingKeys = new Set();

      const syncEntityFields = async (entityType, list) => {
        for (let idx = 0; idx < list.length; idx += 1) {
          const item = list[idx];
          const composite = `${entityType}:${item.fieldKey}`;
          incomingKeys.add(composite);
          const found = existingMap.get(composite);
          const payload = {
            label: item.label,
            description: item.description || null,
            fieldType: item.fieldType,
            options: item.options || [],
            validationRules: item.validationRules || {},
            required: item.required,
            searchable: item.searchable,
            filterable: item.filterable,
            visibleInList: item.visibleInList,
            visibleInDetails: item.visibleInDetails,
            visibleInForm: item.visibleInForm,
            defaultValue: item.defaultValue ?? null,
            displayOrder: item.displayOrder ?? idx,
            isActive: item.isActive !== false,
          };
          if (found) {
            await crmConfigRepository.updateField(found.id, workspaceId, payload, tx);
          } else {
            await crmConfigRepository.createField(
              { workspaceId, entityType, fieldKey: item.fieldKey, ...payload },
              tx
            );
          }
        }
      };

      await syncEntityFields('CONTACT', validated.contactFields);
      await syncEntityFields('LEAD', validated.leadFields);
      await syncEntityFields('QUOTATION', validated.quotationFields);

      // Archive fields removed during review instead of deleting historical data
      for (const oldField of existingFields) {
        if (!incomingKeys.has(`${oldField.entityType}:${oldField.fieldKey}`) && oldField.isActive) {
          await crmConfigRepository.updateField(oldField.id, workspaceId, { isActive: false }, tx);
        }
      }

      // Sync Lead Stages
      const existingStages = await crmConfigRepository.listLeadStages(workspaceId, {}, tx);
      const stageMap = new Map(existingStages.map((s) => [s.stageKey, s]));
      const incomingStageKeys = new Set();

      for (let idx = 0; idx < validated.leadStages.length; idx += 1) {
        const st = validated.leadStages[idx];
        incomingStageKeys.add(st.stageKey);
        const found = stageMap.get(st.stageKey);
        const stagePayload = {
          label: st.label,
          description: st.description || null,
          displayOrder: st.displayOrder ?? idx,
          colour: st.colour,
          isDefault: st.isDefault,
          isClosed: st.isClosed || st.outcome !== 'OPEN',
          outcome: st.outcome,
          isActive: st.isActive !== false,
        };
        if (found) {
          await crmConfigRepository.updateLeadStage(found.id, workspaceId, stagePayload, tx);
        } else {
          await crmConfigRepository.createLeadStage(
            { workspaceId, stageKey: st.stageKey, ...stagePayload },
            tx
          );
        }
      }
      for (const oldStage of existingStages) {
        if (!incomingStageKeys.has(oldStage.stageKey) && oldStage.isActive) {
          await crmConfigRepository.updateLeadStage(oldStage.id, workspaceId, { isActive: false }, tx);
        }
      }

      // Sync Activity Types
      const existingActs = await crmConfigRepository.listActivityTypes(workspaceId, {}, tx);
      const actMap = new Map(existingActs.map((a) => [a.activityKey, a]));
      const incomingActKeys = new Set();

      for (let idx = 0; idx < validated.activityTypes.length; idx += 1) {
        const act = validated.activityTypes[idx];
        incomingActKeys.add(act.activityKey);
        const found = actMap.get(act.activityKey);
        const actPayload = {
          label: act.label,
          description: act.description || null,
          defaultDuration: act.defaultDuration ?? null,
          icon: act.icon || 'Calendar',
          colour: act.colour || '#0f172a',
          displayOrder: act.displayOrder ?? idx,
          isActive: act.isActive !== false,
        };
        if (found) {
          await crmConfigRepository.updateActivityType(found.id, workspaceId, actPayload, tx);
        } else {
          await crmConfigRepository.createActivityType(
            { workspaceId, activityKey: act.activityKey, ...actPayload },
            tx
          );
        }
      }
      for (const oldAct of existingActs) {
        if (!incomingActKeys.has(oldAct.activityKey) && oldAct.isActive) {
          await crmConfigRepository.updateActivityType(oldAct.id, workspaceId, { isActive: false }, tx);
        }
      }
    });

    return this.getWorkspaceConfig(workspaceId);
  },

  // --- Individual Field CRUD ---
  async createField({ workspaceId, payload }) {
    const existing = await crmConfigRepository.findFieldByKey({
      workspaceId,
      entityType: payload.entityType,
      fieldKey: payload.fieldKey,
    });
    if (existing) {
      throw new ConflictError(
        `A ${payload.entityType.toLowerCase()} field with key "${payload.fieldKey}" already exists`,
        'DUPLICATE_FIELD_KEY'
      );
    }
    return crmConfigRepository.createField({ workspaceId, ...payload });
  },

  async updateField({ workspaceId, fieldId, payload }) {
    const existing = await crmConfigRepository.findFieldById(fieldId, workspaceId);
    if (!existing) throw new NotFoundError('Custom field not found');
    return crmConfigRepository.updateField(fieldId, workspaceId, payload);
  },

  async deleteOrArchiveField({ workspaceId, fieldId }) {
    const existing = await crmConfigRepository.findFieldById(fieldId, workspaceId);
    if (!existing) throw new NotFoundError('Custom field not found');

    const affectedCount = await crmConfigRepository.countRecordsUsingField({
      workspaceId,
      entityType: existing.entityType,
      fieldKey: existing.fieldKey,
    });

    if (affectedCount > 0) {
      const archived = await crmConfigRepository.updateField(
        fieldId,
        workspaceId,
        { isActive: false }
      );
      return { archived: true, affectedCount, field: archived };
    }

    await crmConfigRepository.deleteField(fieldId, workspaceId);
    return { archived: false, affectedCount: 0, field: null };
  },

  // --- Individual Lead Stage CRUD ---
  async createLeadStage({ workspaceId, payload }) {
    return db.transaction(async (tx) => {
      if (payload.isDefault) {
        await crmConfigRepository.clearDefaultLeadStage(workspaceId, tx);
      }
      return crmConfigRepository.createLeadStage({ workspaceId, ...payload }, tx);
    });
  },

  async updateLeadStage({ workspaceId, stageId, payload }) {
    const existing = await crmConfigRepository.findLeadStageById(stageId, workspaceId);
    if (!existing) throw new NotFoundError('Lead stage not found');
    return db.transaction(async (tx) => {
      if (payload.isDefault) {
        await crmConfigRepository.clearDefaultLeadStage(workspaceId, tx);
      }
      return crmConfigRepository.updateLeadStage(stageId, workspaceId, payload, tx);
    });
  },

  async deleteLeadStage({ workspaceId, stageId }) {
    const existing = await crmConfigRepository.findLeadStageById(stageId, workspaceId);
    if (!existing) throw new NotFoundError('Lead stage not found');
    if (existing.isDefault) {
      throw new BadRequestError('Cannot delete the default lead stage');
    }
    if (existing.outcome === 'WON' || existing.outcome === 'LOST') {
      const all = await crmConfigRepository.listLeadStages(workspaceId, { activeOnly: true });
      const sameOutcome = all.filter((s) => s.outcome === existing.outcome && s.id !== stageId);
      if (sameOutcome.length === 0) {
        throw new BadRequestError(`At least one ${existing.outcome} stage must remain active`);
      }
    }
    await crmConfigRepository.deleteLeadStage(stageId, workspaceId);
  },

  // --- Individual Activity Type CRUD ---
  async createActivityType({ workspaceId, payload }) {
    return crmConfigRepository.createActivityType({ workspaceId, ...payload });
  },

  async updateActivityType({ workspaceId, activityTypeId, payload }) {
    const existing = await crmConfigRepository.findActivityTypeById(activityTypeId, workspaceId);
    if (!existing) throw new NotFoundError('Activity type not found');
    return crmConfigRepository.updateActivityType(activityTypeId, workspaceId, payload);
  },

  async deleteActivityType({ workspaceId, activityTypeId }) {
    const existing = await crmConfigRepository.findActivityTypeById(activityTypeId, workspaceId);
    if (!existing) throw new NotFoundError('Activity type not found');
    await crmConfigRepository.deleteActivityType(activityTypeId, workspaceId);
  },
};

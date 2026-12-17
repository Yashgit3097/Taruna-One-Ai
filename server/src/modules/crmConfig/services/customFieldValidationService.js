import { z } from 'zod';
import { BadRequestError } from '../../../common/errors/AppError.js';

const emailCheck = z.string().email();
const urlCheck = z.string().url();

function validateSingleFieldValue(def, rawValue) {
  const isEmpty =
    rawValue === undefined ||
    rawValue === null ||
    rawValue === '' ||
    (Array.isArray(rawValue) && rawValue.length === 0);

  if (isEmpty) {
    if (def.required) {
      return { error: `${def.label} is required`, value: undefined };
    }
    return { value: null };
  }

  switch (def.fieldType) {
    case 'TEXT':
    case 'TEXTAREA': {
      const str = String(rawValue).trim();
      const maxLen = def.validationRules?.maxLength || (def.fieldType === 'TEXTAREA' ? 5000 : 500);
      if (str.length > maxLen) {
        return { error: `${def.label} exceeds maximum length of ${maxLen}` };
      }
      return { value: str };
    }

    case 'NUMBER':
    case 'CURRENCY': {
      const num = Number(rawValue);
      if (!Number.isFinite(num)) {
        return { error: `${def.label} must be a valid number` };
      }
      if (def.validationRules?.min !== undefined && num < def.validationRules.min) {
        return { error: `${def.label} must be at least ${def.validationRules.min}` };
      }
      if (def.validationRules?.max !== undefined && num > def.validationRules.max) {
        return { error: `${def.label} must be at most ${def.validationRules.max}` };
      }
      return { value: num };
    }

    case 'EMAIL': {
      const str = String(rawValue).trim().toLowerCase();
      if (!emailCheck.safeParse(str).success) {
        return { error: `${def.label} must be a valid email address` };
      }
      return { value: str };
    }

    case 'PHONE': {
      const str = String(rawValue).trim();
      if (str.length < 5 || str.length > 40) {
        return { error: `${def.label} must be a valid phone number` };
      }
      return { value: str };
    }

    case 'URL': {
      const str = String(rawValue).trim();
      if (!urlCheck.safeParse(str).success) {
        return { error: `${def.label} must be a valid URL` };
      }
      return { value: str };
    }

    case 'DATE':
    case 'DATETIME': {
      const d = new Date(rawValue);
      if (Number.isNaN(d.getTime())) {
        return { error: `${def.label} must be a valid date` };
      }
      return { value: def.fieldType === 'DATE' ? String(rawValue).slice(0, 10) : d.toISOString() };
    }

    case 'BOOLEAN':
    case 'CHECKBOX': {
      if (typeof rawValue === 'boolean') return { value: rawValue };
      if (rawValue === 'true') return { value: true };
      if (rawValue === 'false') return { value: false };
      return { error: `${def.label} must be a boolean` };
    }

    case 'SELECT':
    case 'RADIO': {
      const str = String(rawValue);
      const allowed = new Set((def.options || []).map((o) => String(o.value)));
      if (allowed.size > 0 && !allowed.has(str)) {
        return { error: `${def.label} has an invalid option "${str}"` };
      }
      return { value: str };
    }

    case 'MULTI_SELECT': {
      if (!Array.isArray(rawValue)) {
        return { error: `${def.label} must be an array of selected options` };
      }
      const allowed = new Set((def.options || []).map((o) => String(o.value)));
      const cleaned = [];
      for (const item of rawValue) {
        const str = String(item);
        if (allowed.size > 0 && !allowed.has(str)) {
          return { error: `${def.label} contains invalid option "${str}"` };
        }
        if (!cleaned.includes(str)) cleaned.push(str);
      }
      return { value: cleaned };
    }

    default:
      return { error: `Unsupported field type ${def.fieldType}` };
  }
}

export const customFieldValidationService = {
  /**
   * Validates customFields against active workspace field definitions.
   * Rejects unknown keys and preserves existing archived-field values safely.
   */
  validateAndMerge({ fieldDefinitions = [], incomingValues = {}, existingValues = {}, mode = 'create' }) {
    if (incomingValues === undefined || incomingValues === null) {
      if (mode === 'update') return { ...(existingValues || {}) };
      incomingValues = {};
    }

    if (typeof incomingValues !== 'object' || Array.isArray(incomingValues)) {
      throw new BadRequestError('customFields must be a JSON object', undefined, 'INVALID_CUSTOM_FIELDS');
    }

    const activeDefs = fieldDefinitions.filter((f) => f.isActive !== false);
    const activeByKey = new Map(activeDefs.map((f) => [f.fieldKey, f]));
    const allByKey = new Map(fieldDefinitions.map((f) => [f.fieldKey, f]));

    const details = {};
    const nextValues = mode === 'update' ? { ...(existingValues || {}) } : {};

    for (const key of Object.keys(incomingValues)) {
      const def = activeByKey.get(key);
      if (!def) {
        const archived = allByKey.get(key);
        if (archived && mode === 'update') {
          // Allow keeping untouched archived value if passed back unchanged
          if (JSON.stringify(incomingValues[key]) === JSON.stringify(existingValues?.[key])) {
            continue;
          }
        }
        details[key] = `Unknown or inactive custom field "${key}"`;
      }
    }

    for (const def of activeDefs) {
      const hasIncoming = Object.prototype.hasOwnProperty.call(incomingValues, def.fieldKey);
      if (mode === 'update' && !hasIncoming) {
        continue;
      }
      const rawVal = hasIncoming ? incomingValues[def.fieldKey] : def.defaultValue;
      const result = validateSingleFieldValue(def, rawVal);
      if (result.error) {
        details[def.fieldKey] = result.error;
      } else if (result.value !== undefined && result.value !== null) {
        nextValues[def.fieldKey] = result.value;
      } else if (hasIncoming && result.value === null) {
        delete nextValues[def.fieldKey];
      }
    }

    if (Object.keys(details).length > 0) {
      throw new BadRequestError('Custom field validation failed', details, 'CUSTOM_FIELD_VALIDATION_ERROR');
    }

    return nextValues;
  },
};

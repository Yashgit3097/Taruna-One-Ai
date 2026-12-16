import { GoogleGenAI } from '@google/genai';
import { env } from '../../../config/env.js';
import { AppError } from '../../../common/errors/AppError.js';
import { logger } from '../../../common/logger/logger.js';

export class AIProviderError extends AppError {
  constructor(message, statusCode = 502, code = 'AI_PROVIDER_ERROR') {
    super(message, statusCode, code);
  }
}

function getClient(apiKey) {
  if (!apiKey) {
    throw new AIProviderError(
      'Gemini API key is not configured on the server. Please set GEMINI_API_KEY in server/.env.',
      503,
      'AI_NOT_CONFIGURED'
    );
  }
  return new GoogleGenAI({ apiKey });
}

function extractUsage(response) {
  const meta = response?.usageMetadata;
  if (!meta) return null;
  return {
    inputTokens: meta.promptTokenCount ?? null,
    outputTokens: meta.candidatesTokenCount ?? null,
    totalTokens: meta.totalTokenCount ?? null,
  };
}

function sanitizeProviderError(err) {
  if (err instanceof AIProviderError) return err;
  logger.error('Gemini provider error', {
    name: err?.name,
    status: err?.status,
    message: err?.message,
  });
  const msg = String(err?.message || '');
  if (err?.name === 'AbortError' || msg.toLowerCase().includes('timeout')) {
    return new AIProviderError('AI provider request timed out. Please try again.', 504, 'AI_TIMEOUT');
  }
  if (msg.includes('API_KEY') || msg.includes('401') || msg.includes('403')) {
    return new AIProviderError('AI provider authentication failed. Check server GEMINI_API_KEY.', 502, 'AI_AUTH_ERROR');
  }
  if (msg.includes('429') || msg.toLowerCase().includes('quota')) {
    return new AIProviderError('AI provider rate limit reached. Please wait a moment and retry.', 429, 'AI_RATE_LIMIT');
  }
  if (err?.status === 404 || msg.includes('NOT_FOUND')) {
    return new AIProviderError('Configured AI model is unavailable. Check GEMINI_MODEL on the server.', 502, 'AI_MODEL_NOT_FOUND');
  }
  return new AIProviderError('AI provider is temporarily unavailable. Please try again.', 502, 'AI_PROVIDER_ERROR');
}

export function createGeminiProvider(config = {}) {
  const apiKey = config.apiKey ?? env.GEMINI_API_KEY;
  const model = config.model ?? env.GEMINI_MODEL;
  const maxOutputTokens = config.maxOutputTokens ?? env.AI_MAX_OUTPUT_TOKENS;
  const temperature = config.temperature ?? env.AI_TEMPERATURE;
  const timeoutMs = config.timeoutMs ?? env.AI_REQUEST_TIMEOUT_MS;

  return {
    name: 'gemini',
    model,

    async generate({ systemInstruction, contents, toolDeclarations = [] }) {
      const ai = getClient(apiKey);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            maxOutputTokens,
            temperature,
            abortSignal: controller.signal,
            ...(toolDeclarations.length > 0
              ? { tools: [{ functionDeclarations: toolDeclarations }] }
              : {}),
          },
        });

        const candidateContent = response?.candidates?.[0]?.content || null;
        const functionCalls = response?.functionCalls || [];
        return {
          text: functionCalls.length === 0 ? response?.text || '' : '',
          functionCalls,
          candidateContent,
          usage: extractUsage(response),
        };
      } catch (err) {
        throw sanitizeProviderError(err);
      } finally {
        clearTimeout(timer);
      }
    },

    async stream({ systemInstruction, contents, toolDeclarations = [], onChunk, signal }) {
      const ai = getClient(apiKey);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onExternalAbort = () => controller.abort();
      signal?.addEventListener('abort', onExternalAbort, { once: true });

      try {
        const responseStream = await ai.models.generateContentStream({
          model,
          contents,
          config: {
            systemInstruction,
            maxOutputTokens,
            temperature,
            abortSignal: controller.signal,
            ...(toolDeclarations.length > 0
              ? { tools: [{ functionDeclarations: toolDeclarations }] }
              : {}),
          },
        });

        let fullText = '';
        const functionCalls = [];
        let candidateParts = [];
        let usage = null;

        for await (const chunk of responseStream) {
          if (chunk.functionCalls?.length) {
            functionCalls.push(...chunk.functionCalls);
          } else if (chunk.text) {
            fullText += chunk.text;
            onChunk?.(chunk.text);
          }
          if (chunk.candidates?.[0]?.content?.parts?.length) {
            candidateParts.push(...chunk.candidates[0].content.parts);
          }
          const chunkUsage = extractUsage(chunk);
          if (chunkUsage) usage = chunkUsage;
        }

        return {
          text: fullText,
          functionCalls,
          candidateContent:
            candidateParts.length > 0 ? { role: 'model', parts: candidateParts } : null,
          usage,
        };
      } catch (err) {
        throw sanitizeProviderError(err);
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener('abort', onExternalAbort);
      }
    },
  };
}

export const defaultGeminiProvider = createGeminiProvider();

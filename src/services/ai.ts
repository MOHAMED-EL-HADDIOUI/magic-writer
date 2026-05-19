import { z } from 'zod';
import { sanitizeRequiredUserText, sanitizeTone, sanitizeUserText, getCsrfToken } from '../lib/security';
import { analytics } from '../lib/analytics';
import { getStoredAccountToken } from './account';

const API_BASE = '/api/ai';
const CLIENT_AUTH_TOKEN = sanitizeRequiredUserText(import.meta.env.VITE_AI_API_AUTH_TOKEN ?? '', 500);

const MAX_PROMPT_LENGTH = 10_000;
const MAX_DOCUMENT_LENGTH = 50_000;
const MAX_QUERY_LENGTH = 2_000;
const MAX_INSTRUCTION_LENGTH = 1_000;
const MAX_CHAT_MESSAGE_LENGTH = 2_000;
const MAX_CHAT_DOCUMENT_LENGTH = 20_000;
const MAX_ATTACHMENTS = 2;
const MAX_BASE64_LENGTH = 4_000_000;
const MAX_TOTAL_BASE64_LENGTH = 8_000_000;

const ALLOWED_FILE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/plain',
  'application/pdf',
]);

const sanitizedString = (maxLength: number) =>
  z.string().transform((value) => sanitizeUserText(value, maxLength));

const requiredSanitizedString = (maxLength: number) =>
  z
    .string()
    .transform((value) => sanitizeRequiredUserText(value, maxLength))
    .refine((value) => value.length > 0, 'Value is required');

const toneSchema = z.string().optional().transform((value) => sanitizeTone(value, 'Professional'));

const FilePayloadSchema = z.object({
  base64: z
    .string()
    .max(MAX_BASE64_LENGTH, 'File is too large')
    .regex(/^data:[\w/+.-]+;base64,[A-Za-z0-9+/=]+$/, 'Invalid file encoding'),
  mimeType: z.string().refine((mimeType) => ALLOWED_FILE_MIME_TYPES.has(mimeType), 'Unsupported file type'),
});

const GenerateDraftRequestSchema = z
  .object({
    prompt: sanitizedString(MAX_PROMPT_LENGTH).optional().default(''),
    files: z.array(FilePayloadSchema).max(MAX_ATTACHMENTS).optional().default([]),
  })
  .superRefine((value, ctx) => {
    if (value.prompt.trim().length === 0 && value.files.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Prompt or files are required',
        path: ['prompt'],
      });
    }

    const totalBase64Length = value.files.reduce((sum, file) => sum + file.base64.length, 0);
    if (totalBase64Length > MAX_TOTAL_BASE64_LENGTH) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Combined file payload is too large',
        path: ['files'],
      });
    }
  });

const RewriteRequestSchema = z.object({
  text: requiredSanitizedString(MAX_DOCUMENT_LENGTH),
  instruction: requiredSanitizedString(MAX_INSTRUCTION_LENGTH),
  context: sanitizedString(MAX_DOCUMENT_LENGTH),
  tone: toneSchema,
});

const ContinueRequestSchema = z.object({
  context: requiredSanitizedString(MAX_DOCUMENT_LENGTH),
  tone: toneSchema,
});

const AnalyzeRequestSchema = z.object({
  documentText: requiredSanitizedString(MAX_DOCUMENT_LENGTH),
  query: requiredSanitizedString(MAX_QUERY_LENGTH),
});

const SuggestionsRequestSchema = z.object({
  documentText: requiredSanitizedString(MAX_DOCUMENT_LENGTH),
  tone: toneSchema,
});

const GrammarRequestSchema = z.object({
  documentText: requiredSanitizedString(MAX_DOCUMENT_LENGTH),
});

const SuggestionSchema = z.object({
  id: z.string(),
  originalText: z.string(),
  suggestedText: z.string(),
  reason: z.string(),
});

const TextResponseSchema = z.object({
  text: z.string(),
});

const SuggestionsResponseSchema = z.object({
  suggestions: z.array(SuggestionSchema),
});

const ErrorResponseSchema = z.object({
  error: z.string(),
});

function getEndpointName(endpoint: string): string {
  const parts = endpoint.split('/').filter(Boolean);
  return parts[parts.length - 1] ?? endpoint;
}

const api = async <TResponse>(
  endpoint: string,
  body: unknown,
  requestSchema: z.ZodTypeAny,
  responseSchema: z.ZodSchema<TResponse>,
): Promise<TResponse> => {
  const validatedBody = requestSchema.parse(body);
  const headers: HeadersInit = { 'Content-Type': 'application/json' };
  if (CLIENT_AUTH_TOKEN) {
    headers.Authorization = `Bearer ${CLIENT_AUTH_TOKEN}`;
  }
  
  const csrfToken = await getCsrfToken();
  if (csrfToken) {
    headers['X-CSRF-Token'] = csrfToken;
  }
  // Session token is sent automatically via HttpOnly cookie
  // No need to manually include X-Account-Token header

  const endpointName = getEndpointName(endpoint);
  const requestStartedAt = Date.now();
  let response: Response;
  let payload: unknown;

  try {
    response = await fetch(endpoint, {
      method: 'POST',
      credentials: 'include', // Include HttpOnly cookies
      headers,
      body: JSON.stringify(validatedBody),
    });
    payload = await response.json().catch(() => ({ error: 'Request failed' }));
  } catch (error) {
    analytics.trackError(
      'ai_api_network_error',
      `${endpointName}: ${error instanceof Error ? error.message : 'Unknown error'}`,
    );
    throw error;
  }

  const durationMs = Date.now() - requestStartedAt;
  analytics.trackAIRequest('gemini', endpointName, response.ok);
  analytics.trackPerformance(`api_${endpointName}_latency_ms`, durationMs);

  if (!response.ok) {
    const parsedError = ErrorResponseSchema.safeParse(payload);
    throw new Error(parsedError.success ? parsedError.data.error : 'Request failed');
  }

  return responseSchema.parse(payload);
};

export async function generateDraft(prompt: string, files: File[] = []) {
  const filesData = await Promise.all(
    files.map(async (file) => {
      const base64 = await fileToBase64(file);
      return { base64, mimeType: file.type };
    }),
  );

  const response = await api(
    `${API_BASE}/generate-draft`,
    {
      prompt,
      files: filesData,
    },
    GenerateDraftRequestSchema,
    TextResponseSchema,
  );

  return sanitizeUserText(response.text, MAX_DOCUMENT_LENGTH);
}

export async function rewriteText(text: string, instruction: string, context: string, tone = 'Professional') {
  const response = await api(
    `${API_BASE}/rewrite`,
    {
      text,
      instruction,
      context,
      tone,
    },
    RewriteRequestSchema,
    TextResponseSchema,
  );

  return response.text.trim();
}

export async function continueWriting(context: string, tone = 'Professional') {
  const response = await api(
    `${API_BASE}/continue`,
    {
      context,
      tone,
    },
    ContinueRequestSchema,
    TextResponseSchema,
  );

  return response.text.trim() || '';
}

export async function deepAnalyze(documentText: string, query: string) {
  const response = await api(
    `${API_BASE}/analyze`,
    {
      documentText,
      query,
    },
    AnalyzeRequestSchema,
    TextResponseSchema,
  );

  return response.text || '';
}

export interface Suggestion {
  id: string;
  originalText: string;
  suggestedText: string;
  reason: string;
}

export interface AssistantHistoryMessage {
  role: 'user' | 'model';
  text: string;
}

const AssistantHistoryMessageSchema = z.object({
  role: z.enum(['user', 'model']),
  text: requiredSanitizedString(MAX_CHAT_MESSAGE_LENGTH),
});

const ChatRequestSchema = z.object({
  message: requiredSanitizedString(MAX_CHAT_MESSAGE_LENGTH),
  documentText: sanitizedString(MAX_CHAT_DOCUMENT_LENGTH),
  history: z.array(AssistantHistoryMessageSchema).max(10).optional().default([]),
});

export async function chatWithAssistant(payload: {
  message: string;
  documentText: string;
  history: AssistantHistoryMessage[];
}) {
  const response = await api(`${API_BASE}/chat`, payload, ChatRequestSchema, TextResponseSchema);
  return sanitizeUserText(response.text, MAX_CHAT_DOCUMENT_LENGTH);
}

export async function getSuggestions(documentText: string, tone = 'Professional'): Promise<Suggestion[]> {
  const safeText = sanitizeUserText(documentText, MAX_DOCUMENT_LENGTH);
  if (!safeText || safeText.length < 50) return [];

  const response = await api(
    `${API_BASE}/suggestions`,
    {
      documentText: safeText,
      tone,
    },
    SuggestionsRequestSchema,
    SuggestionsResponseSchema,
  );

  return response.suggestions;
}

export async function checkGrammar(documentText: string): Promise<Suggestion[]> {
  const safeText = sanitizeUserText(documentText, MAX_DOCUMENT_LENGTH);
  if (!safeText || safeText.length < 10) return [];

  const response = await api(
    `${API_BASE}/grammar`,
    {
      documentText: safeText,
    },
    GrammarRequestSchema,
    SuggestionsResponseSchema,
  );

  return response.suggestions;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (error) => reject(error);
  });
}

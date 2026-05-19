import { z } from 'zod';
import { sanitizeRequiredUserText, sanitizeUserText, getCsrfToken } from '../lib/security';
import { getStoredAccountToken } from './account';

const API_BASE = '/api/billing';
const CLIENT_AUTH_TOKEN = sanitizeRequiredUserText(import.meta.env.VITE_AI_API_AUTH_TOKEN ?? '', 500);

const BillingConfigSchema = z.object({
  provider: z.enum(['mock', 'stripe', 'disabled']),
  enabled: z.boolean(),
  plans: z.object({
    starter: z.boolean(),
    pro: z.boolean(),
    team: z.boolean(),
  }),
});

const EntitlementsResponseSchema = z.object({
  email: z.string(),
  provider: z.enum(['mock', 'stripe', 'disabled']),
  planId: z.enum(['starter', 'pro', 'team']),
  status: z.enum(['none', 'active', 'trialing', 'past_due', 'canceled', 'incomplete']),
  canUseProFeatures: z.boolean(),
  limits: z.object({
    aiDraftsPerMinute: z.number(),
    deepAnalysisPerMinute: z.number(),
    teamSeats: z.number(),
  }),
  updatedAt: z.number().nullable(),
});

const CheckoutRequestSchema = z.object({
  planId: z.enum(['starter', 'pro', 'team']),
  email: z
    .string()
    .optional()
    .transform((value) => sanitizeRequiredUserText(value ?? '', 254)),
  successPath: z.string().optional().transform((value) => sanitizeUserText(value ?? '/pricing?checkout=success', 200)),
  cancelPath: z.string().optional().transform((value) => sanitizeUserText(value ?? '/pricing?checkout=cancel', 200)),
});

const CheckoutResponseSchema = z.object({
  id: z.string(),
  url: z.string().url(),
});

const BillingPortalRequestSchema = z.object({
  returnPath: z.string().optional().transform((value) => sanitizeUserText(value ?? '/settings', 200)),
});

const BillingPortalResponseSchema = z.object({
  url: z.string().url(),
});

const ErrorResponseSchema = z.object({
  error: z.string(),
});

export type BillingConfig = z.infer<typeof BillingConfigSchema>;
export type BillingEntitlements = z.infer<typeof EntitlementsResponseSchema>;

export async function getBillingConfig(): Promise<BillingConfig> {
  const headers: HeadersInit = {};
  if (CLIENT_AUTH_TOKEN) {
    headers.Authorization = `Bearer ${CLIENT_AUTH_TOKEN}`;
  }
  // Session token is sent automatically via HttpOnly cookie

  const response = await fetch(`${API_BASE}/config`, {
    method: 'GET',
    credentials: 'include', // Include HttpOnly cookies
    headers,
  });

  const payload = await response.json().catch(() => ({ error: 'Failed to load billing config' }));
  if (!response.ok) {
    const parsedError = ErrorResponseSchema.safeParse(payload);
    throw new Error(parsedError.success ? parsedError.data.error : 'Failed to load billing config');
  }

  return BillingConfigSchema.parse(payload);
}

export async function createCheckoutSession(payload: {
  planId: 'starter' | 'pro' | 'team';
  email?: string;
  successPath?: string;
  cancelPath?: string;
}): Promise<{ id: string; url: string }> {
  const validatedPayload = CheckoutRequestSchema.parse(payload);
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };
  if (CLIENT_AUTH_TOKEN) {
    headers.Authorization = `Bearer ${CLIENT_AUTH_TOKEN}`;
  }
  const csrfToken = await getCsrfToken();
  if (csrfToken) {
    headers['X-CSRF-Token'] = csrfToken;
  }
  // Session token is sent automatically via HttpOnly cookie

  const response = await fetch(`${API_BASE}/checkout`, {
    method: 'POST',
    credentials: 'include', // Include HttpOnly cookies
    headers,
    body: JSON.stringify(validatedPayload),
  });

  const responsePayload = await response.json().catch(() => ({ error: 'Failed to create checkout session' }));
  if (!response.ok) {
    const parsedError = ErrorResponseSchema.safeParse(responsePayload);
    throw new Error(parsedError.success ? parsedError.data.error : 'Failed to create checkout session');
  }

  return CheckoutResponseSchema.parse(responsePayload);
}

export async function getBillingEntitlements(email?: string): Promise<BillingEntitlements> {
  const safeEmail = sanitizeRequiredUserText(email ?? '', 254);
  const headers: HeadersInit = {};
  if (CLIENT_AUTH_TOKEN) {
    headers.Authorization = `Bearer ${CLIENT_AUTH_TOKEN}`;
  }
  // Session token is sent automatically via HttpOnly cookie

  const query = safeEmail ? `?email=${encodeURIComponent(safeEmail)}` : '';
  const response = await fetch(`${API_BASE}/entitlements${query}`, {
    method: 'GET',
    credentials: 'include', // Include HttpOnly cookies
    headers,
  });

  const payload = await response.json().catch(() => ({ error: 'Failed to load billing entitlements' }));
  if (!response.ok) {
    const parsedError = ErrorResponseSchema.safeParse(payload);
    throw new Error(parsedError.success ? parsedError.data.error : 'Failed to load billing entitlements');
  }

  return EntitlementsResponseSchema.parse(payload);
}

export async function createBillingPortalSession(payload?: { returnPath?: string }): Promise<{ url: string }> {
  const validatedPayload = BillingPortalRequestSchema.parse(payload ?? {});
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };
  if (CLIENT_AUTH_TOKEN) {
    headers.Authorization = `Bearer ${CLIENT_AUTH_TOKEN}`;
  }
  const csrfToken = await getCsrfToken();
  if (csrfToken) {
    headers['X-CSRF-Token'] = csrfToken;
  }
  // Session token is sent automatically via HttpOnly cookie

  const response = await fetch(`${API_BASE}/portal`, {
    method: 'POST',
    credentials: 'include', // Include HttpOnly cookies
    headers,
    body: JSON.stringify(validatedPayload),
  });

  const responsePayload = await response.json().catch(() => ({ error: 'Failed to create billing portal session' }));
  if (!response.ok) {
    const parsedError = ErrorResponseSchema.safeParse(responsePayload);
    throw new Error(parsedError.success ? parsedError.data.error : 'Failed to create billing portal session');
  }

  return BillingPortalResponseSchema.parse(responsePayload);
}

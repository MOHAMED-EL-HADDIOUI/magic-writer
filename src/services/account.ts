import { z } from 'zod';
import { sanitizeRequiredUserText, getCsrfToken, clearCachedCsrfToken } from '../lib/security';

const API_BASE = '/api/account';
// Session tokens are now stored in HttpOnly cookies only (not localStorage)
// This prevents XSS attacks from stealing session tokens
const ACCOUNT_EMAIL_KEY = 'magic-writer-account-email';

const AccountEntitlementsSchema = z.object({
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

const AccountSessionResponseSchema = z.object({
  user: z.object({
    id: z.string(),
    email: z.string(),
    createdAt: z.number(),
  }),
  token: z.string(),
  expiresAt: z.number(),
  entitlements: AccountEntitlementsSchema,
});

const AccountMeResponseSchema = z.object({
  user: z.object({
    id: z.string(),
    email: z.string(),
    createdAt: z.number(),
  }),
  session: z.object({
    token: z.string(),
    expiresAt: z.number(),
  }),
  entitlements: AccountEntitlementsSchema,
});

const ErrorResponseSchema = z.object({
  error: z.string(),
});

export type AccountSession = z.infer<typeof AccountSessionResponseSchema>;
export type AccountProfile = z.infer<typeof AccountMeResponseSchema>;

function getJsonHeaders(extra: HeadersInit = {}): HeadersInit {
  return {
    'Content-Type': 'application/json',
    ...extra,
  };
}

// Session tokens are managed via HttpOnly cookies set by the server
// We only store the email for UI display purposes (non-sensitive)
function saveSessionEmail(email: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(ACCOUNT_EMAIL_KEY, email);
}

export function clearSessionToken(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(ACCOUNT_EMAIL_KEY);
  // Cookie is cleared by server via Set-Cookie header
}

export function getStoredAccountToken(): string {
  // Tokens are in HttpOnly cookies, not accessible to JavaScript
  // This function is kept for backward compatibility but returns empty string
  return '';
}

export function getStoredAccountEmail(): string {
  if (typeof window === 'undefined') return '';
  return sanitizeRequiredUserText(localStorage.getItem(ACCOUNT_EMAIL_KEY) ?? '', 254);
}

function getAccountHeaders(): HeadersInit {
  // No need to manually send token - browser automatically sends HttpOnly cookie
  // Remove X-Account-Token header as it's redundant and less secure
  return {};
}

async function handleErrorPayload(payload: unknown, fallback: string): Promise<never> {
  const parsedError = ErrorResponseSchema.safeParse(payload);
  throw new Error(parsedError.success ? parsedError.data.error : fallback);
}

export async function registerAccount(email: string, password: string): Promise<AccountSession> {
  const safeEmail = sanitizeRequiredUserText(email, 254);
  const safePassword = sanitizeRequiredUserText(password, 128);

  const csrfToken = await getCsrfToken();
  const headers = getJsonHeaders(csrfToken ? { 'X-CSRF-Token': csrfToken } : {});

  const response = await fetch(`${API_BASE}/register`, {
    method: 'POST',
    credentials: 'include', // Include cookies for session management
    headers,
    body: JSON.stringify({ email: safeEmail, password: safePassword }),
  });

  const payload = await response.json().catch(() => ({ error: 'Failed to register account' }));
  if (!response.ok) {
    await handleErrorPayload(payload, 'Failed to register account');
  }

  const session = AccountSessionResponseSchema.parse(payload);
  // Session token is now stored in HttpOnly cookie by server
  // Token is set as HttpOnly cookie by server, not stored in localStorage
  localStorage.setItem(ACCOUNT_EMAIL_KEY, session.user.email);
  clearCachedCsrfToken();
  return session;
}

export async function loginAccount(email: string, password: string): Promise<AccountSession> {
  const safeEmail = sanitizeRequiredUserText(email, 254);
  const safePassword = sanitizeRequiredUserText(password, 128);

  const csrfToken = await getCsrfToken();
  const headers = getJsonHeaders(csrfToken ? { 'X-CSRF-Token': csrfToken } : {});

  const response = await fetch(`${API_BASE}/login`, {
    method: 'POST',
    credentials: 'include', // Include cookies for session management
    headers,
    body: JSON.stringify({ email: safeEmail, password: safePassword }),
  });

  const payload = await response.json().catch(() => ({ error: 'Failed to login' }));
  if (!response.ok) {
    await handleErrorPayload(payload, 'Failed to login');
  }

  const session = AccountSessionResponseSchema.parse(payload);
  // Token is set as HttpOnly cookie by server, not stored in localStorage
  localStorage.setItem(ACCOUNT_EMAIL_KEY, session.user.email);
  clearCachedCsrfToken();
  return session;
}

export async function getCurrentAccount(): Promise<AccountProfile> {
  // No need to check token - browser sends HttpOnly cookie automatically
  const response = await fetch(`${API_BASE}/me`, {
    method: 'GET',
    credentials: 'include', // Include HttpOnly cookies in request
    headers: getAccountHeaders(),
  });

  const payload = await response.json().catch(() => ({ error: 'Failed to load account' }));
  if (!response.ok) {
    if (response.status === 401) {
      clearSessionToken();
    }
    await handleErrorPayload(payload, 'Failed to load account');
  }

  return AccountMeResponseSchema.parse(payload);
}

export async function logoutAccount(): Promise<void> {
  const csrfToken = await getCsrfToken();
  const headers = getAccountHeaders();
  if (csrfToken) {
    (headers as Record<string, string>)['X-CSRF-Token'] = csrfToken;
  }

  const response = await fetch(`${API_BASE}/logout`, {
    method: 'POST',
    credentials: 'include', // Include HttpOnly cookies in request
    headers,
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({ error: 'Failed to logout' }));
    await handleErrorPayload(payload, 'Failed to logout');
  }

  clearSessionToken();
  clearCachedCsrfToken();
}

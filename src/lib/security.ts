const CONTROL_CHAR_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const MULTI_SPACE_REGEX = /[ \t]{2,}/g;

export function normalizeInput(value: string): string {
  return value
    .normalize('NFKC')
    .replace(CONTROL_CHAR_REGEX, '')
    .replace(MULTI_SPACE_REGEX, ' ');
}

export function sanitizeUserText(value: string, maxLength: number): string {
  return normalizeInput(value).slice(0, maxLength);
}

export function sanitizeRequiredUserText(value: string, maxLength: number): string {
  return sanitizeUserText(value, maxLength).trim();
}

export function sanitizeSearchTerm(value: string, maxLength = 120): string {
  return sanitizeRequiredUserText(value, maxLength);
}

export function sanitizeRouteId(value: string | null | undefined): string | null {
  if (!value) return null;
  const normalized = value.trim();
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(normalized)
    ? normalized
    : null;
}

export function sanitizeTone(value: string | null | undefined, fallback = 'Professional'): string {
  const safeValue = sanitizeRequiredUserText(value ?? fallback, 60);
  return safeValue || fallback;
}

export function sanitizePlainTextFromHtml(value: string, maxLength: number): string {
  return sanitizeUserText(value.replace(/<[^>]*>/g, ''), maxLength);
}

export function sanitizeUrl(value: string): string {
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

export function getCookie(name: string): string {
  if (typeof document === 'undefined') return '';
  const match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
  return match ? decodeURIComponent(match[2]) : '';
}

let cachedCsrfToken = '';

export function clearCachedCsrfToken(): void {
  cachedCsrfToken = '';
}

export async function getCsrfToken(): Promise<string> {
  // If we already have a cached token, return it immediately
  if (cachedCsrfToken) {
    return cachedCsrfToken;
  }

  // Attempt to fetch authenticated CSRF token from server
  try {
    const response = await fetch('/api/csrf-token', {
      method: 'GET',
      credentials: 'include',
    });
    if (response.ok) {
      const data = await response.json();
      cachedCsrfToken = data.token;
      return cachedCsrfToken;
    }
  } catch (e) {
    console.error('Failed to fetch authenticated CSRF token:', e);
  }

  // If unauthenticated (returns 401) or request failed, fall back to double-submit cookie
  return getCookie('csrf_token');
}

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { spawn, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import { existsSync, rmSync } from 'node:fs';
import path from 'node:path';

let TEST_PORT = 0;
let BASE_URL = '';
let serverProcess: ChildProcess | null = null;
let TEST_STATE_FILE = '';

async function getAvailablePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        server.close(() => reject(new Error('Failed to determine test port')));
        return;
      }

      const port = address.port;
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(port);
      });
    });
  });
}

async function waitForServerReady(timeoutMs = 20_000): Promise<void> {
  const start = Date.now();

  while (Date.now() - start < timeoutMs) {
    try {
      const response = await fetch(`${BASE_URL}/api/ai/stats`);
      if (response.ok) {
        return;
      }
    } catch {
      // Ignore connection errors while the server is booting.
    }

    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  throw new Error(`Timed out waiting for API server on ${BASE_URL}`);
}

async function postJSON(path: string, body: unknown): Promise<Response> {
  return fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    credentials: 'include', // Include cookies for session management
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function postJSONWithHeaders(path: string, body: unknown, headers: Record<string, string>): Promise<Response> {
  return fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    credentials: 'include', // Include cookies for session management
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

async function getWithCredentials(path: string): Promise<Response> {
  return fetch(`${BASE_URL}${path}`, {
    method: 'GET',
    credentials: 'include', // Include cookies for session management
  });
}

async function getWithCookie(path: string, cookie: string): Promise<Response> {
  return fetch(`${BASE_URL}${path}`, {
    method: 'GET',
    headers: { Cookie: cookie },
  });
}

async function postJSONWithCookie(path: string, body: unknown, cookie: string): Promise<Response> {
  return fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify(body),
  });
}

function extractSessionCookie(response: Response): string {
  const setCookie = response.headers.get('set-cookie');
  if (!setCookie) return '';
  // Extract just the session_token cookie (format: session_token=value; HttpOnly; ...)
  const match = setCookie.match(/session_token=[^;]+/);
  return match ? match[0] : '';
}

async function registerAndLogin(email: string, password: string): Promise<string> {
  const response = await postJSON('/api/account/register', { email, password });
  return extractSessionCookie(response);
}

beforeAll(async () => {
  TEST_PORT = await getAvailablePort();
  BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
  TEST_STATE_FILE = path.join(process.cwd(), 'server', '.data', `test-state-${TEST_PORT}.json`);

  if (existsSync(TEST_STATE_FILE)) {
    rmSync(TEST_STATE_FILE, { force: true });
  }

  serverProcess = spawn('npm run server', {
    shell: true,
    cwd: process.cwd(),
    env: {
      ...process.env,
      NODE_ENV: 'test',
      PORT: String(TEST_PORT),
      GEMINI_API_KEY: 'test-key-not-used',
      BILLING_PROVIDER: 'mock',
      APP_STATE_FILE: TEST_STATE_FILE,
    },
    stdio: 'ignore',
  });

  await waitForServerReady();
}, 40_000);

afterAll(async () => {
  if (!serverProcess) return;

  await new Promise<void>((resolve) => {
    const processToStop = serverProcess;
    if (!processToStop) {
      resolve();
      return;
    }

    processToStop.once('exit', () => resolve());

    try {
      processToStop.kill();
    } catch {
      resolve();
      return;
    }

    setTimeout(() => {
      if (!processToStop.killed) {
        processToStop.kill('SIGKILL');
      }
      resolve();
    }, 3_000);
  });

  if (TEST_STATE_FILE && existsSync(TEST_STATE_FILE)) {
    rmSync(TEST_STATE_FILE, { force: true });
  }
}, 10_000);

describe('API Validation', () => {
  it('does not expose x-powered-by and sets no-store cache policy', async () => {
    const response = await postJSON('/api/ai/chat', {});
    expect(response.headers.get('x-powered-by')).toBeNull();
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('returns 415 for non-JSON content type on AI endpoint', async () => {
    const response = await fetch(`${BASE_URL}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: 'hello',
    });

    expect(response.status).toBe(415);
  });

  it('returns 415 for non-JSON content type on billing endpoint', async () => {
    const response = await fetch(`${BASE_URL}/api/billing/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: 'hello',
    });

    expect(response.status).toBe(415);
  });

  it('returns 415 for non-JSON content type on analytics endpoint', async () => {
    const response = await fetch(`${BASE_URL}/api/analytics/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: 'hello',
    });

    expect(response.status).toBe(415);
  });

  it('returns 400 for malformed JSON payload', async () => {
    const response = await fetch(`${BASE_URL}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{',
    });

    expect(response.status).toBe(400);
    const payload = (await response.json()) as { error?: string };
    expect(payload.error).toContain('Invalid JSON payload');
  });

  it('returns 413 for oversized JSON payload', async () => {
    const oversizedBody = JSON.stringify({
      message: 'A'.repeat(11 * 1024 * 1024),
      documentText: '',
      history: [],
    });

    const response = await fetch(`${BASE_URL}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: oversizedBody,
    });

    expect(response.status).toBe(413);
    const payload = (await response.json()) as { error?: string };
    expect(payload.error).toBe('Payload too large');
  });

  it('returns JSON 404 payload for unknown /api endpoint', async () => {
    const response = await fetch(`${BASE_URL}/api/not-found`);
    expect(response.status).toBe(404);
    const payload = (await response.json()) as { error?: string };
    expect(payload.error).toBe('Not found');
  });

  it.each([
    '/api/ai/generate-draft',
    '/api/ai/rewrite',
    '/api/ai/continue',
    '/api/ai/analyze',
    '/api/ai/suggestions',
    '/api/ai/grammar',
    '/api/ai/chat',
  ])('returns 400 for invalid payload on %s', async (endpoint) => {
    const response = await postJSON(endpoint, {});
    expect(response.status).toBe(400);
  });

  it('returns billing config payload', async () => {
    const response = await fetch(`${BASE_URL}/api/billing/config`);
    expect(response.status).toBe(200);
    const payload = (await response.json()) as {
      provider?: string;
      enabled?: boolean;
      plans?: Record<string, boolean>;
    };
    expect(payload.provider).toBe('mock');
    expect(payload.enabled).toBe(true);
    expect(payload.plans?.starter).toBe(true);
    expect(payload.plans?.pro).toBe(true);
    expect(payload.plans?.team).toBe(true);
  });

  it('returns 400 for invalid checkout payload', async () => {
    const response = await postJSON('/api/billing/checkout', { planId: 'enterprise' });
    expect(response.status).toBe(400);
  });

  it('returns mock checkout session', async () => {
    const response = await postJSON('/api/billing/checkout', { planId: 'pro', email: 'writer@example.com' });
    expect(response.status).toBe(200);
    const payload = (await response.json()) as { id?: string; url?: string };
    expect(payload.id).toContain('mock_');
    expect(payload.url).toContain('/pricing?mockCheckout=1&plan=pro');
  });

  it('returns starter entitlements when subscription is missing', async () => {
    // Register and login to get authenticated session
    const sessionCookie = await registerAndLogin('new-user@example.com', 'password123');

    const response = await getWithCookie('/api/billing/entitlements?email=new-user@example.com', sessionCookie);
    expect(response.status).toBe(200);
    const payload = (await response.json()) as {
      planId?: string;
      status?: string;
      canUseProFeatures?: boolean;
    };
    expect(payload.planId).toBe('starter');
    expect(payload.status).toBe('none');
    expect(payload.canUseProFeatures).toBe(false);
  });

  it('returns active entitlements after mock checkout', async () => {
    // Register and login first
    const sessionCookie = await registerAndLogin('active-user@example.com', 'password123');

    await postJSON('/api/billing/checkout', { planId: 'pro', email: 'active-user@example.com' });
    const response = await getWithCookie('/api/billing/entitlements?email=active-user@example.com', sessionCookie);
    expect(response.status).toBe(200);
    const payload = (await response.json()) as {
      planId?: string;
      status?: string;
      canUseProFeatures?: boolean;
    };
    expect(payload.planId).toBe('pro');
    expect(payload.status).toBe('active');
    expect(payload.canUseProFeatures).toBe(true);
  });

  it('updates entitlements via webhook payload', async () => {
    const webhookResponse = await postJSON('/api/billing/webhook', {
      eventType: 'customer.subscription.updated',
      data: {
        email: 'webhook-user@example.com',
        planId: 'team',
        status: 'active',
      },
    });
    expect(webhookResponse.status).toBe(200);

    // Register and login to check entitlements
    const sessionCookie = await registerAndLogin('webhook-user@example.com', 'password123');

    const response = await getWithCookie('/api/billing/entitlements?email=webhook-user@example.com', sessionCookie);
    expect(response.status).toBe(200);
    const payload = (await response.json()) as {
      planId?: string;
      status?: string;
      canUseProFeatures?: boolean;
      limits?: { teamSeats?: number };
    };
    expect(payload.planId).toBe('team');
    expect(payload.status).toBe('active');
    expect(payload.canUseProFeatures).toBe(true);
    expect(payload.limits?.teamSeats).toBe(10);
  });

  it('accepts analytics events', async () => {
    const analyticsResponse = await postJSON('/api/analytics/event', {
      category: 'engagement',
      action: 'page_view',
      label: 'pricing',
      page: '/pricing',
      metadata: { source: 'test' },
    });
    expect(analyticsResponse.status).toBe(200);
    const payload = (await analyticsResponse.json()) as { received?: boolean };
    expect(payload.received).toBe(true);
  });

  it('rejects invalid analytics payload', async () => {
    const analyticsResponse = await postJSON('/api/analytics/event', {
      category: 'engagement',
      action: '',
      page: '/pricing',
    });
    expect(analyticsResponse.status).toBe(400);
  });

  it('deduplicates webhook events by eventId', async () => {
    const firstWebhook = await postJSON('/api/billing/webhook', {
      eventId: 'evt_dedupe_1',
      eventType: 'customer.subscription.updated',
      data: {
        email: 'dedupe-user@example.com',
        planId: 'pro',
        status: 'active',
      },
    });
    expect(firstWebhook.status).toBe(200);
    const firstPayload = (await firstWebhook.json()) as { duplicate?: boolean };
    expect(firstPayload.duplicate).toBe(false);

    const duplicateWebhook = await postJSON('/api/billing/webhook', {
      eventId: 'evt_dedupe_1',
      eventType: 'customer.subscription.deleted',
      data: {
        email: 'dedupe-user@example.com',
        planId: 'pro',
        status: 'canceled',
      },
    });
    expect(duplicateWebhook.status).toBe(200);
    const duplicatePayload = (await duplicateWebhook.json()) as { duplicate?: boolean };
    expect(duplicatePayload.duplicate).toBe(true);

    // Register and login to check entitlements
    const sessionCookie = await registerAndLogin('dedupe-user@example.com', 'password123');

    const response = await getWithCookie('/api/billing/entitlements?email=dedupe-user@example.com', sessionCookie);
    expect(response.status).toBe(200);
    const payload = (await response.json()) as { status?: string; canUseProFeatures?: boolean };
    expect(payload.status).toBe('active');
    expect(payload.canUseProFeatures).toBe(true);
  });

  it('blocks deep analysis on starter plan when unauthenticated', async () => {
    const response = await postJSON('/api/ai/analyze', {
      documentText: 'This is a long enough document for deep analysis checks.',
      query: 'Analyze structure and argument quality.',
    });
    expect(response.status).toBe(401); // Unauthenticated requests return 401
  });
});

describe('Account API', () => {
  it('registers and authenticates account with session token', async () => {
    const registerResponse = await postJSON('/api/account/register', {
      email: 'account-user@example.com',
      password: 'password123',
    });
    expect(registerResponse.status).toBe(201);
    const registerPayload = (await registerResponse.json()) as { user?: { email?: string } };
    expect(registerPayload.user?.email).toBe('account-user@example.com');

    const sessionCookie = extractSessionCookie(registerResponse);
    expect(sessionCookie).toBeTruthy();

    const meResponse = await getWithCookie('/api/account/me', sessionCookie);
    expect(meResponse.status).toBe(200);
    const mePayload = (await meResponse.json()) as { user?: { email?: string } };
    expect(mePayload.user?.email).toBe('account-user@example.com');
  });

  it('logs out and invalidates account session', async () => {
    const registerResponse = await postJSON('/api/account/register', {
      email: 'logout-user@example.com',
      password: 'password123',
    });
    const sessionCookie = extractSessionCookie(registerResponse);

    const logoutResponse = await postJSONWithCookie('/api/account/logout', {}, sessionCookie);
    expect(logoutResponse.status).toBe(200);

    const meResponse = await getWithCookie('/api/account/me', sessionCookie);
    expect(meResponse.status).toBe(401);
  });

  it('rejects invalid account login credentials', async () => {
    await postJSON('/api/account/register', {
      email: 'login-user@example.com',
      password: 'password123',
    });

    const loginResponse = await postJSON('/api/account/login', {
      email: 'login-user@example.com',
      password: 'wrong-password',
    });
    expect(loginResponse.status).toBe(401);
  });

  it('opens mock billing portal for paid authenticated accounts', async () => {
    const registerResponse = await postJSON('/api/account/register', {
      email: 'portal-user@example.com',
      password: 'password123',
    });
    expect(registerResponse.status).toBe(201);
    const sessionCookie = extractSessionCookie(registerResponse);

    const deniedResponse = await postJSONWithCookie('/api/billing/portal', {}, sessionCookie);
    expect(deniedResponse.status).toBe(403);

    const checkoutResponse = await postJSON('/api/billing/checkout', {
      planId: 'pro',
      email: 'portal-user@example.com',
    });
    expect(checkoutResponse.status).toBe(200);

    const portalResponse = await postJSONWithCookie('/api/billing/portal', { returnPath: '/settings' }, sessionCookie);
    expect(portalResponse.status).toBe(200);
    const portalPayload = (await portalResponse.json()) as { url?: string };
    expect(portalPayload.url).toContain('/pricing?mockPortal=1');
  });

  it('gates business metrics to Team entitlements and returns metrics for Team accounts', async () => {
    const registerResponse = await postJSON('/api/account/register', {
      email: 'metrics-user@example.com',
      password: 'password123',
    });
    expect(registerResponse.status).toBe(201);
    const sessionCookie = extractSessionCookie(registerResponse);

    const deniedResponse = await getWithCookie('/api/business/metrics', sessionCookie);
    expect(deniedResponse.status).toBe(403);

    const checkoutResponse = await postJSON('/api/billing/checkout', {
      planId: 'team',
      email: 'metrics-user@example.com',
    });
    expect(checkoutResponse.status).toBe(200);

    await postJSON('/api/analytics/event', {
      category: 'engagement',
      action: 'page_view',
      label: 'pricing',
      page: '/pricing',
      metadata: { source: 'test' },
    });
    await postJSON('/api/analytics/event', {
      category: 'engagement',
      action: 'pricing_plan_selected',
      label: 'team',
      page: '/pricing',
      metadata: { source: 'test' },
    });
    await postJSON('/api/analytics/event', {
      category: 'engagement',
      action: 'checkout_session_created',
      label: 'team',
      page: '/pricing',
      metadata: { source: 'test' },
    });

    const parseErrorWebhookResponse = await postJSON('/api/billing/webhook', {});
    expect(parseErrorWebhookResponse.status).toBe(400);
    const invalidPayloadWebhookResponse = await postJSON('/api/billing/webhook', {
      eventType: 'customer.subscription.updated',
      data: {},
    });
    expect(invalidPayloadWebhookResponse.status).toBe(400);

    const metricsResponse = await getWithCookie('/api/business/metrics', sessionCookie);
    expect(metricsResponse.status).toBe(200);
    const metricsPayload = (await metricsResponse.json()) as {
      accounts?: { total?: number; conversionRatePct?: number };
      subscriptions?: { plans?: { team?: number } };
      revenue?: {
        mrrUsd?: number;
        arrUsd?: number;
        netMrrDeltaThisWeekUsd?: number;
        netMrrDeltaPreviousWeekUsd?: number;
        mrrWeekOverWeekDeltaUsd?: number;
        trendWeekly?: Array<{ weekStart?: number; netMrrDeltaUsd?: number }>;
      };
      funnel?: {
        pageViewsPricing?: number;
        planSelections?: number;
        checkoutSessionsCreated?: number;
        trendWeekly?: Array<{ weekStart?: number; checkoutSessionsCreated?: number }>;
        topActions?: Array<{ action?: string; count?: number }>;
      };
      cohorts?: {
        windowWeeks?: number;
        overallSignupToPaidPct?: number;
        signupToPaidWeekly?: Array<{
          weekStart?: number;
          signups?: number;
          paidActive?: number;
          conversionRatePct?: number;
        }>;
      };
      webhooks?: {
        totalReceived?: number;
        processedEvents?: number;
        duplicateEvents?: number;
        signatureFailures?: number;
        parseErrors?: number;
        invalidPayload?: number;
        processingErrors?: number;
        duplicateRatePct?: number;
        processingErrorRatePct?: number;
        successRatePct?: number;
      };
    };
    expect((metricsPayload.accounts?.total ?? 0) > 0).toBe(true);
    expect((metricsPayload.accounts?.conversionRatePct ?? 0) > 0).toBe(true);
    expect((metricsPayload.subscriptions?.plans?.team ?? 0) > 0).toBe(true);
    expect((metricsPayload.revenue?.mrrUsd ?? 0) >= 49).toBe(true);
    expect((metricsPayload.revenue?.arrUsd ?? 0) >= 588).toBe(true);
    expect(metricsPayload.revenue?.trendWeekly?.length).toBe(8);
    expect(typeof metricsPayload.revenue?.netMrrDeltaThisWeekUsd).toBe('number');
    expect(typeof metricsPayload.revenue?.netMrrDeltaPreviousWeekUsd).toBe('number');
    expect(typeof metricsPayload.revenue?.mrrWeekOverWeekDeltaUsd).toBe('number');
    expect((metricsPayload.funnel?.pageViewsPricing ?? 0) > 0).toBe(true);
    expect((metricsPayload.funnel?.planSelections ?? 0) > 0).toBe(true);
    expect((metricsPayload.funnel?.checkoutSessionsCreated ?? 0) > 0).toBe(true);
    expect(metricsPayload.funnel?.trendWeekly?.length).toBe(8);
    expect(metricsPayload.funnel?.trendWeekly?.some((week) => (week.checkoutSessionsCreated ?? 0) > 0)).toBe(true);
    expect((metricsPayload.funnel?.topActions?.length ?? 0) > 0).toBe(true);
    expect(metricsPayload.cohorts?.windowWeeks).toBe(12);
    expect(metricsPayload.cohorts?.signupToPaidWeekly?.length).toBe(12);
    expect(typeof metricsPayload.cohorts?.overallSignupToPaidPct).toBe('number');
    expect((metricsPayload.webhooks?.totalReceived ?? 0) > 0).toBe(true);
    expect((metricsPayload.webhooks?.processedEvents ?? 0) > 0).toBe(true);
    expect((metricsPayload.webhooks?.duplicateEvents ?? 0) > 0).toBe(true);
    expect((metricsPayload.webhooks?.parseErrors ?? 0) > 0).toBe(true);
    expect((metricsPayload.webhooks?.invalidPayload ?? 0) > 0).toBe(true);
    expect(typeof metricsPayload.webhooks?.duplicateRatePct).toBe('number');
    expect(typeof metricsPayload.webhooks?.processingErrorRatePct).toBe('number');
    expect(typeof metricsPayload.webhooks?.successRatePct).toBe('number');
  });
});

describe('API Rate Limiting', () => {
  it('enforces starter plan quotas on AI draft endpoints', async () => {
    const statuses: number[] = [];
    let observedPlanQuotaLimit = '';

    for (let i = 0; i < 15; i += 1) {
      const response = await postJSON('/api/ai/rewrite', {});
      statuses.push(response.status);
      observedPlanQuotaLimit = observedPlanQuotaLimit || response.headers.get('X-Plan-Quota-Limit') || '';
      if (response.status === 429) {
        const payload = (await response.json()) as { error?: string };
        expect(payload.error).toContain('Plan quota exceeded');
        break;
      }
    }

    expect(observedPlanQuotaLimit).toBe('10');
    expect(statuses.some((status) => status === 400)).toBe(true);
    expect(statuses.some((status) => status === 429)).toBe(true);
  });

  it('enforces endpoint-specific limit on generate-draft', async () => {
    const statuses: number[] = [];
    const rateLimitHeaders: string[] = [];

    for (let i = 0; i < 30; i += 1) {
      const response = await postJSON('/api/ai/generate-draft', {});
      statuses.push(response.status);
      rateLimitHeaders.push(response.headers.get('X-RateLimit-Limit') ?? '');

      if (response.status === 429) {
        break;
      }
    }

    expect(rateLimitHeaders.some((value) => value === '20')).toBe(true);
    expect(statuses.some((status) => status === 429)).toBe(true);
  });

  it('returns 429 when stats endpoint exceeds limit', async () => {
    const statuses: number[] = [];
    let retryAfterHeader = '';
    let observedLimit = '';

    for (let i = 0; i < 70; i += 1) {
      const response = await fetch(`${BASE_URL}/api/ai/stats`);
      statuses.push(response.status);
      observedLimit = observedLimit || response.headers.get('X-RateLimit-Limit') || '';

      if (response.status === 429) {
        retryAfterHeader = response.headers.get('Retry-After') ?? '';
        break;
      }
    }

    expect(statuses.some((status) => status === 200)).toBe(true);
    expect(statuses.some((status) => status === 429)).toBe(true);
    expect(observedLimit).toBe('60');
    expect(retryAfterHeader).not.toBe('');
  });

  it('applies default /api rate limit to unknown endpoints', async () => {
    const statuses: number[] = [];
    let observedLimit = '';
    let sawRetryAfter = false;

    for (let i = 0; i < 70; i += 1) {
      const response = await fetch(`${BASE_URL}/api/non-existent-endpoint`);
      statuses.push(response.status);
      observedLimit = observedLimit || response.headers.get('X-RateLimit-Limit') || '';

      if (response.status === 429) {
        sawRetryAfter = (response.headers.get('Retry-After') ?? '') !== '';
        break;
      }
    }

    expect(observedLimit).toBe('60');
    expect(statuses.some((status) => status === 404)).toBe(true);
    expect(statuses.some((status) => status === 429)).toBe(true);
    expect(sawRetryAfter).toBe(true);
  });
});

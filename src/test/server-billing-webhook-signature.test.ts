import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { spawn, type ChildProcess } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { existsSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import path from 'node:path';

let TEST_PORT = 0;
let BASE_URL = '';
let TEST_STATE_FILE = '';
let serverProcess: ChildProcess | null = null;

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
      // Ignore until server boots.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Timed out waiting for API server on ${BASE_URL}`);
}

function buildStripeSignature(payload: string, secret: string): string {
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = createHmac('sha256', secret).update(`${timestamp}.${payload}`).digest('hex');
  return `t=${timestamp},v1=${signature}`;
}

async function postJSON(path: string, body: unknown): Promise<Response> {
  return fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function getWithCredentials(path: string): Promise<Response> {
  return fetch(`${BASE_URL}${path}`, {
    method: 'GET',
    credentials: 'include',
  });
}

async function getWithCookie(path: string, cookie: string): Promise<Response> {
  return fetch(`${BASE_URL}${path}`, {
    method: 'GET',
    headers: { Cookie: cookie },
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
  TEST_STATE_FILE = path.join(process.cwd(), 'server', '.data', `test-state-webhook-${TEST_PORT}.json`);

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
      BILLING_PROVIDER: 'stripe',
      STRIPE_SECRET_KEY: 'sk_live_demo_12345',
      STRIPE_WEBHOOK_SECRET: 'whsec_demo_signature_secret',
      STRIPE_PRICE_PRO: 'price_pro_live_123',
      APP_STATE_FILE: TEST_STATE_FILE,
    },
    stdio: 'ignore',
  });

  await waitForServerReady();
}, 40_000);

afterAll(async () => {
  if (serverProcess) {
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
  }

  if (TEST_STATE_FILE && existsSync(TEST_STATE_FILE)) {
    rmSync(TEST_STATE_FILE, { force: true });
  }
}, 10_000);

describe('Billing webhook signature enforcement', () => {
  it('rejects missing Stripe signature header', async () => {
    const response = await fetch(`${BASE_URL}/api/billing/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'customer.subscription.updated',
        data: {
          object: {
            customer_email: 'missing-sig@example.com',
            status: 'active',
            items: {
              data: [{ price: { id: 'price_pro_live_123' } }],
            },
          },
        },
      }),
    });

    expect(response.status).toBe(401);
  });

  it('rejects invalid Stripe signature header', async () => {
    const response = await fetch(`${BASE_URL}/api/billing/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Stripe-Signature': 't=1,v1=invalid',
      },
      body: JSON.stringify({
        type: 'customer.subscription.updated',
        data: {
          object: {
            customer_email: 'invalid-sig@example.com',
            status: 'active',
            items: {
              data: [{ price: { id: 'price_pro_live_123' } }],
            },
          },
        },
      }),
    });

    expect(response.status).toBe(403);
  });

  it('accepts valid Stripe signature and updates entitlements', async () => {
    const payload = JSON.stringify({
      id: 'evt_valid_sig_1',
      type: 'customer.subscription.updated',
      data: {
        object: {
          customer_email: 'valid-sig@example.com',
          status: 'active',
          customer: 'cus_123',
          id: 'sub_123',
          items: {
            data: [{ price: { id: 'price_pro_live_123' } }],
          },
        },
      },
    });
    const signature = buildStripeSignature(payload, 'whsec_demo_signature_secret');

    const webhookResponse = await fetch(`${BASE_URL}/api/billing/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Stripe-Signature': signature,
      },
      body: payload,
    });
    expect(webhookResponse.status).toBe(200);

    // Register and login to check entitlements
    const sessionCookie = await registerAndLogin('valid-sig@example.com', 'password123');

    const entitlementResponse = await getWithCookie('/api/billing/entitlements?email=valid-sig@example.com', sessionCookie);
    expect(entitlementResponse.status).toBe(200);
    const entitlementPayload = (await entitlementResponse.json()) as {
      planId?: string;
      canUseProFeatures?: boolean;
      status?: string;
    };
    expect(entitlementPayload.planId).toBe('pro');
    expect(entitlementPayload.status).toBe('active');
    expect(entitlementPayload.canUseProFeatures).toBe(true);
  });

  it('ignores duplicate Stripe webhook events with the same id', async () => {
    const firstPayload = JSON.stringify({
      id: 'evt_duplicate_sig_1',
      type: 'customer.subscription.updated',
      data: {
        object: {
          customer_email: 'duplicate-sig@example.com',
          status: 'active',
          customer: 'cus_dupe_1',
          id: 'sub_dupe_1',
          items: {
            data: [{ price: { id: 'price_pro_live_123' } }],
          },
        },
      },
    });
    const firstSignature = buildStripeSignature(firstPayload, 'whsec_demo_signature_secret');

    const firstResponse = await fetch(`${BASE_URL}/api/billing/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Stripe-Signature': firstSignature,
      },
      body: firstPayload,
    });
    expect(firstResponse.status).toBe(200);
    const firstResponsePayload = (await firstResponse.json()) as { duplicate?: boolean };
    expect(firstResponsePayload.duplicate).toBe(false);

    const duplicatePayload = JSON.stringify({
      id: 'evt_duplicate_sig_1',
      type: 'customer.subscription.deleted',
      data: {
        object: {
          customer_email: 'duplicate-sig@example.com',
          status: 'canceled',
          customer: 'cus_dupe_1',
          id: 'sub_dupe_1',
          items: {
            data: [{ price: { id: 'price_pro_live_123' } }],
          },
        },
      },
    });
    const duplicateSignature = buildStripeSignature(duplicatePayload, 'whsec_demo_signature_secret');

    const duplicateResponse = await fetch(`${BASE_URL}/api/billing/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Stripe-Signature': duplicateSignature,
      },
      body: duplicatePayload,
    });
    expect(duplicateResponse.status).toBe(200);
    const duplicateResponsePayload = (await duplicateResponse.json()) as { duplicate?: boolean };
    expect(duplicateResponsePayload.duplicate).toBe(true);

    // Register and login to check entitlements
    const sessionCookie = await registerAndLogin('duplicate-sig@example.com', 'password123');

    const entitlementResponse = await getWithCookie('/api/billing/entitlements?email=duplicate-sig@example.com', sessionCookie);
    expect(entitlementResponse.status).toBe(200);
    const entitlementPayload = (await entitlementResponse.json()) as { status?: string; canUseProFeatures?: boolean };
    expect(entitlementPayload.status).toBe('active');
    expect(entitlementPayload.canUseProFeatures).toBe(true);
  });

  it('exposes webhook health counters via business metrics for Team accounts', async () => {
    const payload = JSON.stringify({
      eventId: 'evt_team_metrics_1',
      eventType: 'customer.subscription.updated',
      data: {
        email: 'team-metrics@example.com',
        planId: 'team',
        status: 'active',
      },
    });
    const signature = buildStripeSignature(payload, 'whsec_demo_signature_secret');

    const webhookResponse = await fetch(`${BASE_URL}/api/billing/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Stripe-Signature': signature,
      },
      body: payload,
    });
    expect(webhookResponse.status).toBe(200);

    // Register and login to check metrics
    const sessionCookie = await registerAndLogin('team-metrics@example.com', 'password123');

    const metricsResponse = await getWithCookie('/api/business/metrics', sessionCookie);
    expect(metricsResponse.status).toBe(200);
    const metricsPayload = (await metricsResponse.json()) as {
      webhooks?: {
        totalReceived?: number;
        processedEvents?: number;
        signatureFailures?: number;
        duplicateEvents?: number;
      };
      cohorts?: {
        signupToPaidWeekly?: Array<{ signups?: number }>;
      };
    };
    expect((metricsPayload.webhooks?.totalReceived ?? 0) > 0).toBe(true);
    expect((metricsPayload.webhooks?.processedEvents ?? 0) > 0).toBe(true);
    expect((metricsPayload.webhooks?.signatureFailures ?? 0) >= 2).toBe(true);
    expect((metricsPayload.webhooks?.duplicateEvents ?? 0) > 0).toBe(true);
    expect((metricsPayload.cohorts?.signupToPaidWeekly?.length ?? 0) > 0).toBe(true);
  });
});

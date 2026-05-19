import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { spawn, type ChildProcess } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { existsSync, rmSync } from 'node:fs';
import { createServer as createNetServer } from 'node:net';
import { createServer as createHttpServer, type IncomingMessage } from 'node:http';
import path from 'node:path';

let APP_PORT = 0;
let STRIPE_MOCK_PORT = 0;
let BASE_URL = '';
let STRIPE_MOCK_URL = '';
let TEST_STATE_FILE = '';
let appServerProcess: ChildProcess | null = null;
let stripeMockServer: ReturnType<typeof createHttpServer> | null = null;
let stripeCustomerLookupHits = 0;
let stripePortalSessionHits = 0;

async function getAvailablePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createNetServer();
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
      // Ignore while booting.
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

async function readRequestBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk.toString('utf8');
    });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

beforeAll(async () => {
  APP_PORT = await getAvailablePort();
  STRIPE_MOCK_PORT = await getAvailablePort();
  BASE_URL = `http://127.0.0.1:${APP_PORT}`;
  STRIPE_MOCK_URL = `http://127.0.0.1:${STRIPE_MOCK_PORT}/v1`;
  TEST_STATE_FILE = path.join(process.cwd(), 'server', '.data', `test-state-portal-stripe-${APP_PORT}.json`);

  if (existsSync(TEST_STATE_FILE)) {
    rmSync(TEST_STATE_FILE, { force: true });
  }

  stripeMockServer = createHttpServer(async (req, res) => {
    const requestUrl = new URL(req.url ?? '/', `http://127.0.0.1:${STRIPE_MOCK_PORT}`);
    if (req.method === 'GET' && requestUrl.pathname === '/v1/customers') {
      stripeCustomerLookupHits += 1;
      const email = (requestUrl.searchParams.get('email') ?? '').toLowerCase();
      const customerId = email === 'no-customer@example.com' ? '' : 'cus_portal_123';
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ data: customerId ? [{ id: customerId }] : [] }));
      return;
    }

    if (req.method === 'POST' && requestUrl.pathname === '/v1/billing_portal/sessions') {
      stripePortalSessionHits += 1;
      const rawBody = await readRequestBody(req);
      const params = new URLSearchParams(rawBody);
      const customer = params.get('customer') ?? '';
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ url: `https://billing.example.test/session/${customer}` }));
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: { message: 'Not found' } }));
  });

  await new Promise<void>((resolve, reject) => {
    stripeMockServer?.listen(STRIPE_MOCK_PORT, '127.0.0.1', () => resolve());
    stripeMockServer?.on('error', reject);
  });

  appServerProcess = spawn('npm run server', {
    shell: true,
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(APP_PORT),
      GEMINI_API_KEY: 'test-key-not-used',
      BILLING_PROVIDER: 'stripe',
      STRIPE_SECRET_KEY: 'sk_live_demo_12345',
      STRIPE_WEBHOOK_SECRET: 'whsec_demo_signature_secret',
      STRIPE_PRICE_PRO: 'price_pro_live_123',
      STRIPE_API_BASE_URL: STRIPE_MOCK_URL,
      APP_STATE_FILE: TEST_STATE_FILE,
    },
    stdio: 'ignore',
  });

  await waitForServerReady();
}, 45_000);

afterAll(async () => {
  if (appServerProcess) {
    await new Promise<void>((resolve) => {
      const processToStop = appServerProcess;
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

  if (stripeMockServer) {
    await new Promise<void>((resolve) => {
      stripeMockServer?.close(() => resolve());
    });
  }

  if (TEST_STATE_FILE && existsSync(TEST_STATE_FILE)) {
    rmSync(TEST_STATE_FILE, { force: true });
  }
}, 10_000);

describe('Stripe billing portal customer lookup fallback', () => {
  it('creates billing portal via Stripe customer email lookup when customerId is missing', async () => {
    stripeCustomerLookupHits = 0;
    stripePortalSessionHits = 0;

    const webhookPayload = JSON.stringify({
      id: 'evt_portal_lookup_1',
      type: 'customer.subscription.updated',
      data: {
        object: {
          customer_email: 'portal-stripe@example.com',
          status: 'active',
          items: {
            data: [{ price: { id: 'price_pro_live_123' } }],
          },
        },
      },
    });
    const signature = buildStripeSignature(webhookPayload, 'whsec_demo_signature_secret');

    const webhookResponse = await fetch(`${BASE_URL}/api/billing/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Stripe-Signature': signature,
      },
      body: webhookPayload,
    });
    expect(webhookResponse.status).toBe(200);

    // Register and login to get authenticated session
    const sessionCookie = await registerAndLogin('portal-stripe@example.com', 'password123');

    const portalResponse = await postJSONWithCookie('/api/billing/portal', {
      returnPath: '/settings',
    }, sessionCookie);
    expect(portalResponse.status).toBe(200);
    const portalPayload = (await portalResponse.json()) as { url?: string };
    expect(portalPayload.url).toBe('https://billing.example.test/session/cus_portal_123');
    expect(stripeCustomerLookupHits).toBeGreaterThan(0);
    expect(stripePortalSessionHits).toBeGreaterThan(0);
  });

  it('returns 404 when Stripe customer cannot be found for portal creation', async () => {
    const webhookPayload = JSON.stringify({
      id: 'evt_portal_lookup_2',
      type: 'customer.subscription.updated',
      data: {
        object: {
          customer_email: 'no-customer@example.com',
          status: 'active',
          items: {
            data: [{ price: { id: 'price_pro_live_123' } }],
          },
        },
      },
    });
    const signature = buildStripeSignature(webhookPayload, 'whsec_demo_signature_secret');

    const webhookResponse = await fetch(`${BASE_URL}/api/billing/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Stripe-Signature': signature,
      },
      body: webhookPayload,
    });
    expect(webhookResponse.status).toBe(200);

    // Register and login to get authenticated session
    const sessionCookie = await registerAndLogin('no-customer@example.com', 'password123');

    const portalResponse = await postJSONWithCookie('/api/billing/portal', {
      returnPath: '/settings',
    }, sessionCookie);
    expect(portalResponse.status).toBe(404);
  });
});

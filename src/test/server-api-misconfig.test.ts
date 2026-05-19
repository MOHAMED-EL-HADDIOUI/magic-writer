import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { spawn, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import { existsSync, rmSync } from 'node:fs';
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
      // Ignore connection errors while the server is booting.
    }

    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  throw new Error(`Timed out waiting for API server on ${BASE_URL}`);
}

beforeAll(async () => {
  TEST_PORT = await getAvailablePort();
  BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
  TEST_STATE_FILE = path.join(process.cwd(), 'server', '.data', `test-state-misconfig-${TEST_PORT}.json`);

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
      GEMINI_API_KEY: 'REPLACE_WITH_NEW_GEMINI_API_KEY',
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

describe('API Misconfiguration', () => {
  it('returns 503 when GEMINI_API_KEY is placeholder', async () => {
    const response = await fetch(`${BASE_URL}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'hello',
        documentText: 'sample text',
        history: [],
      }),
    });

    expect(response.status).toBe(503);
    const payload = (await response.json()) as { error?: string };
    expect(payload.error).toContain('Missing GEMINI_API_KEY');
  });
});

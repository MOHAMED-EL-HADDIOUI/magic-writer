import { beforeEach, describe, expect, it, vi } from 'vitest';

global.fetch = vi.fn();

describe('Billing Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loads billing config', async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        provider: 'mock',
        enabled: true,
        plans: {
          starter: true,
          pro: true,
          team: true,
        },
      }),
    });

    const { getBillingConfig } = await import('../services/billing');
    const config = await getBillingConfig();

    expect(config.provider).toBe('mock');
    expect(config.plans.pro).toBe(true);
  });

  it('creates checkout session', async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        id: 'mock_pro',
        url: 'http://127.0.0.1:3000/pricing?mockCheckout=1&plan=pro',
      }),
    });

    const { createCheckoutSession } = await import('../services/billing');
    const session = await createCheckoutSession({ planId: 'pro', email: 'writer@example.com' });

    expect(session.id).toBe('mock_pro');
    expect(session.url).toContain('mockCheckout=1');
  });

  it('throws on billing error', async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: false,
      json: vi.fn().mockResolvedValue({ error: 'Checkout unavailable' }),
    });

    const { createCheckoutSession } = await import('../services/billing');
    await expect(createCheckoutSession({ planId: 'team' })).rejects.toThrow('Checkout unavailable');
  });

  it('loads billing entitlements by email', async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        email: 'writer@example.com',
        provider: 'mock',
        planId: 'pro',
        status: 'active',
        canUseProFeatures: true,
        limits: {
          aiDraftsPerMinute: 30,
          deepAnalysisPerMinute: 10,
          teamSeats: 1,
        },
        updatedAt: Date.now(),
      }),
    });

    const { getBillingEntitlements } = await import('../services/billing');
    const entitlements = await getBillingEntitlements('writer@example.com');

    expect(entitlements.planId).toBe('pro');
    expect(entitlements.canUseProFeatures).toBe(true);
  });
});

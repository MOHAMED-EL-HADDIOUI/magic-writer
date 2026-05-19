import { beforeEach, describe, expect, it, vi } from 'vitest';

global.fetch = vi.fn();

describe('Account Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('registers account and stores token', async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        user: { id: 'u1', email: 'writer@example.com', createdAt: Date.now() },
        token: 'session-token-1',
        expiresAt: Date.now() + 1000,
        entitlements: {
          email: 'writer@example.com',
          provider: 'mock',
          planId: 'starter',
          status: 'none',
          canUseProFeatures: false,
          limits: { aiDraftsPerMinute: 10, deepAnalysisPerMinute: 3, teamSeats: 1 },
          updatedAt: null,
        },
      }),
    });

    const { registerAccount, getStoredAccountEmail } = await import('../services/account');
    await registerAccount('writer@example.com', 'secret123');

    // Session tokens are now stored in HttpOnly cookies (not accessible to JS)
    // We only store the email for UI display
    expect(getStoredAccountEmail()).toBe('writer@example.com');
  });

  it('loads current account with stored token', async () => {
    localStorage.setItem('magic-writer-account-token', 'session-token-2');

    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        user: { id: 'u2', email: 'writer@example.com', createdAt: Date.now() },
        session: { token: 'session-token-2', expiresAt: Date.now() + 1000 },
        entitlements: {
          email: 'writer@example.com',
          provider: 'mock',
          planId: 'pro',
          status: 'active',
          canUseProFeatures: true,
          limits: { aiDraftsPerMinute: 30, deepAnalysisPerMinute: 10, teamSeats: 1 },
          updatedAt: Date.now(),
        },
      }),
    });

    const { getCurrentAccount } = await import('../services/account');
    const profile = await getCurrentAccount();

    expect(profile.user.email).toBe('writer@example.com');
    expect(profile.entitlements.planId).toBe('pro');
  });

  it('clears token on logout', async () => {
    localStorage.setItem('magic-writer-account-token', 'session-token-3');

    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({ success: true }),
    });

    const { logoutAccount, getStoredAccountToken } = await import('../services/account');
    await logoutAccount();

    expect(getStoredAccountToken()).toBe('');
  });
});

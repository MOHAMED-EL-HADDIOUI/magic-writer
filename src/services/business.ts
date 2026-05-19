import { z } from 'zod';
import { sanitizeRequiredUserText } from '../lib/security';
import { getStoredAccountToken } from './account';

const API_BASE = '/api/business';
const CLIENT_AUTH_TOKEN = sanitizeRequiredUserText(import.meta.env.VITE_AI_API_AUTH_TOKEN ?? '', 500);

const BusinessMetricsSchema = z.object({
  generatedAt: z.number(),
  accounts: z.object({
    total: z.number(),
    activeSessions: z.number(),
    paidActive: z.number(),
    free: z.number(),
    conversionRatePct: z.number(),
  }),
  subscriptions: z.object({
    total: z.number(),
    plans: z.object({
      starter: z.number(),
      pro: z.number(),
      team: z.number(),
    }),
    statuses: z.object({
      none: z.number(),
      active: z.number(),
      trialing: z.number(),
      past_due: z.number(),
      canceled: z.number(),
      incomplete: z.number(),
    }),
  }),
  revenue: z.object({
    mrrUsd: z.number(),
    arrUsd: z.number(),
    arpaUsd: z.number(),
    netMrrDeltaThisWeekUsd: z.number(),
    netMrrDeltaPreviousWeekUsd: z.number(),
    mrrWeekOverWeekDeltaUsd: z.number(),
    trendWeekly: z.array(
      z.object({
        weekStart: z.number(),
        netMrrDeltaUsd: z.number(),
      }),
    ),
  }),
  risk: z.object({
    churnRiskAccounts: z.number(),
  }),
  cohorts: z.object({
    windowWeeks: z.number(),
    overallSignupToPaidPct: z.number(),
    signupToPaidWeekly: z.array(
      z.object({
        weekStart: z.number(),
        signups: z.number(),
        paidActive: z.number(),
        conversionRatePct: z.number(),
      }),
    ),
  }),
  webhooks: z.object({
    totalReceived: z.number(),
    processedEvents: z.number(),
    duplicateEvents: z.number(),
    signatureMissing: z.number(),
    signatureInvalid: z.number(),
    parseErrors: z.number(),
    invalidPayload: z.number(),
    processingErrors: z.number(),
    lastEventAt: z.number().nullable(),
    lastErrorAt: z.number().nullable(),
    signatureFailures: z.number(),
    duplicateRatePct: z.number(),
    processingErrorRatePct: z.number(),
    successRatePct: z.number(),
  }),
  funnel: z.object({
    windowDays: z.number(),
    pageViewsPricing: z.number(),
    pricingOpens: z.number(),
    planSelections: z.number(),
    checkoutSessionsCreated: z.number(),
    accountsRegistered: z.number(),
    draftsGenerated: z.number(),
    selectionToCheckoutPct: z.number(),
    checkoutToPaidPct: z.number(),
    trendWeekly: z.array(
      z.object({
        weekStart: z.number(),
        pricingViews: z.number(),
        planSelections: z.number(),
        checkoutSessionsCreated: z.number(),
        accountsRegistered: z.number(),
        selectionToCheckoutPct: z.number(),
      }),
    ),
    topActions: z.array(
      z.object({
        action: z.string(),
        count: z.number(),
      }),
    ),
  }),
  recommendations: z.array(z.string()),
  aiUsage: z.object({
    totalTokens: z.number(),
    totalRequests: z.number(),
    estimatedCostUsd: z.number(),
  }),
});

const ErrorResponseSchema = z.object({
  error: z.string(),
});

export type BusinessMetrics = z.infer<typeof BusinessMetricsSchema>;

export async function getBusinessMetrics(): Promise<BusinessMetrics> {
  const headers: HeadersInit = {};

  if (CLIENT_AUTH_TOKEN) {
    headers.Authorization = `Bearer ${CLIENT_AUTH_TOKEN}`;
  }

  const accountToken = getStoredAccountToken();
  if (accountToken) {
    headers['X-Account-Token'] = accountToken;
  }

  const response = await fetch(`${API_BASE}/metrics`, {
    method: 'GET',
    headers,
  });

  const payload = await response.json().catch(() => ({ error: 'Failed to load business metrics' }));
  if (!response.ok) {
    const parsedError = ErrorResponseSchema.safeParse(payload);
    throw new Error(parsedError.success ? parsedError.data.error : 'Failed to load business metrics');
  }

  return BusinessMetricsSchema.parse(payload);
}

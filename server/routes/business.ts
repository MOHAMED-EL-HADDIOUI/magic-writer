import { prisma } from '../db';
import { Router } from 'express';
import { z } from 'zod';
import * as core from '../index';

export const router = Router();

// Inject core into scope for easy migration
const { logSecurityEvent, handleServerError, isSessionRevoked, detectPromptInjection, sanitizePromptText, isPrivateOrReservedIP, resolveHostnameToIP, createSecureSessionToken, verifySessionTokenIntegrity, validateAIOutput, resolveApiAuthToken, safeTokenMatch, resolveApiKey, resolveSecret, resolveBaseUrl, resolveBaseUrlSync, normalizeInput, sanitizeText, sanitizeRequiredText, sanitizeTone, truncateContext, recordSuccess, recordError, withTimeout, toNonNegativeInteger, createDefaultWebhookHealthCounters, normalizeWebhookHealthCounters, loadPersistentAppState, persistAppState, buildPersistentStateSnapshot, scheduleStatePersist, flushStatePersist, generateWithFallback, buildValidationError, parseRequest, ensureAIConfigured, hashPassword, createPasswordHash, verifyPassword, normalizeSessionToken, createSessionForUser, getSessionTokenFromRequest, getValidSessionFromRequest, clearExpiredSessions, cleanupProcessedWebhookEvents, hasProcessedWebhookEvent, rememberProcessedWebhookEvent, cleanupAnalyticsEvents, recordAnalyticsEvent, getSubscriptionMrrUsd, cleanupRevenueEvents, recordRevenueEvent, incrementWebhookCounter, getUserByEmail, createUser, normalizeBillingEmail, resolvePlanIdFromPriceId, resolveEmailByReferences, mapStripeStatus, verifyStripeWebhookSignature, parseStripeWebhookPayload, upsertBillingSubscription, regenerateUserSessions, getBillingSubscription, buildEntitlements, isPaidPlanActive, getStartOfUtcWeek, buildBusinessMetrics, getEntitlementsFromRequest, normalizeBillingPath, resolveRuntimeBaseUrl, buildAbsoluteUrl, isCheckoutReady, createStripeCheckoutSession, findStripeCustomerIdByEmail, createStripeBillingPortalSession, createRateLimitStore, getClientIp, rateLimitMiddleware, cleanupPlanQuotaBuckets, planQuotaMiddleware, validateCSRFToken, sanitizeRequestObject, validateEnvironmentOnStartup, SESSION_SIGNING_KEY, revokedSessions, PROMPT_INJECTION_PATTERNS, dnsCache, DNS_CACHE_TTL, AI_OUTPUT_INJECTION_PATTERNS, app, trustProxySetting, apiKey, genAI, apiAuthToken, billingWebhookAuthToken, REQUEST_TIMEOUT, MAX_PROMPT_LENGTH, MAX_TEXT_LENGTH, MAX_ANALYSIS_QUERY_LENGTH, MAX_TONE_LENGTH, MAX_CHAT_MESSAGE_LENGTH, MAX_CHAT_DOCUMENT_LENGTH, MAX_ATTACHMENTS, MAX_BASE64_LENGTH, MAX_TOTAL_BASE64_LENGTH, MAX_BILLING_EMAIL_LENGTH, MAX_BILLING_SUCCESS_PATH_LENGTH, MAX_BILLING_CANCEL_PATH_LENGTH, MAX_BILLING_RETURN_PATH_LENGTH, MAX_BILLING_EVENT_TYPE_LENGTH, MAX_BILLING_REFERENCE_LENGTH, MAX_STORED_WEBHOOK_EVENTS, WEBHOOK_EVENT_RETENTION_MS, MAX_ANALYTICS_ACTION_LENGTH, MAX_ANALYTICS_LABEL_LENGTH, MAX_ANALYTICS_PAGE_LENGTH, MAX_ANALYTICS_METADATA_KEY_LENGTH, MAX_ANALYTICS_METADATA_STRING_LENGTH, MAX_ANALYTICS_EVENTS, ANALYTICS_EVENT_RETENTION_MS, MAX_REVENUE_EVENTS, REVENUE_EVENT_RETENTION_MS, MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, SESSION_TTL_MS, STRIPE_WEBHOOK_TOLERANCE_SECONDS, CONTROL_CHAR_REGEX, MULTI_SPACE_REGEX, EMAIL_REGEX, sanitizedString, requiredSanitizedString, ALLOWED_FILE_MIME_TYPES, UploadedFileSchema, GenerateDraftSchema, RewriteSchema, ContinueSchema, AnalyzeSchema, SuggestionsSchema, GrammarSchema, ChatHistoryItemSchema, ChatSchema, SuggestionResultSchema, SuggestionResultsSchema, usageStats, MODELS, BILLING_PLAN_IDS, BILLING_PLAN_PRICES_USD, billingProviderRaw, stripeSecretKey, stripeWebhookSecret, stripeApiBaseUrl, stripePriceIds, appBaseUrl, billingProvider, billingPlanSchema, billingStatusSchema, optionalEmailSchema, CheckoutSchema, EntitlementsQuerySchema, BillingPortalSchema, BillingWebhookSchema, AnalyticsMetadataValueSchema, AnalyticsEventSchema, AccountRegisterSchema, AccountLoginSchema, appStateFileFromEnv, APP_STATE_FILE, APP_STATE_DIR, persistentState, usersByEmail, sessionsByToken, billingSubscriptions, processedWebhookEvents, analyticsEvents, revenueEvents, webhookHealth, persistStateTimer, modelPriority, SCRYPT_PARAMS, defaultRateLimit, endpointRateLimits, MAX_RATE_LIMIT_ENTRIES, PLAN_QUOTA_WINDOW_MS, MAX_PLAN_QUOTA_BUCKETS, planQuotaBuckets, rateLimitStorePromise, aiQuotaClassByPath, PORT } = core as any;

router.get('/api/business/metrics', async (req, res) => {
  const session = await getValidSessionFromRequest(req);
  if (!session) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  const entitlements = await buildEntitlements(session.email);
  const hasTeamAccess = entitlements.planId === 'team' &&
    (entitlements.status === 'active' || entitlements.status === 'trialing');

  if (!hasTeamAccess) {
    res.status(403).json({ error: 'Team plan required for business metrics.' });
    return;
  }

  // Verify subscription actually exists and is paid
  const subscription = await prisma.billingSubscription.findUnique({ where: { email: session.email } });
  if (!subscription || subscription.planId !== 'team') {
    res.status(403).json({ error: 'Valid Team subscription required.' });
    return;
  }

  // For Stripe, verify subscription is actually active
  if (subscription.provider === 'stripe' &&
      subscription.status !== 'active' &&
      subscription.status !== 'trialing') {
    res.status(403).json({ error: 'Team subscription is not active.' });
    return;
  }

  res.json(await buildBusinessMetrics());
});

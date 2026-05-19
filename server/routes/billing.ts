import { prisma } from '../db';
import { Router, Request } from 'express';
import { z } from 'zod';
import * as core from '../index';

type BillingPlanId = 'starter' | 'pro' | 'team';

interface RequestWithRawBody extends Request {
  rawBody?: string;
}

export const router = Router();

// Inject core into scope for easy migration
const { logSecurityEvent, handleServerError, isSessionRevoked, detectPromptInjection, sanitizePromptText, isPrivateOrReservedIP, resolveHostnameToIP, createSecureSessionToken, verifySessionTokenIntegrity, validateAIOutput, resolveApiAuthToken, safeTokenMatch, resolveApiKey, resolveSecret, resolveBaseUrl, resolveBaseUrlSync, normalizeInput, sanitizeText, sanitizeRequiredText, sanitizeTone, truncateContext, recordSuccess, recordError, withTimeout, toNonNegativeInteger, createDefaultWebhookHealthCounters, normalizeWebhookHealthCounters, loadPersistentAppState, persistAppState, buildPersistentStateSnapshot, scheduleStatePersist, flushStatePersist, generateWithFallback, buildValidationError, parseRequest, ensureAIConfigured, hashPassword, createPasswordHash, verifyPassword, normalizeSessionToken, createSessionForUser, getSessionTokenFromRequest, getValidSessionFromRequest, clearExpiredSessions, cleanupProcessedWebhookEvents, hasProcessedWebhookEvent, rememberProcessedWebhookEvent, cleanupAnalyticsEvents, recordAnalyticsEvent, getSubscriptionMrrUsd, cleanupRevenueEvents, recordRevenueEvent, incrementWebhookCounter, getUserByEmail, createUser, normalizeBillingEmail, resolvePlanIdFromPriceId, resolveEmailByReferences, mapStripeStatus, verifyStripeWebhookSignature, parseStripeWebhookPayload, upsertBillingSubscription, regenerateUserSessions, getBillingSubscription, buildEntitlements, isPaidPlanActive, getStartOfUtcWeek, buildBusinessMetrics, getEntitlementsFromRequest, normalizeBillingPath, resolveRuntimeBaseUrl, buildAbsoluteUrl, isCheckoutReady, createStripeCheckoutSession, findStripeCustomerIdByEmail, createStripeBillingPortalSession, createRateLimitStore, getClientIp, rateLimitMiddleware, cleanupPlanQuotaBuckets, planQuotaMiddleware, validateCSRFToken, sanitizeRequestObject, validateEnvironmentOnStartup, SESSION_SIGNING_KEY, revokedSessions, PROMPT_INJECTION_PATTERNS, dnsCache, DNS_CACHE_TTL, AI_OUTPUT_INJECTION_PATTERNS, app, trustProxySetting, apiKey, genAI, apiAuthToken, billingWebhookAuthToken, REQUEST_TIMEOUT, MAX_PROMPT_LENGTH, MAX_TEXT_LENGTH, MAX_ANALYSIS_QUERY_LENGTH, MAX_TONE_LENGTH, MAX_CHAT_MESSAGE_LENGTH, MAX_CHAT_DOCUMENT_LENGTH, MAX_ATTACHMENTS, MAX_BASE64_LENGTH, MAX_TOTAL_BASE64_LENGTH, MAX_BILLING_EMAIL_LENGTH, MAX_BILLING_SUCCESS_PATH_LENGTH, MAX_BILLING_CANCEL_PATH_LENGTH, MAX_BILLING_RETURN_PATH_LENGTH, MAX_BILLING_EVENT_TYPE_LENGTH, MAX_BILLING_REFERENCE_LENGTH, MAX_STORED_WEBHOOK_EVENTS, WEBHOOK_EVENT_RETENTION_MS, MAX_ANALYTICS_ACTION_LENGTH, MAX_ANALYTICS_LABEL_LENGTH, MAX_ANALYTICS_PAGE_LENGTH, MAX_ANALYTICS_METADATA_KEY_LENGTH, MAX_ANALYTICS_METADATA_STRING_LENGTH, MAX_ANALYTICS_EVENTS, ANALYTICS_EVENT_RETENTION_MS, MAX_REVENUE_EVENTS, REVENUE_EVENT_RETENTION_MS, MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, SESSION_TTL_MS, STRIPE_WEBHOOK_TOLERANCE_SECONDS, CONTROL_CHAR_REGEX, MULTI_SPACE_REGEX, EMAIL_REGEX, sanitizedString, requiredSanitizedString, ALLOWED_FILE_MIME_TYPES, UploadedFileSchema, GenerateDraftSchema, RewriteSchema, ContinueSchema, AnalyzeSchema, SuggestionsSchema, GrammarSchema, ChatHistoryItemSchema, ChatSchema, SuggestionResultSchema, SuggestionResultsSchema, usageStats, MODELS, BILLING_PLAN_IDS, BILLING_PLAN_PRICES_USD, billingProviderRaw, stripeSecretKey, stripeWebhookSecret, stripeApiBaseUrl, stripePriceIds, appBaseUrl, billingProvider, billingPlanSchema, billingStatusSchema, optionalEmailSchema, CheckoutSchema, EntitlementsQuerySchema, BillingPortalSchema, BillingWebhookSchema, AnalyticsMetadataValueSchema, AnalyticsEventSchema, AccountRegisterSchema, AccountLoginSchema, appStateFileFromEnv, APP_STATE_FILE, APP_STATE_DIR, persistentState, usersByEmail, sessionsByToken, billingSubscriptions, processedWebhookEvents, analyticsEvents, revenueEvents, webhookHealth, persistStateTimer, modelPriority, SCRYPT_PARAMS, defaultRateLimit, endpointRateLimits, MAX_RATE_LIMIT_ENTRIES, PLAN_QUOTA_WINDOW_MS, MAX_PLAN_QUOTA_BUCKETS, planQuotaBuckets, rateLimitStorePromise, aiQuotaClassByPath, PORT } = core as any;

router.get('/api/billing/config', async (_req, res) => {
  const planAvailability = BILLING_PLAN_IDS.reduce(
    (acc: Record<string, boolean>, planId: string) => {
      acc[planId] = isCheckoutReady(planId);
      return acc;
    },
    { starter: false, pro: false, team: false },
  );

  res.json({
    provider: billingProvider,
    enabled: billingProvider !== 'disabled',
    plans: planAvailability,
  });
});

router.post('/api/billing/checkout', async (req, res) => {
  const parsed = parseRequest(CheckoutSchema, req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  const { planId, email, successPath, cancelPath } = parsed.data;
  if (!isCheckoutReady(planId)) {
    res.status(503).json({
      error: `Checkout unavailable for ${planId}. Verify billing configuration.`,
    });
    return;
  }

  try {
    const baseUrl = resolveRuntimeBaseUrl(req);
    const safeSuccessPath = normalizeBillingPath(successPath, '/pricing?checkout=success');
    const safeCancelPath = normalizeBillingPath(cancelPath, '/pricing?checkout=cancel');
    const successUrl = buildAbsoluteUrl(baseUrl, safeSuccessPath);
    const cancelUrl = buildAbsoluteUrl(baseUrl, safeCancelPath);
    const normalizedEmail = normalizeBillingEmail(email);

    if (billingProvider === 'mock') {
      if (normalizedEmail) {
        await upsertBillingSubscription({
          email: normalizedEmail,
          planId,
          status: 'active',
          provider: 'mock',
          source: 'checkout',
        });
      }

      const queryEmail = normalizedEmail ? `&email=${encodeURIComponent(normalizedEmail)}` : '';
      const url = buildAbsoluteUrl(baseUrl, `/pricing?mockCheckout=1&plan=${planId}${queryEmail}`);
      res.json({ id: `mock_${planId}`, url });
      return;
    }

    if (billingProvider !== 'stripe') {
      res.status(503).json({ error: 'Billing provider is disabled.' });
      return;
    }

    const session = await createStripeCheckoutSession({
      planId,
      email,
      successUrl,
      cancelUrl,
    });

    if (normalizedEmail) {
      await upsertBillingSubscription({
        email: normalizedEmail,
        planId,
        status: 'incomplete',
        provider: 'stripe',
        source: 'checkout',
        subscriptionId: session.id,
      });
    }

    res.json(session);
  } catch (error) {
    console.error('billing checkout error:', error);
    res.status(500).json({ error: 'Failed to create checkout session' });
  }
});

router.post('/api/billing/portal', async (req, res) => {
  const session = await getValidSessionFromRequest(req);
  if (!session) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  const parsed = parseRequest(BillingPortalSchema, req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  const subscription = await getBillingSubscription(session.email);
  if (!subscription || subscription.planId === 'starter') {
    res.status(403).json({ error: 'Paid subscription required for billing portal.' });
    return;
  }

  const baseUrl = resolveRuntimeBaseUrl(req);
  const safeReturnPath = normalizeBillingPath(parsed.data.returnPath, '/settings');

  try {
    if (billingProvider === 'mock') {
      const portalUrl = buildAbsoluteUrl(baseUrl, `/pricing?mockPortal=1&email=${encodeURIComponent(subscription.email)}`);
      res.json({ url: portalUrl });
      return;
    }

    if (billingProvider !== 'stripe' || !stripeSecretKey) {
      res.status(503).json({ error: 'Billing provider is unavailable.' });
      return;
    }

    let customerId = sanitizeRequiredText(subscription.customerId ?? '', MAX_BILLING_REFERENCE_LENGTH);
    if (!customerId) {
      customerId = await findStripeCustomerIdByEmail(subscription.email);
    }
    if (!customerId) {
      res.status(404).json({ error: 'No Stripe customer found for this account.' });
      return;
    }

    if (customerId !== subscription.customerId) {
      await upsertBillingSubscription({
        email: subscription.email,
        planId: subscription.planId,
        status: subscription.status,
        provider: 'stripe',
        source: subscription.source,
        customerId,
        subscriptionId: subscription.subscriptionId,
        currentPeriodEnd: subscription.currentPeriodEnd,
      });
    }

    const portalSession = await createStripeBillingPortalSession({
      customerId,
      returnUrl: buildAbsoluteUrl(baseUrl, safeReturnPath),
    });
    res.json(portalSession);
  } catch (error) {
    console.error('billing portal error:', error);
    res.status(500).json({ error: 'Failed to create billing portal session' });
  }
});

router.get('/api/billing/entitlements', async (req, res) => {
  const parsed = parseRequest(EntitlementsQuerySchema, { email: req.query.email });
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  const session = await getValidSessionFromRequest(req);
  const requestedEmail = normalizeBillingEmail(parsed.data.email);

  // ALWAYS require authentication for entitlement lookup
  if (!session) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  // Can only query own entitlements
  if (requestedEmail && requestedEmail !== session.email) {
    res.status(403).json({ error: 'Cannot access entitlements for a different account.' });
    return;
  }

  const entitlements = await buildEntitlements(session.email);
  res.json(entitlements);
});

router.post('/api/billing/webhook', async (req, res) => {
  const receivedAt = Date.now();
  incrementWebhookCounter('totalReceived', { now: receivedAt });

  if (billingProvider === 'stripe' && stripeWebhookSecret) {
    const signatureHeader = req.get('stripe-signature')?.trim() ?? '';
    const rawBody = (req as RequestWithRawBody).rawBody ?? '';
    if (!signatureHeader || !rawBody) {
      incrementWebhookCounter('signatureMissing', { error: true });
      res.status(401).json({ error: 'Missing Stripe webhook signature.' });
      return;
    }
    if (!verifyStripeWebhookSignature(rawBody, signatureHeader, stripeWebhookSecret)) {
      incrementWebhookCounter('signatureInvalid', { error: true });
      res.status(403).json({ error: 'Invalid Stripe webhook signature.' });
      return;
    }
  }

  const parsedGeneric = parseRequest(BillingWebhookSchema, req.body);
  const parsed = parsedGeneric.success ? parsedGeneric : parseStripeWebhookPayload(req.body);
  if (!parsed.success) {
    incrementWebhookCounter('parseErrors', { error: true });
    res.status(400).json({ error: parsed.error });
    return;
  }

  const eventId = sanitizeRequiredText(parsed.data.eventId, MAX_BILLING_REFERENCE_LENGTH);
  if (eventId && hasProcessedWebhookEvent(eventId)) {
    incrementWebhookCounter('duplicateEvents');
    res.json({ received: true, duplicate: true });
    return;
  }

  const eventType = parsed.data.eventType;
  const eventData = parsed.data.data;
  const normalizedEmail = normalizeBillingEmail(eventData.email);
  const resolvedPlanId = eventData.planId || resolvePlanIdFromPriceId(eventData.priceId);
  const resolvedStatus = eventData.status || 'active';

  if (!normalizedEmail || !resolvedPlanId) {
    incrementWebhookCounter('invalidPayload', { error: true });
    res.status(400).json({
      error: 'Webhook payload must include a valid email and plan identifier (planId or priceId).',
    });
    return;
  }

  try {
    const normalizedEventType = eventType.toLowerCase();
    const nextStatus =
      normalizedEventType.includes('deleted') || normalizedEventType.includes('canceled') ? 'canceled' : resolvedStatus;

    await upsertBillingSubscription({
      email: normalizedEmail,
      planId: resolvedPlanId,
      status: nextStatus,
      provider: billingProvider === 'stripe' ? 'stripe' : 'mock',
      source: 'webhook',
      customerId: eventData.customerId,
      subscriptionId: eventData.subscriptionId,
      currentPeriodEnd: eventData.currentPeriodEnd,
    });

    if (eventId) {
      rememberProcessedWebhookEvent(eventId);
    }

    incrementWebhookCounter('processedEvents');
    res.json({ received: true, duplicate: false });
  } catch (error) {
    console.error('billing webhook error:', error);
    incrementWebhookCounter('processingErrors', { error: true });
    res.status(500).json({ error: 'Failed to process billing webhook event' });
  }
});

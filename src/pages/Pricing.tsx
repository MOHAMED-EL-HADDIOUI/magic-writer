import { useMemo, useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Check, ArrowLeft, Sparkles, Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { pricingPlans } from '../data/pricing';
import { analytics } from '../lib/analytics';
import {
  createCheckoutSession,
  getBillingConfig,
  getBillingEntitlements,
  type BillingConfig,
  type BillingEntitlements,
} from '../services/billing';
import { sanitizeRequiredUserText } from '../lib/security';

const BILLING_EMAIL_STORAGE_KEY = 'magic-writer-billing-email';

export function Pricing() {
  const [monthlyDocuments, setMonthlyDocuments] = useState(20);
  const [minutesSavedPerDoc, setMinutesSavedPerDoc] = useState(35);
  const [hourlyValue, setHourlyValue] = useState(40);
  const [checkoutEmail, setCheckoutEmail] = useState('');
  const [checkoutLoadingPlan, setCheckoutLoadingPlan] = useState<string | null>(null);
  const [billingConfig, setBillingConfig] = useState<BillingConfig | null>(null);
  const [isBillingConfigLoading, setIsBillingConfigLoading] = useState(true);
  const [entitlements, setEntitlements] = useState<BillingEntitlements | null>(null);
  const [isEntitlementsLoading, setIsEntitlementsLoading] = useState(false);

  const refreshEntitlements = useCallback(async (email: string) => {
    const safeEmail = sanitizeRequiredUserText(email, 254);
    if (!safeEmail) {
      setEntitlements(null);
      return;
    }

    setIsEntitlementsLoading(true);
    try {
      const nextEntitlements = await getBillingEntitlements(safeEmail);
      setEntitlements(nextEntitlements);
    } catch (error) {
      console.error('Failed to load entitlements:', error);
      setEntitlements(null);
    } finally {
      setIsEntitlementsLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Pricing - Magic Writer';
    analytics.trackPageView('pricing');

    const params = new URLSearchParams(window.location.search);
    const queryEmail = sanitizeRequiredUserText(params.get('email') ?? '', 254);
    const storedEmail = sanitizeRequiredUserText(localStorage.getItem(BILLING_EMAIL_STORAGE_KEY) ?? '', 254);
    const initialEmail = queryEmail || storedEmail;

    if (initialEmail) {
      setCheckoutEmail(initialEmail);
      localStorage.setItem(BILLING_EMAIL_STORAGE_KEY, initialEmail);
    }

    const checkoutState = sanitizeRequiredUserText(params.get('checkout') ?? '', 40);
    if (checkoutState === 'success') {
      toast.success('Checkout complete. Your plan will activate after billing confirmation.');
    } else if (checkoutState === 'cancel') {
      toast('Checkout canceled.');
    }

    void (async () => {
      try {
        const configPromise = getBillingConfig();
        const entitlementsPromise = initialEmail ? getBillingEntitlements(initialEmail) : Promise.resolve(null);
        const [config, nextEntitlements] = await Promise.all([configPromise, entitlementsPromise]);
        setBillingConfig(config);
        setEntitlements(nextEntitlements);
      } catch (error) {
        console.error('Failed to load billing config:', error);
        toast.error('Unable to load billing setup.');
      } finally {
        setIsBillingConfigLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    const safeEmail = sanitizeRequiredUserText(checkoutEmail, 254);
    if (!safeEmail) {
      setEntitlements(null);
      return;
    }

    const timer = window.setTimeout(() => {
      void refreshEntitlements(safeEmail);
    }, 350);

    return () => window.clearTimeout(timer);
  }, [checkoutEmail, refreshEntitlements]);

  const monthlyHoursSaved = useMemo(() => (monthlyDocuments * minutesSavedPerDoc) / 60, [minutesSavedPerDoc, monthlyDocuments]);
  const monthlyValue = useMemo(() => Math.round(monthlyHoursSaved * hourlyValue), [hourlyValue, monthlyHoursSaved]);

  const handlePlanClick = async (planId: 'starter' | 'pro' | 'team', label: string) => {
    analytics.track({
      category: 'engagement',
      action: 'pricing_plan_selected',
      label: planId,
    });

    if (isBillingConfigLoading) {
      toast.error('Billing configuration is still loading.');
      return;
    }

    if (!billingConfig || !billingConfig.enabled || !billingConfig.plans[planId]) {
      toast.error(`${label} checkout is not available right now.`);
      return;
    }

    const safeEmail = sanitizeRequiredUserText(checkoutEmail, 254);
    if (safeEmail && !safeEmail.includes('@')) {
      toast.error('Please enter a valid email for checkout.');
      return;
    }

    if (safeEmail) {
      localStorage.setItem(BILLING_EMAIL_STORAGE_KEY, safeEmail);
    }

    setCheckoutLoadingPlan(planId);

    try {
      const session = await createCheckoutSession({
        planId,
        email: safeEmail || undefined,
      });

      analytics.track({
        category: 'engagement',
        action: 'checkout_session_created',
        label: planId,
        metadata: { provider: billingConfig.provider },
      });

      window.location.assign(session.url);
    } catch (error) {
      console.error('Checkout creation failed:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to start checkout');
    } finally {
      setCheckoutLoadingPlan(null);
    }
  };

  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen bg-gray-50 dark:bg-gray-900 p-6 md:p-8">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              aria-label="Back to home"
              className="p-2 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
            >
              <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-300" />
            </Link>
            <div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Pricing</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Pick a plan that matches your writing volume and team needs.
              </p>
            </div>
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 text-xs font-semibold uppercase tracking-wide">
            <Sparkles className="w-3.5 h-3.5" />
            Revenue-ready foundation
          </div>
        </div>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          {pricingPlans.map((plan) => (
            <motion.article
              key={plan.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              className={`rounded-2xl border p-5 flex flex-col ${
                plan.highlight
                  ? 'border-blue-500 bg-white dark:bg-gray-800 shadow-lg'
                  : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800'
              }`}
            >
              <div className="mb-4">
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white">{plan.name}</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{plan.description}</p>
              </div>

              <div className="mb-5">
                <span className="text-3xl font-bold text-gray-900 dark:text-white">${plan.priceMonthly}</span>
                <span className="text-sm text-gray-500 dark:text-gray-400"> / month</span>
              </div>

              <ul className="space-y-2 mb-6 flex-1">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
                    <Check className="w-4 h-4 mt-0.5 text-emerald-500 shrink-0" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() => handlePlanClick(plan.id, plan.name)}
                disabled={
                  checkoutLoadingPlan !== null ||
                  isBillingConfigLoading ||
                  (billingConfig ? !billingConfig.plans[plan.id] : false)
                }
                className={`w-full py-2.5 rounded-xl font-medium transition-colors ${
                  plan.highlight
                    ? 'bg-blue-600 hover:bg-blue-700 text-white'
                    : 'bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-900 dark:text-white'
                } disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                {checkoutLoadingPlan === plan.id ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Redirecting...
                  </span>
                ) : (
                  plan.ctaLabel
                )}
              </button>
            </motion.article>
          ))}
        </section>

        <section className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5 md:p-6 mb-8">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">Checkout Setup</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
            Optionally provide an email before checkout. This is recommended for Stripe customer prefill.
          </p>
          <input
            type="email"
            value={checkoutEmail}
            onChange={(event) => setCheckoutEmail(event.target.value)}
            placeholder="you@company.com"
            className="w-full max-w-md px-3 py-2 rounded-lg bg-gray-100 dark:bg-gray-700 border border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
          />
          <div className="mt-3 text-xs text-gray-500 dark:text-gray-400">
            {isBillingConfigLoading && 'Loading billing configuration...'}
            {!isBillingConfigLoading && billingConfig && (
              <span>
                Provider: <strong className="text-gray-700 dark:text-gray-200">{billingConfig.provider}</strong>
              </span>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5 md:p-6 mb-8">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">Current Entitlements</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
            Track the live plan state attached to your billing email.
          </p>
          {!sanitizeRequiredUserText(checkoutEmail, 254) && (
            <p className="text-sm text-gray-500 dark:text-gray-400">Enter a billing email to load plan status.</p>
          )}
          {sanitizeRequiredUserText(checkoutEmail, 254) && (
            <div className="rounded-xl border border-gray-200 dark:border-gray-700 p-4 bg-gray-50 dark:bg-gray-700/40">
              {isEntitlementsLoading && (
                <div className="inline-flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Loading entitlements...
                </div>
              )}
              {!isEntitlementsLoading && entitlements && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <div className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">Plan</div>
                    <div className="text-lg font-semibold text-gray-900 dark:text-white">{entitlements.planId}</div>
                  </div>
                  <div>
                    <div className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">Status</div>
                    <div className="text-lg font-semibold text-gray-900 dark:text-white">{entitlements.status}</div>
                  </div>
                  <div>
                    <div className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">Pro Features</div>
                    <div className="text-lg font-semibold text-gray-900 dark:text-white">
                      {entitlements.canUseProFeatures ? 'Enabled' : 'Disabled'}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5 md:p-6">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">ROI Estimator</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-5">
            Model value before rollout. Use your own productivity assumptions.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="text-sm text-gray-700 dark:text-gray-300">
              Documents per month
              <input
                type="number"
                min={1}
                value={monthlyDocuments}
                onChange={(event) => setMonthlyDocuments(Math.max(1, Number(event.target.value) || 1))}
                className="mt-1 w-full px-3 py-2 rounded-lg bg-gray-100 dark:bg-gray-700 border border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
              />
            </label>

            <label className="text-sm text-gray-700 dark:text-gray-300">
              Minutes saved per document
              <input
                type="number"
                min={1}
                value={minutesSavedPerDoc}
                onChange={(event) => setMinutesSavedPerDoc(Math.max(1, Number(event.target.value) || 1))}
                className="mt-1 w-full px-3 py-2 rounded-lg bg-gray-100 dark:bg-gray-700 border border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
              />
            </label>

            <label className="text-sm text-gray-700 dark:text-gray-300">
              Value per hour (USD)
              <input
                type="number"
                min={1}
                value={hourlyValue}
                onChange={(event) => setHourlyValue(Math.max(1, Number(event.target.value) || 1))}
                className="mt-1 w-full px-3 py-2 rounded-lg bg-gray-100 dark:bg-gray-700 border border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
              />
            </label>
          </div>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl bg-gray-50 dark:bg-gray-700/50 p-4">
              <div className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">Monthly hours saved</div>
              <div className="text-2xl font-bold text-gray-900 dark:text-white">{monthlyHoursSaved.toFixed(1)}h</div>
            </div>
            <div className="rounded-xl bg-blue-50 dark:bg-blue-900/30 p-4">
              <div className="text-xs uppercase tracking-wide text-blue-700 dark:text-blue-300">Estimated monthly value</div>
              <div className="text-2xl font-bold text-blue-800 dark:text-blue-200">${monthlyValue}</div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

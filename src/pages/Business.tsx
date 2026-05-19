import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, AlertTriangle, BarChart3, Loader2, RefreshCw, TrendingUp, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { analytics } from '../lib/analytics';
import { getBusinessMetrics, type BusinessMetrics } from '../services/business';

export function Business() {
  const [metrics, setMetrics] = useState<BusinessMetrics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadMetrics = async (refresh = false) => {
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }

    try {
      const nextMetrics = await getBusinessMetrics();
      setMetrics(nextMetrics);
      setError('');
      analytics.track({
        category: 'engagement',
        action: 'business_metrics_loaded',
      });
    } catch (nextError) {
      const message = nextError instanceof Error ? nextError.message : 'Failed to load business metrics';
      setError(message);
      if (refresh) {
        toast.error(message);
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    document.title = 'Business Dashboard - Magic Writer';
    analytics.trackPageView('business');
    void loadMetrics();
  }, []);

  const planShare = useMemo(() => {
    if (!metrics || metrics.subscriptions.total === 0) {
      return { starter: 0, pro: 0, team: 0 };
    }

    return {
      starter: Math.round((metrics.subscriptions.plans.starter / metrics.subscriptions.total) * 100),
      pro: Math.round((metrics.subscriptions.plans.pro / metrics.subscriptions.total) * 100),
      team: Math.round((metrics.subscriptions.plans.team / metrics.subscriptions.total) * 100),
    };
  }, [metrics]);

  const maxWeeklyCheckouts = useMemo(() => {
    if (!metrics || metrics.funnel.trendWeekly.length === 0) return 1;
    return Math.max(1, ...metrics.funnel.trendWeekly.map((week) => week.checkoutSessionsCreated));
  }, [metrics]);

  const maxTopActionCount = useMemo(() => {
    if (!metrics || metrics.funnel.topActions.length === 0) return 1;
    return Math.max(1, ...metrics.funnel.topActions.map((entry) => entry.count));
  }, [metrics]);

  const maxWeeklyRevenueDeltaAbs = useMemo(() => {
    if (!metrics || metrics.revenue.trendWeekly.length === 0) return 1;
    return Math.max(1, ...metrics.revenue.trendWeekly.map((week) => Math.abs(week.netMrrDeltaUsd)));
  }, [metrics]);

  const maxCohortSignups = useMemo(() => {
    if (!metrics || metrics.cohorts.signupToPaidWeekly.length === 0) return 1;
    return Math.max(1, ...metrics.cohorts.signupToPaidWeekly.map((week) => week.signups));
  }, [metrics]);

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
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Business Dashboard</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Revenue health, subscription mix, and conversion metrics.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadMetrics(true)}
            disabled={isRefreshing || isLoading}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 text-sm font-medium text-gray-700 dark:text-gray-200 transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {isLoading && (
          <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-8 text-sm text-gray-600 dark:text-gray-300 inline-flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading business metrics...
          </div>
        )}

        {!isLoading && error && (
          <section className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 p-6">
            <div className="inline-flex items-center gap-2 text-amber-700 dark:text-amber-300 font-medium">
              <AlertTriangle className="w-4 h-4" />
              {error}
            </div>
            <p className="mt-2 text-sm text-amber-700/90 dark:text-amber-200/90">
              Business metrics require an authenticated Team account.
            </p>
            <div className="mt-4 flex gap-3">
              <Link to="/pricing" className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors">
                Upgrade Plan
              </Link>
              <Link to="/settings" className="px-3 py-2 rounded-lg bg-white dark:bg-gray-800 border border-amber-300 dark:border-amber-700 text-sm font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors">
                Sign In
              </Link>
            </div>
          </section>
        )}

        {!isLoading && !error && metrics && (
          <>
            <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
              <motion.article
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5"
              >
                <div className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">MRR</div>
                <div className="mt-2 text-3xl font-bold text-gray-900 dark:text-white">${metrics.revenue.mrrUsd}</div>
                <div className="mt-1 text-xs text-gray-500 dark:text-gray-400">Recurring monthly revenue</div>
              </motion.article>
              <motion.article
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.04 }}
                className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5"
              >
                <div className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">ARR</div>
                <div className="mt-2 text-3xl font-bold text-gray-900 dark:text-white">${metrics.revenue.arrUsd}</div>
                <div className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  WoW MRR delta: {metrics.revenue.mrrWeekOverWeekDeltaUsd >= 0 ? '+' : ''}
                  {metrics.revenue.mrrWeekOverWeekDeltaUsd}
                </div>
              </motion.article>
              <motion.article
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.08 }}
                className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5"
              >
                <div className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">Conversion</div>
                <div className="mt-2 text-3xl font-bold text-gray-900 dark:text-white">{metrics.accounts.conversionRatePct}%</div>
                <div className="mt-1 text-xs text-gray-500 dark:text-gray-400">Paid active / total accounts</div>
              </motion.article>
              <motion.article
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.12 }}
                className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5"
              >
                <div className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">Churn Risk</div>
                <div className="mt-2 text-3xl font-bold text-gray-900 dark:text-white">{metrics.risk.churnRiskAccounts}</div>
                <div className="mt-1 text-xs text-gray-500 dark:text-gray-400">Past due or incomplete paid accounts</div>
              </motion.article>
            </section>

            <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
              <article className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-blue-600 dark:text-blue-300" />
                  Plan Distribution
                </h2>
                <div className="mt-4 space-y-3">
                  {[
                    { key: 'starter', label: 'Starter', share: planShare.starter, color: 'bg-gray-500' },
                    { key: 'pro', label: 'Pro', share: planShare.pro, color: 'bg-blue-500' },
                    { key: 'team', label: 'Team', share: planShare.team, color: 'bg-emerald-500' },
                  ].map((entry) => (
                    <div key={entry.key}>
                      <div className="flex items-center justify-between text-sm text-gray-700 dark:text-gray-300 mb-1">
                        <span>{entry.label}</span>
                        <span>{entry.share}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-gray-100 dark:bg-gray-700 overflow-hidden">
                        <div className={`h-full ${entry.color}`} style={{ width: `${entry.share}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </article>

              <article className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-blue-600 dark:text-blue-300" />
                  Account Snapshot
                </h2>
                <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-xl bg-gray-50 dark:bg-gray-700/50 p-3">
                    <div className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">Total</div>
                    <div className="mt-1 text-xl font-semibold text-gray-900 dark:text-white">{metrics.accounts.total}</div>
                  </div>
                  <div className="rounded-xl bg-gray-50 dark:bg-gray-700/50 p-3">
                    <div className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">Active Sessions</div>
                    <div className="mt-1 text-xl font-semibold text-gray-900 dark:text-white">{metrics.accounts.activeSessions}</div>
                  </div>
                  <div className="rounded-xl bg-blue-50 dark:bg-blue-900/30 p-3">
                    <div className="text-xs uppercase tracking-wide text-blue-700 dark:text-blue-300">Paid Active</div>
                    <div className="mt-1 text-xl font-semibold text-blue-800 dark:text-blue-200">{metrics.accounts.paidActive}</div>
                  </div>
                  <div className="rounded-xl bg-gray-50 dark:bg-gray-700/50 p-3">
                    <div className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">Free</div>
                    <div className="mt-1 text-xl font-semibold text-gray-900 dark:text-white">{metrics.accounts.free}</div>
                  </div>
                </div>
              </article>
            </section>

            <section className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5 mb-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-blue-600 dark:text-blue-300" />
                Funnel ({metrics.funnel.windowDays} days)
              </h2>
              <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                <div className="rounded-xl bg-gray-50 dark:bg-gray-700/50 p-3">
                  <div className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">Pricing Views</div>
                  <div className="mt-1 text-xl font-semibold text-gray-900 dark:text-white">{metrics.funnel.pageViewsPricing}</div>
                </div>
                <div className="rounded-xl bg-gray-50 dark:bg-gray-700/50 p-3">
                  <div className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">Plan Selections</div>
                  <div className="mt-1 text-xl font-semibold text-gray-900 dark:text-white">{metrics.funnel.planSelections}</div>
                </div>
                <div className="rounded-xl bg-blue-50 dark:bg-blue-900/30 p-3">
                  <div className="text-xs uppercase tracking-wide text-blue-700 dark:text-blue-300">Checkouts</div>
                  <div className="mt-1 text-xl font-semibold text-blue-800 dark:text-blue-200">{metrics.funnel.checkoutSessionsCreated}</div>
                </div>
                <div className="rounded-xl bg-gray-50 dark:bg-gray-700/50 p-3">
                  <div className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">Registrations</div>
                  <div className="mt-1 text-xl font-semibold text-gray-900 dark:text-white">{metrics.funnel.accountsRegistered}</div>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl border border-gray-200 dark:border-gray-700 p-3">
                  Selection to checkout: <strong>{metrics.funnel.selectionToCheckoutPct}%</strong>
                </div>
                <div className="rounded-xl border border-gray-200 dark:border-gray-700 p-3">
                  Checkout to paid active: <strong>{metrics.funnel.checkoutToPaidPct}%</strong>
                </div>
              </div>
              <div className="mt-5 grid grid-cols-1 xl:grid-cols-2 gap-4">
                <article className="rounded-xl border border-gray-200 dark:border-gray-700 p-4">
                  <div className="text-sm font-medium text-gray-900 dark:text-white mb-3">Weekly Checkout Trend</div>
                  <div className="space-y-2">
                    {metrics.funnel.trendWeekly.map((week) => (
                      <div key={week.weekStart}>
                        <div className="flex items-center justify-between text-xs text-gray-600 dark:text-gray-300 mb-1">
                          <span>{new Date(week.weekStart).toLocaleDateString()}</span>
                          <span>{week.checkoutSessionsCreated} checkouts</span>
                        </div>
                        <div className="h-2 rounded-full bg-gray-100 dark:bg-gray-700 overflow-hidden">
                          <div
                            className="h-full bg-blue-500"
                            style={{ width: `${Math.max(4, (week.checkoutSessionsCreated / maxWeeklyCheckouts) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </article>
                <article className="rounded-xl border border-gray-200 dark:border-gray-700 p-4">
                  <div className="text-sm font-medium text-gray-900 dark:text-white mb-3">Top Engagement Actions</div>
                  {metrics.funnel.topActions.length === 0 && (
                    <div className="text-xs text-gray-500 dark:text-gray-400">No tracked actions yet.</div>
                  )}
                  {metrics.funnel.topActions.length > 0 && (
                    <div className="space-y-2">
                      {metrics.funnel.topActions.map((entry) => (
                        <div key={entry.action}>
                          <div className="flex items-center justify-between text-xs text-gray-600 dark:text-gray-300 mb-1">
                            <span>{entry.action}</span>
                            <span>{entry.count}</span>
                          </div>
                          <div className="h-2 rounded-full bg-gray-100 dark:bg-gray-700 overflow-hidden">
                            <div
                              className="h-full bg-emerald-500"
                              style={{ width: `${Math.max(4, (entry.count / maxTopActionCount) * 100)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              </div>
            </section>

            <section className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5 mb-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-blue-600 dark:text-blue-300" />
                Revenue Momentum (8 weeks)
              </h2>
              <div className="mt-4 space-y-2">
                {metrics.revenue.trendWeekly.map((week) => {
                  const isPositive = week.netMrrDeltaUsd >= 0;
                  const width = Math.max(4, (Math.abs(week.netMrrDeltaUsd) / maxWeeklyRevenueDeltaAbs) * 100);
                  return (
                    <div key={week.weekStart}>
                      <div className="flex items-center justify-between text-xs text-gray-600 dark:text-gray-300 mb-1">
                        <span>{new Date(week.weekStart).toLocaleDateString()}</span>
                        <span>
                          {isPositive ? '+' : ''}
                          {week.netMrrDeltaUsd} MRR
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-gray-100 dark:bg-gray-700 overflow-hidden">
                        <div
                          className={`h-full ${isPositive ? 'bg-emerald-500' : 'bg-red-500'}`}
                          style={{ width: `${width}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="grid grid-cols-1 xl:grid-cols-2 gap-4 mb-6">
              <article className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-blue-600 dark:text-blue-300" />
                  Cohort Conversion ({metrics.cohorts.windowWeeks} weeks)
                </h2>
                <div className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                  Overall signup-to-paid conversion: <strong>{metrics.cohorts.overallSignupToPaidPct}%</strong>
                </div>
                <div className="mt-3 space-y-2">
                  {metrics.cohorts.signupToPaidWeekly.map((week) => (
                    <div key={week.weekStart}>
                      <div className="flex items-center justify-between text-xs text-gray-600 dark:text-gray-300 mb-1">
                        <span>{new Date(week.weekStart).toLocaleDateString()}</span>
                        <span>
                          {week.paidActive}/{week.signups} paid ({week.conversionRatePct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-gray-100 dark:bg-gray-700 overflow-hidden">
                        <div
                          className="h-full bg-blue-500"
                          style={{ width: `${Math.max(4, (week.signups / maxCohortSignups) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </article>

              <article className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-300" />
                  Webhook Health
                </h2>
                <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-xl bg-gray-50 dark:bg-gray-700/50 p-3">
                    <div className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">Received</div>
                    <div className="mt-1 text-xl font-semibold text-gray-900 dark:text-white">{metrics.webhooks.totalReceived}</div>
                  </div>
                  <div className="rounded-xl bg-emerald-50 dark:bg-emerald-900/20 p-3">
                    <div className="text-xs uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Processed</div>
                    <div className="mt-1 text-xl font-semibold text-emerald-800 dark:text-emerald-200">{metrics.webhooks.processedEvents}</div>
                  </div>
                  <div className="rounded-xl bg-amber-50 dark:bg-amber-900/20 p-3">
                    <div className="text-xs uppercase tracking-wide text-amber-700 dark:text-amber-300">Signature Failures</div>
                    <div className="mt-1 text-xl font-semibold text-amber-800 dark:text-amber-200">{metrics.webhooks.signatureFailures}</div>
                  </div>
                  <div className="rounded-xl bg-red-50 dark:bg-red-900/20 p-3">
                    <div className="text-xs uppercase tracking-wide text-red-700 dark:text-red-300">Processing Errors</div>
                    <div className="mt-1 text-xl font-semibold text-red-800 dark:text-red-200">{metrics.webhooks.processingErrors}</div>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-2 text-xs text-gray-600 dark:text-gray-300">
                  <div className="rounded-lg border border-gray-200 dark:border-gray-700 px-3 py-2">
                    Success rate: <strong>{metrics.webhooks.successRatePct}%</strong>
                  </div>
                  <div className="rounded-lg border border-gray-200 dark:border-gray-700 px-3 py-2">
                    Duplicate rate: <strong>{metrics.webhooks.duplicateRatePct}%</strong>
                  </div>
                  <div className="rounded-lg border border-gray-200 dark:border-gray-700 px-3 py-2">
                    Processing error rate: <strong>{metrics.webhooks.processingErrorRatePct}%</strong>
                  </div>
                </div>
              </article>
            </section>

            <section className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-blue-600 dark:text-blue-300" />
                Recommendations
              </h2>
              <ul className="mt-3 space-y-2 text-sm text-gray-700 dark:text-gray-300">
                {metrics.recommendations.map((item) => (
                  <li key={item} className="rounded-xl bg-gray-50 dark:bg-gray-700/50 border border-gray-100 dark:border-gray-700 px-3 py-2">
                    {item}
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs text-gray-500 dark:text-gray-400">
                Updated {new Date(metrics.generatedAt).toLocaleString()}
              </p>
            </section>
          </>
        )}
      </div>
    </main>
  );
}

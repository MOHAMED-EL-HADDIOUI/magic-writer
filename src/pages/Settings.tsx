import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Settings as SettingsIcon, Save, ArrowLeft, Moon, Sun } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTheme } from '../components/ThemeProvider';
import toast from 'react-hot-toast';
import {
  FOCUS_PROFILE_STORAGE_KEY,
  SETTINGS_UPDATED_EVENT,
  focusProfiles,
  getStoredFocusProfileId,
  type FocusProfileId,
} from '../data/focusProfiles';
import { analytics } from '../lib/analytics';
import {
  getCurrentAccount,
  getStoredAccountEmail,
  loginAccount,
  logoutAccount,
  registerAccount,
  type AccountProfile,
} from '../services/account';
import { createBillingPortalSession } from '../services/billing';
import { sanitizeRequiredUserText } from '../lib/security';

export function Settings() {
  const [tone, setTone] = useState('Professional');
  const [autoSuggest, setAutoSuggest] = useState(true);
  const [focusProfileId, setFocusProfileId] = useState<FocusProfileId>(() => getStoredFocusProfileId());
  const [analyticsEnabled, setAnalyticsEnabled] = useState(() => analytics.isEnabled());
  const [accountEmail, setAccountEmail] = useState(() => getStoredAccountEmail());
  const [accountPassword, setAccountPassword] = useState('');
  const [accountLoadingAction, setAccountLoadingAction] = useState<'register' | 'login' | 'logout' | 'portal' | null>(null);
  const [accountProfile, setAccountProfile] = useState<AccountProfile | null>(null);
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    const savedTone = localStorage.getItem('magic-writer-tone');
    const savedAutoSuggest = localStorage.getItem('magic-writer-autosuggest');
    const savedFocusProfile = localStorage.getItem(FOCUS_PROFILE_STORAGE_KEY);
    if (savedTone) setTone(savedTone);
    if (savedAutoSuggest) setAutoSuggest(savedAutoSuggest === 'true');
    if (savedFocusProfile && focusProfiles.some((profile) => profile.id === savedFocusProfile)) {
      setFocusProfileId(savedFocusProfile as FocusProfileId);
    }
    setAnalyticsEnabled(analytics.isEnabled());

    void (async () => {
      try {
        const profile = await getCurrentAccount();
        setAccountProfile(profile);
        setAccountEmail(profile.user.email);
      } catch {
        setAccountProfile(null);
      }
    })();
  }, []);

  const handleSave = () => {
    localStorage.setItem('magic-writer-tone', tone);
    localStorage.setItem('magic-writer-autosuggest', autoSuggest.toString());
    localStorage.setItem(FOCUS_PROFILE_STORAGE_KEY, focusProfileId);
    if (analyticsEnabled) {
      analytics.enable();
    } else {
      analytics.disable();
    }
    window.dispatchEvent(new Event(SETTINGS_UPDATED_EVENT));
    analytics.track({
      category: 'engagement',
      action: 'settings_saved',
      label: focusProfileId,
      metadata: { tone, autoSuggest, analyticsEnabled },
    });
    toast.success('Settings saved successfully!');
  };

  const handleRegister = async () => {
    const safeEmail = sanitizeRequiredUserText(accountEmail, 254);
    const safePassword = sanitizeRequiredUserText(accountPassword, 128);
    if (!safeEmail || !safePassword) {
      toast.error('Email and password are required.');
      return;
    }

    setAccountLoadingAction('register');
    try {
      const session = await registerAccount(safeEmail, safePassword);
      const profile = await getCurrentAccount();
      setAccountProfile(profile);
      setAccountEmail(session.user.email);
      setAccountPassword('');
      analytics.track({
        category: 'engagement',
        action: 'account_registered',
        label: session.user.email,
      });
      toast.success('Account created and signed in.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to register');
    } finally {
      setAccountLoadingAction(null);
    }
  };

  const handleLogin = async () => {
    const safeEmail = sanitizeRequiredUserText(accountEmail, 254);
    const safePassword = sanitizeRequiredUserText(accountPassword, 128);
    if (!safeEmail || !safePassword) {
      toast.error('Email and password are required.');
      return;
    }

    setAccountLoadingAction('login');
    try {
      await loginAccount(safeEmail, safePassword);
      const profile = await getCurrentAccount();
      setAccountProfile(profile);
      setAccountEmail(profile.user.email);
      setAccountPassword('');
      analytics.track({
        category: 'engagement',
        action: 'account_login',
        label: profile.user.email,
      });
      toast.success('Signed in successfully.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to sign in');
    } finally {
      setAccountLoadingAction(null);
    }
  };

  const handleLogout = async () => {
    setAccountLoadingAction('logout');
    try {
      await logoutAccount();
      setAccountProfile(null);
      setAccountPassword('');
      analytics.track({
        category: 'engagement',
        action: 'account_logout',
      });
      toast.success('Signed out.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to sign out');
    } finally {
      setAccountLoadingAction(null);
    }
  };

  const handleManageBilling = async () => {
    setAccountLoadingAction('portal');
    try {
      const session = await createBillingPortalSession({ returnPath: '/settings' });
      window.location.assign(session.url);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to open billing portal');
    } finally {
      setAccountLoadingAction(null);
    }
  };

  return (
    <main id="main-content" tabIndex={-1} className="flex-1 bg-gray-50 dark:bg-gray-900 min-h-screen p-8">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center gap-4 mb-8">
          <Link to="/" aria-label="Back to home" className="p-2 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-full transition-colors">
            <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
          </Link>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
            <SettingsIcon className="w-8 h-8 text-blue-600" />
            Settings
          </h1>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 p-8 space-y-8"
        >
          <div>
            <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">Default Writing Tone</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {['Professional', 'Casual', 'Enthusiastic'].map((t) => (
                <button
                  type="button"
                  key={t}
                  onClick={() => setTone(t)}
                  className={`p-4 rounded-xl border-2 text-left transition-[background-color,border-color,color] ${
                    tone === t
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400'
                      : 'border-gray-200 dark:border-gray-700 hover:border-blue-200 dark:hover:border-blue-800 hover:bg-gray-50 dark:hover:bg-gray-700/50 text-gray-700 dark:text-gray-300'
                  }`}
                >
                  <div className="font-medium">{t}</div>
                  <div className="text-sm mt-1 opacity-80">
                    {t === 'Professional' && 'Clear, formal, and objective.'}
                    {t === 'Casual' && 'Friendly, relaxed, and conversational.'}
                    {t === 'Enthusiastic' && 'Energetic, positive, and engaging.'}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-6 border-t border-gray-100 dark:border-gray-700">
            <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">Workspace Focus</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
              Pick your primary writing use case so AI outputs are tuned for your goals.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {focusProfiles.map((profile) => (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => setFocusProfileId(profile.id)}
                  className={`rounded-xl border p-4 text-left transition-[background-color,border-color,color] ${
                    focusProfileId === profile.id
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300'
                      : 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/40 text-gray-700 dark:text-gray-300'
                  }`}
                >
                  <div className="font-medium">{profile.name}</div>
                  <div className="text-xs mt-1 opacity-90">{profile.description}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-6 border-t border-gray-100 dark:border-gray-700">
            <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">AI Features</h2>
            <label className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-700/50 rounded-xl border border-gray-200 dark:border-gray-600 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
              <div>
                <div className="font-medium text-gray-900 dark:text-white">Proactive Suggestions</div>
                <div className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  AI will automatically analyze your writing and suggest improvements while you type.
                </div>
              </div>
              <div className="relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus-within:ring-2 focus-within:ring-blue-500 focus-within:ring-offset-2 dark:focus-within:ring-offset-gray-800">
                <input
                  type="checkbox"
                  className="peer sr-only"
                  checked={autoSuggest}
                  onChange={(e) => setAutoSuggest(e.target.checked)}
                />
                <div className={`absolute h-6 w-11 rounded-full transition-colors ${autoSuggest ? 'bg-blue-600' : 'bg-gray-200 dark:bg-gray-600'}`}></div>
                <span
                  className={`absolute left-1 top-1 h-4 w-4 transform rounded-full bg-white transition-transform ${
                    autoSuggest ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </div>
            </label>
          </div>

          <div className="pt-6 border-t border-gray-100 dark:border-gray-700">
            <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">Account</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
              Sign in to apply paid entitlements and unlock Pro/Team gated features.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
              <input
                type="email"
                value={accountEmail}
                onChange={(event) => setAccountEmail(event.target.value)}
                placeholder="you@company.com"
                className="w-full px-3 py-2 rounded-lg bg-gray-100 dark:bg-gray-700 border border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
              />
              <input
                type="password"
                value={accountPassword}
                onChange={(event) => setAccountPassword(event.target.value)}
                placeholder="Password"
                className="w-full px-3 py-2 rounded-lg bg-gray-100 dark:bg-gray-700 border border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleRegister}
                disabled={accountLoadingAction !== null}
                className="px-3 py-2 rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-sm font-medium transition-colors disabled:opacity-50"
              >
                {accountLoadingAction === 'register' ? 'Creating...' : 'Create Account'}
              </button>
              <button
                type="button"
                onClick={handleLogin}
                disabled={accountLoadingAction !== null}
                className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors disabled:opacity-50"
              >
                {accountLoadingAction === 'login' ? 'Signing In...' : 'Sign In'}
              </button>
              <button
                type="button"
                onClick={handleLogout}
                disabled={accountLoadingAction !== null}
                className="px-3 py-2 rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-sm font-medium transition-colors disabled:opacity-50"
              >
                {accountLoadingAction === 'logout' ? 'Signing Out...' : 'Sign Out'}
              </button>
              {accountProfile && accountProfile.entitlements.planId !== 'starter' && (
                <button
                  type="button"
                  onClick={handleManageBilling}
                  disabled={accountLoadingAction !== null}
                  className="px-3 py-2 rounded-lg bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-300 text-sm font-medium transition-colors disabled:opacity-50"
                >
                  {accountLoadingAction === 'portal' ? 'Opening...' : 'Manage Billing'}
                </button>
              )}
            </div>
            <div className="mt-3 text-sm text-gray-600 dark:text-gray-300">
              {accountProfile ? (
                <div>
                  Signed in as <strong>{accountProfile.user.email}</strong>. Plan: <strong>{accountProfile.entitlements.planId}</strong> ({accountProfile.entitlements.status})
                  {accountProfile.entitlements.planId === 'team' &&
                    (accountProfile.entitlements.status === 'active' || accountProfile.entitlements.status === 'trialing') && (
                      <span>
                        {' '}
                        <Link to="/business" className="text-blue-600 dark:text-blue-400 underline underline-offset-2">
                          Open business dashboard
                        </Link>
                      </span>
                    )}
                </div>
              ) : (
                'Not signed in. Deep analysis remains on Starter limits until account entitlements are active.'
              )}
            </div>
          </div>

          <div className="pt-6 border-t border-gray-100 dark:border-gray-700">
            <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">Analytics</h2>
            <label className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-700/50 rounded-xl border border-gray-200 dark:border-gray-600 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
              <div>
                <div className="font-medium text-gray-900 dark:text-white">Product analytics</div>
                <div className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  Track usage and outcomes so you can optimize conversion and retention.
                </div>
              </div>
              <div className="relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus-within:ring-2 focus-within:ring-blue-500 focus-within:ring-offset-2 dark:focus-within:ring-offset-gray-800">
                <input
                  type="checkbox"
                  className="peer sr-only"
                  checked={analyticsEnabled}
                  onChange={(event) => setAnalyticsEnabled(event.target.checked)}
                />
                <div className={`absolute h-6 w-11 rounded-full transition-colors ${analyticsEnabled ? 'bg-blue-600' : 'bg-gray-200 dark:bg-gray-600'}`}></div>
                <span
                  className={`absolute left-1 top-1 h-4 w-4 transform rounded-full bg-white transition-transform ${
                    analyticsEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </div>
            </label>
          </div>

          <div className="pt-6 border-t border-gray-100 dark:border-gray-700">
            <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">Appearance</h2>
            <button
              type="button"
              onClick={toggleTheme}
              className="w-full flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-700/50 rounded-xl border border-gray-200 dark:border-gray-600 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              role="switch"
              aria-checked={theme === 'dark'}
            >
              <div className="flex items-center gap-3">
                {theme === 'dark' ? <Moon className="w-5 h-5 text-gray-400" /> : <Sun className="w-5 h-5 text-gray-600" />}
                <div className="text-left">
                  <div className="font-medium text-gray-900 dark:text-white">Dark Mode</div>
                  <div className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                    Switch between light and dark themes
                  </div>
                </div>
              </div>
              <div className={`w-11 h-6 rounded-full transition-colors ${theme === 'dark' ? 'bg-blue-600' : 'bg-gray-200 dark:bg-gray-600'}`}>
                <span className={`block h-4 w-4 m-1 rounded-full bg-white transform transition-transform ${theme === 'dark' ? 'translate-x-5' : 'translate-x-0'}`} />
              </div>
            </button>
          </div>

          <div className="pt-6 border-t border-gray-100 flex justify-end">
            <button
              type="button"
              onClick={handleSave}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-xl font-medium transition-colors"
            >
              <Save className="w-4 h-4" />
              Save Preferences
            </button>
          </div>
        </motion.div>
      </div>
    </main>
  );
}

import { sanitizeRequiredUserText, sanitizeUrl } from './security';
import { getStoredAccountToken } from '../services/account';

type EventCategory = 'engagement' | 'ai' | 'error' | 'performance';

interface AnalyticsEvent {
  category: EventCategory;
  action: string;
  label?: string;
  value?: number;
  metadata?: Record<string, unknown>;
}

interface AnalyticsPayload {
  category: EventCategory;
  action: string;
  label: string;
  value?: number;
  page: string;
  metadata: Record<string, string | number | boolean | null>;
}

class Analytics {
  private static instance: Analytics;
  private enabled: boolean = false;
  private readonly clientAuthToken: string = sanitizeRequiredUserText(import.meta.env.VITE_AI_API_AUTH_TOKEN ?? '', 500);

  private constructor() {
    if (typeof window !== 'undefined') {
      this.enabled = localStorage.getItem('analytics-enabled') === 'true';
    }
  }

  static getInstance(): Analytics {
    if (!Analytics.instance) {
      Analytics.instance = new Analytics();
    }
    return Analytics.instance;
  }

  enable(): void {
    this.enabled = true;
    localStorage.setItem('analytics-enabled', 'true');
  }

  disable(): void {
    this.enabled = false;
    localStorage.setItem('analytics-enabled', 'false');
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  track(event: AnalyticsEvent): void {
    if (!this.enabled) return;

    const action = sanitizeRequiredUserText(event.action, 80);
    if (!action) return;

    const url = typeof window !== 'undefined' ? sanitizeUrl(window.location.href) : '';
    const page = (() => {
      if (!url) return '';
      try {
        const parsed = new URL(url);
        return `${parsed.pathname}${parsed.search}`.slice(0, 160);
      } catch {
        return '';
      }
    })();

    const payload: AnalyticsPayload = {
      category: event.category,
      action,
      label: sanitizeRequiredUserText(event.label ?? '', 160),
      value: typeof event.value === 'number' && Number.isFinite(event.value) ? event.value : undefined,
      page,
      metadata: this.sanitizeMetadata(event.metadata ?? {}),
    };

    console.log('[Analytics]', payload);
    void this.send(payload);
  }

  private sanitizeMetadata(metadata: Record<string, unknown>): Record<string, string | number | boolean | null> {
    const normalized: Record<string, string | number | boolean | null> = {};
    const entries = Object.entries(metadata).slice(0, 12);

    for (const [rawKey, rawValue] of entries) {
      const key = sanitizeRequiredUserText(rawKey, 60);
      if (!key) continue;

      if (typeof rawValue === 'string') {
        normalized[key] = rawValue.slice(0, 200);
      } else if (typeof rawValue === 'number') {
        normalized[key] = Number.isFinite(rawValue) ? rawValue : 0;
      } else if (typeof rawValue === 'boolean' || rawValue === null) {
        normalized[key] = rawValue;
      } else {
        normalized[key] = sanitizeRequiredUserText(String(rawValue), 200);
      }
    }

    return normalized;
  }

  private async send(payload: AnalyticsPayload): Promise<void> {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
    };

    if (this.clientAuthToken) {
      headers.Authorization = `Bearer ${this.clientAuthToken}`;
    }

    const accountToken = getStoredAccountToken();
    if (accountToken) {
      headers['X-Account-Token'] = accountToken;
    }

    try {
      await fetch('/api/analytics/event', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        keepalive: true,
      });
    } catch {
      // Non-blocking best-effort transport.
    }
  }

  trackPageView(pageName: string): void {
    this.track({
      category: 'engagement',
      action: 'page_view',
      label: pageName,
    });
  }

  trackAIRequest(model: string, type: string, success: boolean): void {
    this.track({
      category: 'ai',
      action: success ? 'request_success' : 'request_error',
      label: `${model}_${type}`,
      metadata: { model, type, success },
    });
  }

  trackError(errorType: string, message: string): void {
    this.track({
      category: 'error',
      action: errorType,
      label: message,
    });
  }

  trackPerformance(metricName: string, value: number): void {
    this.track({
      category: 'performance',
      action: metricName,
      value,
    });
  }
}

export const analytics = Analytics.getInstance();

export function useAnalytics() {
  return analytics;
}

export interface PricingPlan {
  id: 'starter' | 'pro' | 'team';
  name: string;
  priceMonthly: number;
  description: string;
  ctaLabel: string;
  highlight?: boolean;
  features: string[];
}

export const pricingPlans: PricingPlan[] = [
  {
    id: 'starter',
    name: 'Starter',
    priceMonthly: 0,
    description: 'For trying Magic Writer on personal drafts.',
    ctaLabel: 'Start Free',
    features: [
      'Core editor + local documents',
      'Basic AI draft generation',
      'Limited AI suggestions',
      'Single-user workspace',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    priceMonthly: 19,
    description: 'For professionals who write daily with AI support.',
    ctaLabel: 'Upgrade to Pro',
    highlight: true,
    features: [
      'Unlimited AI drafts and rewrites',
      'Deep analysis + grammar checks',
      'Focus profiles (SEO, career, academic)',
      'Priority model fallback + faster response',
    ],
  },
  {
    id: 'team',
    name: 'Team',
    priceMonthly: 49,
    description: 'For small teams with shared writing workflows.',
    ctaLabel: 'Contact Sales',
    features: [
      'Everything in Pro',
      'Shared templates + workspace defaults',
      'Usage analytics dashboard',
      'Admin controls and billing management',
    ],
  },
];

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Magic Writer is an AI-powered writing assistant with a React frontend, Express backend, and Google Gemini integration. The app supports draft generation, document editing, billing with Stripe, and business analytics.

**AI Studio App**: https://ai.studio/apps/8ffdae06-2907-4ea7-8461-f52f771e76fb

## Development Commands

```bash
# Run both frontend and backend concurrently
npm run dev:all

# Run frontend only (port 3000, proxies API to backend)
npm run dev

# Run backend only (port 3001)
npm run server

# TypeScript type checking
npm run typecheck

# API security tests (rate limiting, validation, misconfiguration handling)
npm run test:api

# Full security verification (typecheck + API tests + audit)
npm run security:check

# Unit/integration tests
npm run test

# Test a single file
npx vitest run src/test/specific-file.test.ts

# UI mode for tests
npm run test:ui

# Test coverage report
npm run test:coverage

# Accessibility tests
npm run test:a11y

# E2E tests with Playwright
npm run test:e2e

# E2E tests with visible browser
npm run test:e2e:headed

# Lighthouse performance audit
npm run qa:lighthouse

# Build for production
npm run build
```

## Architecture

### Frontend (src/)
- **React 19** with React Router 7 for routing
- **Vite** with PWA plugin for builds
- **Tailwind CSS v4** via `@tailwindcss/vite`
- **Framer Motion** for animations
- **LocalForage** for offline document storage
- Routes: `/` (home), `/doc/:id` (editor), `/settings`, `/pricing`, `/business`

**Key Directories**:
- `src/components/` - React components (Editor, Sidebar, Assistant, etc.)
- `src/pages/` - Route pages (Settings, Pricing, Business)
- `src/services/` - API client services (ai.ts, account.ts, billing.ts, business.ts, store.ts)
- `src/lib/` - Utilities (security.ts, analytics.ts, logger.ts)
- `src/hooks/` - Custom React hooks (useEditor.tsx)
- `src/test/` - Test files

### Backend (server/index.ts)
- **Express.js** with Helmet security headers
- **Google Gemini** via `@google/genai` for AI features
- **File-based persistence** at `server/.data/app-state.json`
- **Optional Redis** support for distributed rate limiting

### API Routes

**AI Endpoints** (require `GEMINI_API_KEY`, optional bearer auth via `AI_API_AUTH_TOKEN`):
| Endpoint | Purpose |
|----------|---------|
| `POST /api/ai/generate-draft` | Create AI draft from prompt/files |
| `POST /api/ai/rewrite` | Rewrite text with instructions |
| `POST /api/ai/continue` | Continue writing from context |
| `POST /api/ai/analyze` | Deep analysis (Pro/Team only) |
| `POST /api/ai/suggestions` | Writing suggestions |
| `POST /api/ai/grammar` | Grammar corrections |
| `POST /api/ai/chat` | Conversational AI assistant |

**Account Endpoints**:
| Endpoint | Purpose |
|----------|---------|
| `POST /api/account/register` | Create account |
| `POST /api/account/login` | Authenticate |
| `GET /api/account/me` | Get current user |
| `POST /api/account/logout` | Invalidate current session |
| `POST /api/account/invalidate-sessions` | Invalidate all other sessions |
| `GET /api/csrf-token` | Get CSRF token for session |

**Billing Endpoints**:
| Endpoint | Purpose |
|----------|---------|
| `GET /api/billing/config` | Get billing provider config |
| `POST /api/billing/checkout` | Create checkout session |
| `POST /api/billing/portal` | Manage subscription (authenticated) |
| `GET /api/billing/entitlements` | Get plan entitlements |
| `POST /api/billing/webhook` | Stripe webhook ingestion |

**Analytics & Business**:
| Endpoint | Purpose |
|----------|---------|
| `POST /api/analytics/event` | Track analytics events |
| `GET /api/business/metrics` | Business dashboard (Team plan) |

### Rate Limiting & Quotas
- Per-endpoint rate limits with `X-RateLimit-*` headers
- Plan-based AI quotas enforced via `X-Plan-Quota-*` headers
- Redis-backed store when `REDIS_URL` is set; falls back to in-memory

## Environment Variables

Required:
- `GEMINI_API_KEY` - Google Gemini API key

Optional:
- `AI_API_AUTH_TOKEN` - Bearer token to protect `/api/ai/*` endpoints
- `VITE_AI_API_AUTH_TOKEN` - Same token for browser (for local dev with auth)
- `REDIS_URL` - Enable Redis-backed rate limiting
- `BILLING_PROVIDER=mock|stripe|disabled` - Default: `mock` (Stripe if key set)
- `STRIPE_SECRET_KEY` - Stripe secret key for API calls
- `STRIPE_WEBHOOK_SECRET` - Stripe webhook signature verification
- `STRIPE_PRICE_STARTER`, `STRIPE_PRICE_PRO`, `STRIPE_PRICE_TEAM` - Stripe price IDs
- `STRIPE_API_BASE_URL` - Override Stripe API URL (for testing)
- `BILLING_WEBHOOK_AUTH_TOKEN` - Optional bearer token for `/api/billing/webhook`
- `APP_BASE_URL` - Base URL for redirect URLs (defaults to localhost)
- `APP_STATE_FILE` - Path to state file (default: `server/.data/app-state.json`)
- `SESSION_SIGNING_KEY` - HMAC key for session tokens (auto-generated if not set)
- `TRUST_PROXY=true` - When behind reverse proxy
- `GEMINI_MODEL_PRO`, `GEMINI_MODEL_FLASH`, `GEMINI_MODEL_FALLBACK` - Pin model versions

## Testing Strategy

- **Unit tests**: Vitest with React Testing Library + jest-axe for accessibility
- **Test setup**: `src/test/setup.ts` configures jsdom environment and global mocks
- **API tests**: Self-contained server tests that load/persist to temporary state files
- **E2E tests**: Playwright with config in `playwright.config.ts`
- **Coverage**: V8 provider with HTML/JSON/text reporters

API tests create isolated state files per test run to avoid conflicts and are cleaned up after. The test suite includes security tests for rate limiting, input validation, and misconfiguration handling.

## Key Implementation Notes

### Development Workflow
- Backend runs on port 3001; Vite dev server on port 3000
- Vite proxies `/api/ai/*` and `/api/billing/*` to backend (configured in `vite.config.ts`)
- Use `npm run dev:all` to run both servers concurrently

### Security Features
- **Request validation**: Zod schemas with strict input sanitization
- **Prompt injection detection**: Pattern-based detection and neutralization in AI endpoints
- **SSRF protection**: Private IP validation for external requests
- **Rate limiting**: Per-endpoint limits with Redis or in-memory store
- **Session security**: HMAC-signed tokens with 30-day TTL
- **CSRF protection**: Token generation endpoint for authenticated sessions
- **Webhook verification**: Stripe signature validation with replay protection

### AI Integration
- All AI endpoints sanitize and truncate text to prevent prompt injection
- Deep analysis (`/api/ai/analyze`) requires Pro/Team entitlements (checked server-side)
- Fallback model support for resilience
- Structured output using Gemini's JSON schema mode for suggestions

### Billing & Subscriptions
- Billing uses Stripe when configured, falls back to mock mode
- Mock mode redirects to `/pricing?mockCheckout=1` for testing
- Webhook events tracked by `eventId` for idempotency
- Account sessions stored in `server/.data/app-state.json` with 30-day TTL
- Subscription state includes MRR tracking and revenue change events

### Client-Side Architecture
- **Document storage**: LocalForage for offline-first document persistence
- **Services layer**: Separate modules for AI, account, billing, business, and store operations
- **Analytics**: Opt-in event tracking with server-side aggregation
- **Workspace Focus**: User-configurable writing profiles (General, SEO, Career, Academic)

### State Persistence
- Server state persisted to `server/.data/app-state.json` (configurable via `APP_STATE_FILE`)
- Includes users, sessions, subscriptions, analytics events, and webhook counters
- Debounced writes to avoid excessive I/O
- State loaded on server startup
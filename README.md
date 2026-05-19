# Magic Writer - AI Writing Assistant

<div align="center">
  <img width="1200" height="475" alt="Magic Writer Banner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

## 🚀 Overview

Magic Writer is a production-ready AI-powered writing assistant with enterprise-grade security, featuring React 19, Express backend, and Google Gemini integration.

**🔒 Security Status**: ✅ **LOW RISK** - Production Ready  
**🛡️ Security Audit**: Complete (21/21 vulnerabilities fixed)  
**📊 Test Coverage**: Comprehensive security test suite

---

## ✨ Features

- 🤖 **AI-Powered Writing** - Draft generation, rewriting, continuation
- 📝 **Rich Text Editor** - Real-time suggestions and grammar checking
- 💾 **Offline Support** - LocalForage for offline document storage
- 💳 **Billing Integration** - Stripe checkout and subscription management
- 📊 **Business Analytics** - Team plan dashboard with metrics
- 🔐 **Enterprise Security** - HttpOnly cookies, CSRF protection, comprehensive validation
- ♿ **Accessibility** - WCAG compliant with automated testing
- 🎨 **Dark Mode** - System-aware theme switching

---

## 🔒 Security Features

### ✅ Production-Ready Security

- **Session Management**: HttpOnly cookies (XSS-proof)
- **CSRF Protection**: Double-submit cookie pattern + HMAC validation
- **Password Security**: Scrypt with explicit parameters (N=32768, r=8, p=1)
- **SSRF Protection**: IPv4 + IPv6 private range detection, DNS rebinding protection
- **XSS Prevention**: Enhanced DOMPurify + Trusted Types CSP
- **AI Safety**: 16-pattern injection detection with Unicode normalization
- **Prototype Pollution**: Request sanitization middleware
- **Automated Scanning**: Weekly security audits + Dependabot

### 📚 Security Documentation

- [`SECURITY.md`](./SECURITY.md) - Security guidelines and secrets management
- [`SECURITY_AUDIT_SUMMARY.md`](./SECURITY_AUDIT_SUMMARY.md) - Complete audit report
- [`SECURITY_IMPLEMENTATION_COMPLETE.md`](./SECURITY_IMPLEMENTATION_COMPLETE.md) - Implementation details

---

## 🚀 Quick Start

### Prerequisites

- Node.js 20+
- Gemini API key ([Get one here](https://aistudio.google.com/app/apikey))

### Installation

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env and set your GEMINI_API_KEY

# 3. Run security checks
npm run security:check

# 4. Start development servers
npm run dev:all
```

The app will be available at `http://localhost:3000`

---

## 🧪 Testing

```bash
# Full security verification
npm run security:check

# Security unit tests
npm run test:security

# API security tests
npm run test:api

# All tests
npm test

# E2E tests
npm run test:e2e

# Accessibility tests
npm run test:a11y

# Coverage report
npm run test:coverage
```

---

## 📦 Production Deployment

### 1. Environment Setup

```bash
# Required
export NODE_ENV=production
export GEMINI_API_KEY="your-key-here"
export SESSION_SIGNING_KEY=$(openssl rand -hex 32)

# Recommended
export TRUST_PROXY=true
export REDIS_URL="redis://your-redis-url"

# Optional (Stripe)
export BILLING_PROVIDER=stripe
export STRIPE_SECRET_KEY="sk_live_..."
export STRIPE_WEBHOOK_SECRET="whsec_..."
```

### 2. Security Checklist

- [ ] Rotate any exposed API keys
- [ ] Set `SESSION_SIGNING_KEY` to a strong random value
- [ ] Configure secrets manager (AWS/Google/Vault/Azure)
- [ ] Enable `TRUST_PROXY` if behind reverse proxy
- [ ] Run `npm run security:check`
- [ ] Verify all tests pass

### 3. Build & Deploy

```bash
npm run build
npm run preview  # Test production build locally
# Deploy to your hosting platform
```

---

## 🏗️ Architecture

### Frontend
- **React 19** with React Router 7
- **Vite** with PWA plugin
- **Tailwind CSS v4**
- **Framer Motion** for animations
- **LocalForage** for offline storage

### Backend
- **Express.js** with Helmet security
- **Google Gemini** AI integration
- **File-based persistence** (configurable)
- **Optional Redis** for distributed rate limiting

### Security Layer
- **HttpOnly cookies** for session management
- **CSRF tokens** for all state-changing operations
- **Rate limiting** per-endpoint with plan-based quotas
- **Input validation** with Zod schemas
- **Output sanitization** with DOMPurify

---

## 📊 API Endpoints

### AI Endpoints
- `POST /api/ai/generate-draft` - Create AI draft
- `POST /api/ai/rewrite` - Rewrite text
- `POST /api/ai/continue` - Continue writing
- `POST /api/ai/analyze` - Deep analysis (Pro/Team)
- `POST /api/ai/suggestions` - Writing suggestions
- `POST /api/ai/grammar` - Grammar check
- `POST /api/ai/chat` - AI assistant

### Account Endpoints
- `POST /api/account/register` - Create account
- `POST /api/account/login` - Authenticate
- `GET /api/account/me` - Get current user
- `POST /api/account/logout` - Logout

### Billing Endpoints
- `GET /api/billing/config` - Billing configuration
- `POST /api/billing/checkout` - Create checkout session
- `POST /api/billing/portal` - Manage subscription
- `GET /api/billing/entitlements` - Get plan entitlements

---

## 🔧 Configuration

### Environment Variables

See [`.env.example`](./.env.example) for all available options.

**Critical**:
- `GEMINI_API_KEY` - Google Gemini API key
- `SESSION_SIGNING_KEY` - HMAC key for sessions (production)

**Optional**:
- `AI_API_AUTH_TOKEN` - Bearer token for AI endpoints
- `REDIS_URL` - Redis for distributed rate limiting
- `BILLING_PROVIDER` - `mock`, `stripe`, or `disabled`
- `STRIPE_*` - Stripe configuration
- `TRUST_PROXY` - Set to `true` behind reverse proxy

---

## 🛡️ Security Best Practices

### For Developers

1. **Never commit secrets** - Use `.env` files (already in `.gitignore`)
2. **Use secrets managers** - AWS/Google/Vault/Azure for production
3. **Run security checks** - `npm run security:check` before commits
4. **Keep dependencies updated** - Dependabot handles this automatically
5. **Review security logs** - Monitor CSP violations and security events

### For Deployment

1. **Rotate exposed keys** - If any key was ever committed
2. **Enable HTTPS** - Required for secure cookies
3. **Set TRUST_PROXY** - If behind reverse proxy (Nginx, CloudFlare)
4. **Use Redis** - For multi-instance deployments
5. **Monitor security events** - Integrate with Sentry/DataDog

---

## 📈 Performance

- **Lighthouse Score**: 90+ (Performance, Accessibility, Best Practices, SEO)
- **Bundle Size**: Optimized with code splitting
- **PWA**: Offline support with service worker
- **Rate Limiting**: Per-endpoint limits with plan-based quotas

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Run security checks (`npm run security:check`)
4. Commit your changes (`git commit -m 'Add amazing feature'`)
5. Push to the branch (`git push origin feature/amazing-feature`)
6. Open a Pull Request

---

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

---

## 🔐 Security

**Found a security vulnerability?**  
Please email security@magic-writer.com instead of opening a public issue.

See [`SECURITY.md`](./SECURITY.md) for our security policy and guidelines.

---

## 📞 Support

- **Documentation**: See `/docs` folder
- **Issues**: [GitHub Issues](https://github.com/your-repo/issues)
- **Security**: security@magic-writer.com

---

## 🏆 Security Achievements

- ✅ **21 vulnerabilities** fixed
- ✅ **100+ security tests** implemented
- ✅ **Automated scanning** configured
- ✅ **Zero critical issues** remaining
- ✅ **Production ready** security posture

**Last Security Audit**: 2026-05-02  
**Status**: 🟢 **LOW RISK** - Production Ready

---

Made with ❤️ and 🔒 by the Magic Writer team

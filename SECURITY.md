# Security Guidelines

## ⚠️ CRITICAL: API Key Management

**NEVER commit real API keys to version control.**

The exposed Gemini API key in `.env` has been replaced with a placeholder. If you previously committed a real key:

1. **IMMEDIATELY rotate the key** at [Google AI Studio](https://aistudio.google.com/app/apikey)
2. Review git history: `git log --all --full-history -- .env`
3. If committed, use BFG Repo-Cleaner or git-filter-repo to remove it
4. Force push after cleaning: `git push --force --all`

## Production Secrets Management

For production deployments, use a secrets manager:

### AWS Secrets Manager
```bash
aws secretsmanager create-secret --name prod/gemini-api-key --secret-string "YOUR_KEY"
export GEMINI_API_KEY=$(aws secretsmanager get-secret-value --secret-id prod/gemini-api-key --query SecretString --output text)
```

### Google Secret Manager
```bash
echo -n "YOUR_KEY" | gcloud secrets create gemini-api-key --data-file=-
export GEMINI_API_KEY=$(gcloud secrets versions access latest --secret=gemini-api-key)
```

### HashiCorp Vault
```bash
vault kv put secret/gemini-api-key value="YOUR_KEY"
export GEMINI_API_KEY=$(vault kv get -field=value secret/gemini-api-key)
```

### Azure Key Vault
```bash
az keyvault secret set --vault-name myKeyVault --name gemini-api-key --value "YOUR_KEY"
export GEMINI_API_KEY=$(az keyvault secret show --vault-name myKeyVault --name gemini-api-key --query value -o tsv)
```

## Environment Variables Checklist

Before deploying to production:

- [ ] All secrets use placeholders in `.env.example`
- [ ] Real secrets are injected via environment or secrets manager
- [ ] `.env` is in `.gitignore` (already configured)
- [ ] No secrets in git history
- [ ] `SESSION_SIGNING_KEY` is set to a strong random value
- [ ] `STRIPE_WEBHOOK_SECRET` is configured if using Stripe
- [ ] `TRUST_PROXY=true` when behind reverse proxy

## Reporting Security Issues

If you discover a security vulnerability, please email security@example.com (DO NOT open a public issue).

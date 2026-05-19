const fs = require('fs');

const FILE_PATH = 'server/index.ts';
let content = fs.readFileSync(FILE_PATH, 'utf8');

// Add prisma import at the top
if (!content.includes('import { prisma } from "./db";')) {
  content = content.replace(
    "import express, { Request, Response, NextFunction } from 'express';",
    "import express, { Request, Response, NextFunction } from 'express';\nimport { prisma } from './db';"
  );
}

// 1. Replace usersByEmail.get(email) -> await prisma.user.findUnique({ where: { email } })
content = content.replace(/usersByEmail\.get\((.*?)\)/g, 'await prisma.user.findUnique({ where: { email: $1 } })');

// 2. Replace usersByEmail.set(email, user) -> await prisma.user.upsert(...)
content = content.replace(/usersByEmail\.set\((.*?),\s*(.*?)\)/g, 'await prisma.user.upsert({ where: { email: $1 }, update: $2, create: $2 })');

// 3. Replace usersByEmail.has(email) -> (await prisma.user.count({ where: { email } })) > 0
content = content.replace(/usersByEmail\.has\((.*?)\)/g, '(await prisma.user.count({ where: { email: $1 } })) > 0');

// 4. Replace sessionsByToken.get(token) -> await prisma.session.findUnique({ where: { token } })
content = content.replace(/sessionsByToken\.get\((.*?)\)/g, 'await prisma.session.findUnique({ where: { token: $1 } })');

// 5. Replace sessionsByToken.set(token, session) -> await prisma.session.upsert(...)
content = content.replace(/sessionsByToken\.set\((.*?),\s*(.*?)\)/g, 'await prisma.session.upsert({ where: { token: $1 }, update: $2, create: $2 })');

// 6. Replace sessionsByToken.delete(token) -> await prisma.session.delete({ where: { token } }).catch(() => {})
content = content.replace(/sessionsByToken\.delete\((.*?)\)/g, 'await prisma.session.delete({ where: { token: $1 } }).catch(() => {})');

// 7. Replace billingSubscriptions.get(email) -> await prisma.billingSubscription.findUnique({ where: { email } })
content = content.replace(/billingSubscriptions\.get\((.*?)\)/g, 'await prisma.billingSubscription.findUnique({ where: { email: $1 } })');

// 8. Replace billingSubscriptions.set(email, sub) -> await prisma.billingSubscription.upsert(...)
content = content.replace(/billingSubscriptions\.set\((.*?),\s*(.*?)\)/g, 'await prisma.billingSubscription.upsert({ where: { email: $1 }, update: $2, create: $2 })');

// 9. Add async to functions containing these replacements
const functionRegex = /function\s+(\w+)\s*\((.*?)\)\s*(:\s*[\w<>]+)?\s*\{/g;
let match;
const funcsToAsync = [
  'getUserByEmail', 'createSessionForUser', 'getValidSessionFromRequest', 
  'getSessionTokenFromRequest', 'createUser', 'getBillingSubscription', 
  'upsertBillingSubscription', 'buildBusinessMetrics'
];

funcsToAsync.forEach(func => {
  const funcDef = new RegExp(`function\\s+${func}\\s*\\(`, 'g');
  content = content.replace(funcDef, `async function ${func}(`);
});

// Write it back
fs.writeFileSync(FILE_PATH, content, 'utf8');
console.log('Database replacement script executed.');

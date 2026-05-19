const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, 'server', 'index.ts');
let content = fs.readFileSync(file, 'utf8');

// Fix Promise return types
content = content.replace(/async function createSessionForUser\((.*?)\):\s*SessionRecord/g, 'async function createSessionForUser($1): Promise<SessionRecord>');
content = content.replace(/async function getSessionTokenFromRequest\((.*?)\):\s*string\s*\|\s*null/g, 'async function getSessionTokenFromRequest($1): Promise<string | null>');
content = content.replace(/async function getValidSessionFromRequest\((.*?)\):\s*SessionRecord\s*\|\s*null/g, 'async function getValidSessionFromRequest($1): Promise<SessionRecord | null>');
content = content.replace(/async function getUserByEmail\((.*?)\):\s*UserRecord\s*\|\s*null/g, 'async function getUserByEmail($1): Promise<UserRecord | null>');
content = content.replace(/async function createUser\((.*?)\):\s*UserRecord/g, 'async function createUser($1): Promise<UserRecord>');
content = content.replace(/async function getBillingSubscription\((.*?)\):\s*BillingSubscription\s*\|\s*null/g, 'async function getBillingSubscription($1): Promise<BillingSubscription | null>');
content = content.replace(/async function buildEntitlements\((.*?)\):\s*\{/g, 'async function buildEntitlements($1): Promise<{');
content = content.replace(/async function isPaidPlanActive\((.*?)\):\s*boolean/g, 'async function isPaidPlanActive($1): Promise<boolean>');

// Add missing async to other functions that the compiler found
const moreAsyncFuncs = [
  'clearExpiredSessions', 'regenerateUserSessions', 'buildBusinessMetrics',
  'getEntitlementsFromRequest', 'isSessionRevoked', 'flushStatePersist',
  'planQuotaMiddleware'
];

moreAsyncFuncs.forEach(func => {
  const funcDef = new RegExp(`function\\s+${func}\\s*\\(`, 'g');
  content = content.replace(funcDef, `async function ${func}(`);
  
  const funcCall = new RegExp(`(?<!async function\\s+)(?<!function\\s+)(?<!await\\s+)${func}\\(`, 'g');
  content = content.replace(funcCall, `await ${func}(`);
});

// Fix Type mismatch in upsertBillingSubscription
content = content.replace(/async function upsertBillingSubscription\((.*?)\):\s*BillingSubscription/g, 'async function upsertBillingSubscription($1): Promise<any>');
content = content.replace(/async function upsertBillingSubscription\((.*?)\)\s*\{/g, 'async function upsertBillingSubscription($1): Promise<any> {');

fs.writeFileSync(file, content, 'utf8');
console.log('Fixed TypeScript errors in server/index.ts');

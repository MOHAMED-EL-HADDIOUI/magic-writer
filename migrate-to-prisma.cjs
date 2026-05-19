const fs = require('fs');
const path = require('path');

const serverDir = path.join(__dirname, 'server');
const routesDir = path.join(serverDir, 'routes');

function processFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  let content = fs.readFileSync(filePath, 'utf8');
  let originalContent = content;

  // Add Prisma import if needed
  if (content.includes('usersByEmail') || content.includes('sessionsByToken') || content.includes('billingSubscriptions')) {
    if (!content.includes('import { prisma }')) {
      content = `import { prisma } from '${filePath.includes('routes') ? '../db' : './db'}';\n` + content;
    }
  }

  // Database Replacements
  content = content.replace(/usersByEmail\.get\((.*?)\)/g, 'await prisma.user.findUnique({ where: { email: $1 } })');
  content = content.replace(/usersByEmail\.set\((.*?),\s*(.*?)\)/g, 'await prisma.user.upsert({ where: { email: $1 }, update: $2, create: $2 })');
  content = content.replace(/usersByEmail\.has\((.*?)\)/g, '(await prisma.user.count({ where: { email: $1 } })) > 0');
  
  content = content.replace(/sessionsByToken\.get\((.*?)\)/g, 'await prisma.session.findUnique({ where: { token: $1 } })');
  content = content.replace(/sessionsByToken\.set\((.*?),\s*(.*?)\)/g, 'await prisma.session.upsert({ where: { token: $1 }, update: $2, create: $2 })');
  content = content.replace(/sessionsByToken\.delete\((.*?)\)/g, 'await prisma.session.delete({ where: { token: $1 } }).catch(() => {})');
  content = content.replace(/sessionsByToken\.entries\(\)/g, 'Object.entries(await prisma.session.findMany())');
  
  content = content.replace(/billingSubscriptions\.get\((.*?)\)/g, 'await prisma.billingSubscription.findUnique({ where: { email: $1 } })');
  content = content.replace(/billingSubscriptions\.set\((.*?),\s*(.*?)\)/g, 'await prisma.billingSubscription.upsert({ where: { email: $1 }, update: $2, create: $2 })');

  // Async function injections
  const funcsToAsync = [
    'getUserByEmail', 'createSessionForUser', 'getValidSessionFromRequest', 
    'getSessionTokenFromRequest', 'createUser', 'getBillingSubscription', 
    'upsertBillingSubscription', 'buildBusinessMetrics', 'buildEntitlements',
    'isPaidPlanActive'
  ];

  funcsToAsync.forEach(func => {
    // Make function declarations async
    const funcDef = new RegExp(`function\\s+${func}\\s*\\(`, 'g');
    content = content.replace(funcDef, `async function ${func}(`);
    
    // Add await to function calls
    const funcCall = new RegExp(`(?<!async function\\s+)(?<!function\\s+)(?<!await\\s+)${func}\\(`, 'g');
    content = content.replace(funcCall, `await ${func}(`);
  });

  if (content !== originalContent) {
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`Updated ${filePath}`);
  }
}

// Process index.ts
processFile(path.join(serverDir, 'index.ts'));

// Process all route files
if (fs.existsSync(routesDir)) {
  const routes = fs.readdirSync(routesDir);
  routes.forEach(route => {
    if (route.endsWith('.ts')) {
      processFile(path.join(routesDir, route));
    }
  });
}

console.log('Database wired to Prisma successfully!');

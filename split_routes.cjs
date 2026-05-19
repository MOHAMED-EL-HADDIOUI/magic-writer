const { Project, SyntaxKind } = require('ts-morph');
const fs = require('fs');
const path = require('path');

const project = new Project();
project.addSourceFileAtPath('server/index.ts');
const sourceFile = project.getSourceFileOrThrow('server/index.ts');

const routesDir = path.join(__dirname, 'server', 'routes');
if (!fs.existsSync(routesDir)) {
  fs.mkdirSync(routesDir);
}

// Map endpoints to files
const routeMap = {
  '/api/account': 'account.ts',
  '/api/ai': 'ai.ts',
  '/api/billing': 'billing.ts',
  '/api/analytics': 'analytics.ts',
  '/api/business': 'business.ts'
};

const routeGroups = {};
for (const prefix of Object.keys(routeMap)) {
  routeGroups[prefix] = [];
}

// Find all app.post, app.get, etc.
const callExpressions = sourceFile.getDescendantsOfKind(SyntaxKind.CallExpression);
const appCalls = callExpressions.filter(call => {
  const expr = call.getExpression().getText();
  return expr === 'app.post' || expr === 'app.get' || expr === 'app.put' || expr === 'app.delete';
});

appCalls.forEach(call => {
  const args = call.getArguments();
  if (args.length > 0 && args[0].getKind() === SyntaxKind.StringLiteral) {
    const routePath = args[0].getLiteralText();
    for (const prefix of Object.keys(routeMap)) {
      if (routePath.startsWith(prefix)) {
        // Create an equivalent router.post(...) string
        const method = call.getExpression().getName(); // get or post
        let routeCode = call.getText();
        routeCode = routeCode.replace(/^app\./, 'router.');
        routeGroups[prefix].push(routeCode);
        
        // Remove from index.ts
        call.getParentIfKindOrThrow(SyntaxKind.ExpressionStatement).remove();
        break;
      }
    }
  }
});

// Generate files
for (const [prefix, routes] of Object.entries(routeGroups)) {
  if (routes.length === 0) continue;
  const fileName = routeMap[prefix];
  
  // Create a naive import of everything exported from index.ts
  const fileContent = `import { Router } from 'express';\nimport { z } from 'zod';\nimport * as core from '../index';\n\nexport const router = Router();\n\n// Inject core into scope for easy migration\nconst { ${sourceFile.getFunctions().map(f => f.getName()).filter(Boolean).join(', ')}, ${sourceFile.getVariableDeclarations().map(v => v.getName()).join(', ')} } = core as any;\n\n${routes.join(';\n\n')};\n`;
  fs.writeFileSync(path.join(routesDir, fileName), fileContent);
  
  // Add app.use to index.ts
  sourceFile.addStatements(`app.use('${prefix}', require('./routes/${fileName.replace('.ts', '')}').router);`);
}

// Export all functions and variables in index.ts to satisfy the new routers
sourceFile.getFunctions().forEach(f => { if (!f.isExported() && f.getName()) f.setIsExported(true); });
sourceFile.getVariableStatements().forEach(v => { if (!v.isExported()) v.setIsExported(true); });

sourceFile.saveSync();
console.log('Routes extracted and exported successfully.');

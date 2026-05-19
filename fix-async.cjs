const fs = require('fs');
const path = require('path');

const routesDir = path.join(__dirname, 'server', 'routes');
if (!fs.existsSync(routesDir)) process.exit(0);

const files = fs.readdirSync(routesDir);
files.forEach(file => {
  if (!file.endsWith('.ts')) return;
  const filePath = path.join(routesDir, file);
  let content = fs.readFileSync(filePath, 'utf8');
  
  // Replace: router.get('/path', (req, res) => {
  // With: router.get('/path', async (req, res) => {
  content = content.replace(/router\.(get|post|put|delete)\('([^']+)',\s*\(([^)]+)\)\s*=>\s*\{/g, "router.$1('$2', async ($3) => {");
  
  // Also fix: router.post('/api/csp-report', express.json(...), (req, res) => {
  content = content.replace(/router\.(get|post|put|delete)\('([^']+)',\s*([^,]+),\s*\(([^)]+)\)\s*=>\s*\{/g, "router.$1('$2', $3, async ($4) => {");

  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`Fixed async in ${file}`);
});

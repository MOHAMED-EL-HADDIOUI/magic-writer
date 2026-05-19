import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import lighthouse from 'lighthouse';
import { launch } from 'chrome-launcher';

const reportsDir = join(process.cwd(), 'reports');
if (!existsSync(reportsDir)) {
  mkdirSync(reportsDir, { recursive: true });
}

const targets = [
  { name: 'home', url: 'http://127.0.0.1:4173/' },
  { name: 'settings', url: 'http://127.0.0.1:4173/settings' },
];

const chrome = await launch({
  chromeFlags: ['--headless', '--no-sandbox', '--disable-gpu'],
});

try {
  for (const target of targets) {
    const result = await lighthouse(target.url, {
      port: chrome.port,
      output: 'json',
      logLevel: 'error',
      onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
    });

    if (!result || !result.lhr) {
      throw new Error(`No Lighthouse result for ${target.name}`);
    }

    const outputPath = join(reportsDir, `lighthouse-${target.name}.json`);
    const reportJson = typeof result.report === 'string' ? result.report : result.report[0];
    writeFileSync(outputPath, reportJson, 'utf8');

    const toPercent = (value) => `${Math.round((value ?? 0) * 100)}`;
    console.log(
      `${target.name}: perf ${toPercent(result.lhr.categories.performance?.score)} | a11y ${toPercent(
        result.lhr.categories.accessibility?.score,
      )} | bp ${toPercent(result.lhr.categories['best-practices']?.score)} | seo ${toPercent(
        result.lhr.categories.seo?.score,
      )}`,
    );
  }
} finally {
  try {
    await chrome.kill();
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes('EPERM')) {
      throw error;
    }
  }
}

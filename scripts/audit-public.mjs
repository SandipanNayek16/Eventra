import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir, writeFile } from 'node:fs/promises';

const origin = process.env.AUDIT_ORIGIN ?? 'https://eventra-event-techfest-2027.vercel.app';
const browser = await chromium.launch({ headless: true });
const results = [];
try {
  for (const device of [
    { name: 'desktop', viewport: { width: 1440, height: 900 } },
    { name: 'mobile-reduced', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', isMobile: true, hasTouch: true },
  ]) {
    const { name, ...options } = device;
    const context = await browser.newContext(options);
    const page = await context.newPage();
    await page.addInitScript(() => {
      window.auditMetrics = { cls: 0, lcp: null, longTasks: 0 };
      for (const type of ['layout-shift', 'largest-contentful-paint', 'longtask']) {
        if (!PerformanceObserver.supportedEntryTypes.includes(type)) continue;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (type === 'layout-shift' && !entry.hadRecentInput) window.auditMetrics.cls += entry.value;
            if (type === 'largest-contentful-paint') window.auditMetrics.lcp = entry.startTime;
            if (type === 'longtask') window.auditMetrics.longTasks++;
          }
        }).observe({ type, buffered: true });
      }
    });
    for (const route of ['/', '/login', '/signup']) {
      const response = await page.goto(origin + route, { waitUntil: 'load', timeout: 60000 });
      await page.waitForTimeout(2000);
      const metrics = await page.evaluate(() => ({ ...window.auditMetrics,
        hero: document.documentElement.dataset.eventraHeroSceneState ?? null,
        jsBytes: performance.getEntriesByType('resource').filter(r => r.name.includes('.js')).reduce((n, r) => n + r.transferSize, 0),
        title: document.title,
      }));
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      const violations = axe.violations.map(v => ({ id: v.id, impact: v.impact, targets: v.nodes.map(n => ({ target: n.target, details: n.failureSummary })) }));
      await page.keyboard.press('Tab');
      const focus = await page.evaluate(() => ({ tag: document.activeElement?.tagName, visible: document.activeElement?.matches(':focus-visible') }));
      results.push({ device: name, route, status: response?.status(), ...metrics, focus, violations });
    }
    await context.close();
  }
} finally {
  await browser.close();
}
await mkdir('outputs', { recursive: true });
await writeFile(process.env.AUDIT_OUTPUT ?? 'outputs/public-audit.json', JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));

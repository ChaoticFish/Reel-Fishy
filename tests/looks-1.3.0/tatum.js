const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 900, height: 1100 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://127.0.0.1:8790/atum.html?theme=dark');
  await p.waitForFunction(() => window.__actions && window.__actions['insert-reelfishy']);
  await p.evaluate(() => window.__actions['insert-reelfishy'](window.__editor)); await p.waitForTimeout(400);
  await p.locator('dialog.rfp').screenshot({ path: 'shots/d1.png' });
  await p.check('#rfp-pl-on'); await p.click('dialog.rfp summary:has-text("Look")'); await p.waitForTimeout(300);
  await p.selectOption('#rfp-look', 'appropriate-chaos'); await p.waitForTimeout(200);
  await p.locator('summary:has-text("Look")').scrollIntoViewIfNeeded();
  await p.locator('dialog.rfp').screenshot({ path: 'shots/d2.png' });
  // contrast of key text against dialog bg
  const r = await p.evaluate(() => {
    const L = c => { const m = c.match(/[\d.]+/g).map(Number); const f = v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; return .2126 * f(m[0]) + .7152 * f(m[1]) + .0722 * f(m[2]); };
    const cr = (a, b) => { const x = L(a), y = L(b); return ((Math.max(x, y) + .05) / (Math.min(x, y) + .05)).toFixed(2); };
    const bg = getComputedStyle(document.querySelector('dialog.rfp')).backgroundColor;
    const out = { bg };
    for (const [n, sel] of [['label', '.rfp-field>label'], ['hint', '.rfp-hint'], ['summary', '.rfp-sec>summary'], ['playlist', '.rfp-pl-on'], ['reset', '.rfp-reset']]) {
      const e = document.querySelector('dialog.rfp ' + sel); const c = getComputedStyle(e).color; out[n] = c + ' ' + cr(c, bg);
    }
    out.secBg = getComputedStyle(document.querySelector('.rfp-sec')).backgroundColor;
    return out;
  });
  console.log(JSON.stringify(r, null, 1), errs);
  await b.close();
})();

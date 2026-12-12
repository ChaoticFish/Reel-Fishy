const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1200, height: 900 } });
  await p.goto('http://127.0.0.1:8790/ac2.html'); await p.waitForTimeout(800);
  const widths = []; for (let w = 380; w <= 760; w += 10) widths.push(w);
  await p.evaluate(widths => { document.body.innerHTML = ''; for (const w of widths) for (const look of ['clean-chaos', 'appropriate-chaos']) { const e = document.createElement('reel-fishy'); e.setAttribute('look', look); e.setAttribute('src', 'kitty.mp4'); e.setAttribute('captions', 'cap.vtt'); e.setAttribute('transcript', 'cap.vtt'); e.dataset.w = w; e.style.cssText = `display:block;width:${w}px`; document.body.append(e); } }, widths);
  await p.waitForFunction(() => [...document.querySelectorAll('reel-fishy')].every(e => e.video && e.video.readyState >= 1), null, { timeout: 30000 }); await p.waitForTimeout(800);
  const r = await p.evaluate(() => [...document.querySelectorAll('reel-fishy')].map(e => [e.dataset.w, e.getAttribute('look'), e.shadowRoot.querySelector('.row').getBoundingClientRect().height]));
  const by = {}; r.forEach(([w, l, h]) => { by[w] = by[w] || {}; by[w][l] = h; });
  const bad = Object.entries(by).filter(([w, v]) => v['appropriate-chaos'] > v['clean-chaos']).map(([w]) => w);
  console.log('widths where Appropriate Chaos wraps but Clean Chaos does not:', bad.length ? bad.join(', ') : 'none');
  console.log('Clean wraps at:', Object.entries(by).filter(([w, v]) => v['clean-chaos'] > 40).map(([w]) => w).join(',') || 'never');
  await b.close();
})();

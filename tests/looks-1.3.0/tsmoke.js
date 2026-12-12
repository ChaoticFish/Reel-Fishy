const { chromium } = require('playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  for (const look of ['clean-chaos', 'appropriate-chaos']) {
    const ctx = await b.newContext({ viewport: { width: 1100, height: 800 }, acceptDownloads: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(`http://127.0.0.1:8790/look.html?js=rf130&hp=1&look=${look}`);
    await p.waitForFunction(() => { const e = document.getElementById('A'); return e && e.shadowRoot && e.video.readyState >= 1 && e.shadowRoot.querySelectorAll('.cue').length > 2; });
    const S = s => `document.getElementById('A').shadowRoot.querySelector('${s}')`;
    const box = await p.evaluate(() => { const r = document.getElementById('A').shadowRoot.querySelector('.stage').getBoundingClientRect(); return { x: r.x + r.width * .3, y: r.y + r.height * .3 }; });
    await p.mouse.move(box.x, box.y); await p.waitForTimeout(1500);
    ok(await p.evaluate(() => { const h = document.getElementById('A').shadowRoot.querySelector('.hpv'); return !!h && h.classList.contains('on'); }), `${look}: hover preview`);
    await p.mouse.move(2, 2);
    await p.evaluate(() => document.getElementById('A').shadowRoot.querySelector('.big').click()); await p.waitForTimeout(1500);
    ok(await p.evaluate(() => !document.getElementById('A').video.paused && document.getElementById('A').video.currentTime > .3), `${look}: plays`);
    await p.evaluate(() => document.getElementById('A').shadowRoot.querySelector('.rf').focus());
    await p.keyboard.press('.'); await p.waitForTimeout(250); const f1 = await p.evaluate(() => document.getElementById('A').video.currentTime);
    await p.keyboard.press('.'); await p.waitForTimeout(250); const f2 = await p.evaluate(() => document.getElementById('A').video.currentTime);
    ok(f2 - f1 > .01 && f2 - f1 < .07, `${look}: frame step ${(f2 - f1).toFixed(3)}s`);
    await p.evaluate(() => document.getElementById('A').shadowRoot.querySelector('.b-share').click());
    const [dl] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => [...document.getElementById('A').shadowRoot.querySelectorAll('.sh-frame .sbtn')].find(x => x.textContent === 'Save frame').click())]);
    ok(/\.png$/.test(dl.suggestedFilename()), `${look}: save frame ${dl.suggestedFilename()}`);
    await p.evaluate(() => document.getElementById('A').shadowRoot.querySelector('.b-share').click());
    await p.evaluate(() => { const cues = document.getElementById('A').shadowRoot.querySelectorAll('.cue'); cues[3].click(); }); await p.waitForTimeout(400);
    ok(await p.evaluate(() => Math.abs(document.getElementById('A').video.currentTime - 14) < 1.5), `${look}: transcript line jumps`);
    await p.evaluate(() => new Promise(r => { const e = document.getElementById('A'); e.video.currentTime = e.video.duration - .3; e.play(); setTimeout(r, 2200); }));
    const btns = await p.evaluate(() => [...document.getElementById('A').shadowRoot.querySelectorAll('.ec-btns a')].map(a => [a.getAttribute('href'), a.getAttribute('target')]));
    ok(btns.some(x => x[0] === 'mailto:hi@example.com' && x[1] === null), `${look}: end screen mailto opens in place`);
    ok(errs.length === 0, `${look}: no page errors ` + errs.join(' | '));
    await ctx.close();
  }
  await b.close(); process.exit(fails ? 1 : 0);
})();

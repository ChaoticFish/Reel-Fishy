const { chromium } = require('playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const run = async (qs, act) => {
    await p.goto('http://127.0.0.1:8790/popup.html?' + qs);
    await p.waitForFunction(() => window.__actions && window.__actions['insert-reelfishy']);
    await p.evaluate(() => window.__actions['insert-reelfishy'](window.__editor)); await p.waitForTimeout(200);
    const st = await p.evaluate(() => { const s = document.querySelector('#rfp-look'); return { value: s.value, options: [...s.options].map(o => o.value + '=' + o.textContent) }; });
    if (act) await act();
    await p.evaluate(() => [...document.querySelectorAll('dialog.rfp button')].find(x => /Insert video|Update tag/.test(x.textContent)).click());
    return { ...st, out: await p.evaluate(() => window.__editor.out) };
  };
  const tag = l => encodeURIComponent(`{reelfishy src="images/videos/clip.mp4" label="Clip"${l ? ` look="${l}"` : ''}}`);
  let r = await run('sel=' + tag(''));
  ok(r.options.join(',') === 'clean-chaos=Clean Chaos,appropriate-chaos=Appropriate Chaos', 'Look field lists ' + r.options.join(', '));
  ok(r.value === 'clean-chaos' && !/look=/.test(r.out), 'a tag with no look opens as Clean Chaos and stays without look');
  for (const old of ['chaotic', 'chaos', 'Chaotic', 'nonsense']) {
    r = await run('sel=' + tag(old));
    ok(r.value === 'clean-chaos' && !/look=/.test(r.out), `look="${old}" opens as Clean Chaos; Update tag writes ${r.out.match(/look="[^"]*"/) || 'no look (the site default)'}`);
  }
  r = await run('sel=' + tag('appropriate-chaos'));
  ok(r.value === 'appropriate-chaos' && /look="appropriate-chaos"/.test(r.out), 'look="appropriate-chaos" round-trips');
  r = await run('sel=' + tag(''), async () => { await p.click('dialog.rfp summary:has-text("Look")'); await p.selectOption('#rfp-look', 'appropriate-chaos'); });
  ok(/look="appropriate-chaos"/.test(r.out), 'picking Appropriate Chaos writes look="appropriate-chaos"');
  r = await run('site=appropriate-chaos&sel=' + tag('chaos'));
  ok(r.value === 'clean-chaos' && /look="clean-chaos"/.test(r.out), 'site default Appropriate Chaos + tag look="chaos": shows Clean Chaos and writes look="clean-chaos" so the video keeps its look');
  r = await run('site=appropriate-chaos&sel=' + tag(''));
  ok(r.value === 'appropriate-chaos' && !/look=/.test(r.out), 'site default Appropriate Chaos: a tag without look keeps following the site');
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close(); process.exit(fails ? 1 : 0);
})();

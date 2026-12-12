const { chromium } = require('playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  const open = async (ctx, theme, pre) => {
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.errs = errs;
    await p.goto(`http://127.0.0.1:8790/atum.html?theme=${theme}`);
    if (pre) await p.evaluate(pre);
    await p.waitForFunction(() => window.__actions && window.__actions['insert-reelfishy']);
    await p.evaluate(() => window.__actions['insert-reelfishy'](window.__editor)); await p.waitForTimeout(300);
    return p;
  };
  // 1. copy works
  let ctx = await b.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
  let p = await open(ctx, 'dark');
  const copyBtn = p.locator('.rfp-tagbar button');
  ok(await copyBtn.isDisabled(), 'Copy is disabled with no video yet');
  await p.fill('#rfp-src', 'images/videos/clip.mp4'); await p.waitForTimeout(100);
  ok(!(await copyBtn.isDisabled()), 'Copy turns on once there is a video');
  await copyBtn.click(); await p.waitForTimeout(150);
  const clip = await p.evaluate(() => navigator.clipboard.readText());
  ok(clip === '{reelfishy src="images/videos/clip.mp4"}', 'clipboard holds the tag: ' + clip);
  ok((await copyBtn.textContent()) === 'Copied' && (await p.textContent('.rfp-tagbox [aria-live]:not(pre)')) === 'Copied', 'button and live region say Copied');
  await p.waitForTimeout(1900);
  ok((await copyBtn.textContent()) === 'Copy', 'label goes back to Copy after ~1.8s');
  await p.screenshot({ path: 'shots/copy-dark.png' });
  // playlist: off until an item is added
  await p.fill('#rfp-src', ''); await p.check('#rfp-pl-on'); await p.waitForTimeout(100);
  ok(await copyBtn.isDisabled(), 'playlist with no items and no video: Copy disabled');
  ok(p.errs.length === 0, 'no page errors ' + p.errs.join('|'));
  await ctx.close();
  // 2. clipboard refused
  ctx = await b.newContext();
  p = await open(ctx, 'light', () => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('no')) } }); });
  await p.fill('#rfp-src', 'images/videos/clip.mp4'); await p.click('.rfp-tagbar button'); await p.waitForTimeout(150);
  const st = await p.evaluate(() => ({ err: !document.querySelector('.rfp-err:last-of-type').hidden && [...document.querySelectorAll('.rfp-err')].filter(e => !e.hidden).map(e => e.textContent), sel: String(getSelection()) }));
  ok(st.err && st.err.includes("Couldn't copy. Select the tag and copy it by hand.") && st.sel === '{reelfishy src="images/videos/clip.mp4"}', 'refused clipboard: tag selected and the hand-copy line shows');
  await ctx.close();
  // 3. editor refuses the insert
  ctx = await b.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
  p = await open(ctx, 'light', () => { window.__msgs = []; Joomla.renderMessages = m => window.__msgs.push(m); window.__editor.replaceSelection = () => { throw new Error('nope'); }; });
  await p.fill('#rfp-src', 'images/videos/clip.mp4');
  await p.click('dialog.rfp .btn-primary'); await p.waitForTimeout(200);
  const r = await p.evaluate(async () => ({ open: document.querySelector('dialog.rfp').open, msgs: window.__msgs, clip: await navigator.clipboard.readText() }));
  ok(r.open && r.clip === '{reelfishy src="images/videos/clip.mp4"}' && /copied/.test(JSON.stringify(r.msgs)), 'editor refuses: popup stays open, tag copied, warning shown');
  await ctx.close(); await b.close(); process.exit(fails ? 1 : 0);
})();

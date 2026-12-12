const { chromium } = require('playwright');
const fs = require('fs');
const OUT = '/home/claude/work/shots/'; fs.mkdirSync(OUT, { recursive: true });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const B = 'http://127.0.0.1:8790/look.html';
const lum = h => { const c = h.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
async function ready(p) {
  await p.waitForFunction(() => { const e = document.getElementById('A'); return e && e.shadowRoot && e.shadowRoot.querySelectorAll('.cue').length > 2 && e.video.readyState >= 1; });
  await p.waitForTimeout(500);
}
async function states(p, name) {
  const el = await p.$('#A'); const shots = [];
  // freeze the two things that change between page loads: how much video has buffered, and the page address in the link box
  await p.evaluate(() => { const S = document.getElementById('A').shadowRoot; const st = document.createElement('style'); st.textContent = '.buf{visibility:hidden}.sh-url{color:transparent}video{visibility:hidden}'; S.append(st); });
  await el.screenshot({ path: OUT + name + '-rest.png' }); shots.push('rest');
  await p.evaluate(() => document.getElementById('A').shadowRoot.querySelector('.b-share').click()); await p.waitForTimeout(250);
  await el.screenshot({ path: OUT + name + '-share.png' }); shots.push('share');
  await p.evaluate(() => document.getElementById('A').shadowRoot.querySelector('.b-share').click());
  await p.evaluate(() => document.getElementById('A')._menu(true)); await p.waitForTimeout(250);
  await el.screenshot({ path: OUT + name + '-speed.png' }); shots.push('speed');
  await p.evaluate(() => document.getElementById('A')._menu(false));
  await p.evaluate(() => document.getElementById('A')._endCard(true)); await p.waitForTimeout(800);
  await el.screenshot({ path: OUT + name + '-end.png' }); shots.push('end');
  return shots;
}
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1100, height: 760 }, reducedMotion: 'reduce' });
  const errs = [];
  // ---- 1. Clean Chaos: every old, missing or unknown value draws exactly like 1.2.0
  const variants = [['ref', 'js=rf120'], ['ref2', 'js=rf120'], ['none', 'js=rf130'], ['chaos', 'js=rf130&look=chaos'], ['chaotic', 'js=rf130&look=chaotic'], ['Chaotic', 'js=rf130&look=Chaotic'], ['nonsense', 'js=rf130&look=nonsense'], ['clean', 'js=rf130&look=clean-chaos'], ['site-chaotic', 'js=rf130&site=chaotic'], ['site-ac-tag-clean', 'js=rf130&site=appropriate-chaos&look=clean-chaos']];
  for (const [n, qs] of variants) {
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(n + ': ' + e.message));
    await p.goto(B + '?' + qs); await ready(p); await states(p, n); await p.close();
  }
  const { execSync } = require('child_process');
  const noise = execSync(`python3 -I /home/claude/work/imgdiff.py ${OUT} ref ref2 --count`).toString().trim();
  console.log('     noise floor, 1.2.0 against itself: ' + noise);
  for (const [n] of variants.slice(2)) {
    const r = execSync(`python3 -I /home/claude/work/imgdiff.py ${OUT} ref ${n} --count`).toString().trim();
    const worst = Math.max(...(r.match(/max (\d+)/g) || ['max 0']).map(x => +x.slice(4)));
    ok(worst <= 16, `Clean Chaos "${n}" looks the same as 1.2.0 (${r})`);
  }
  // exact check: the computed style of every element inside the player, 1.2.0 against 1.3.0
  const PROPS = ['color', 'background-color', 'background-image', 'border-top', 'border-radius', 'box-shadow', 'font-family', 'font-size', 'font-weight', 'transform', 'outline-color', 'width', 'height', 'display', 'opacity', 'clip-path', 'letter-spacing', 'text-transform'];
  const styleDump = async qs => {
    const p = await ctx.newPage(); await p.goto(B + '?' + qs); await ready(p);
    await p.evaluate(() => document.getElementById('A').shadowRoot.querySelector('.b-share').click()); await p.waitForTimeout(150);
    const d = await p.evaluate(PROPS => { const S = document.getElementById('A').shadowRoot; return [...S.querySelectorAll('*')].filter(n => !/^(style|video|svg|path|circle|canvas)$/i.test(n.tagName) && !n.classList.contains('buf')).map(n => n.tagName + '.' + [...n.classList].join('.') + ' ' + PROPS.map(pr => getComputedStyle(n).getPropertyValue(pr)).join('|')); }, PROPS);
    await p.close(); return d;
  };
  const base = await styleDump('js=rf120');
  for (const [n, qs] of variants.slice(2)) {
    const d = await styleDump(qs);
    const diff = d.map((x, i) => x === base[i] ? null : i).filter(x => x !== null);
    ok(d.length === base.length && diff.length === 0, `Clean Chaos "${n}": all ${d.length} elements have the same computed style as 1.2.0` + (diff.length ? ' — differs: ' + diff.slice(0, 3).map(i => d[i].slice(0, 160) + ' VS ' + base[i].slice(0, 160)).join(' || ') : ''));
  }
  // ---- 2. Appropriate Chaos
  for (const [label, qs, scheme] of [['tag', 'look=appropriate-chaos', 'light'], ['site default', 'site=appropriate-chaos', 'light'], ['dark page + dark mode', 'look=appropriate-chaos&dark=1', 'dark'], ['loose name', 'look=Appropriate%20Chaos', 'light']]) {
    const c2 = await b.newContext({ viewport: { width: 1100, height: 760 }, colorScheme: scheme, reducedMotion: 'no-preference' });
    const p = await c2.newPage(); p.on('pageerror', e => errs.push(label + ': ' + e.message));
    await p.goto(B + '?js=rf130&' + qs); await ready(p);
    const r = await p.evaluate(() => { const S = document.getElementById('A').shadowRoot, cs = s => getComputedStyle(S.querySelector(s)); return { ac: S.querySelector('.rf').classList.contains('ac'), look: S.querySelector('.rf').dataset.look, bar: cs('.bar').backgroundColor, tx: cs('.tx').backgroundColor, ink: cs('.time').color, border: cs('.rf').borderTopColor + ' ' + cs('.rf').borderTopWidth, shadow: cs('.rf').boxShadow }; });
    ok(r.ac && r.look === 'appropriate-chaos', `${label}: Appropriate Chaos is on`);
    ok(r.bar === 'rgb(248, 240, 234)' && r.tx === 'rgb(248, 240, 234)', `${label}: bar and transcript are cream paper (${r.bar})`);
    ok(r.border === 'rgb(31, 31, 28) 3px' && /247, 118, 5/.test(r.shadow) && /5px 6px 0px/.test(r.shadow), `${label}: 3px ink border, hard orange offset shadow`);
    if (label === 'tag') await (await p.$('#A')).screenshot({ path: OUT + 'ac-rest.png' });
    if (label === 'dark page + dark mode') await (await p.$('#A')).screenshot({ path: OUT + 'ac-dark.png' });
    await c2.close();
  }
  // ---- 3. contrast of every text and focus pairing in Appropriate Chaos
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push('contrast: ' + e.message));
  await p.goto(B + '?js=rf130&look=appropriate-chaos'); await ready(p);
  await p.evaluate(() => document.getElementById('A').shadowRoot.querySelector('.b-share').click()); await p.waitForTimeout(200);
  const pairs = await p.evaluate(() => {
    const S = document.getElementById('A').shadowRoot;
    const bgOf = n => { while (n) { if (n.nodeType === 1) { const c = getComputedStyle(n).backgroundColor; if (c && c !== 'rgba(0, 0, 0, 0)' && !/rgba\(.*, 0\)$/.test(c)) return c; } n = n.parentNode && n.parentNode.host ? null : n.parentNode; } return 'rgb(248, 240, 234)'; };
    const sels = ['.time', '.rate', '.sh-h', '.sbtn', '.sbtn.primary', '.sh-msg', '.sh-row>label', '.cue .txt', '.cue time', '.sbar', '.hot', '.ec-msg', '.ec-btn', '.ec-btn.primary', '.pl-head', '.c-txt', '.tip'];
    return sels.map(s => { const n = S.querySelector(s); if (!n) return [s, null]; return [s, getComputedStyle(n).color, bgOf(n)]; });
  });
  for (const [s, fg, bg] of pairs) {
    if (!fg) continue;
    const rt = ratio(fg, bg);
    ok(rt >= 4.5, `contrast ${s}: ${rt.toFixed(1)}:1 (${fg} on ${bg})`);
  }
  // the end screen and its buttons (shown on demand)
  await p.evaluate(() => document.getElementById('A')._endCard(true)); await p.waitForTimeout(300);
  const ec = await p.evaluate(() => { const S = document.getElementById('A').shadowRoot; return [...S.querySelectorAll('.ec-btn')].map(n => [n.textContent.trim(), getComputedStyle(n).color, getComputedStyle(n).backgroundColor]); });
  for (const [t, fg, bg] of ec) ok(ratio(fg, bg) >= 4.5, `contrast end button "${t}": ${ratio(fg, bg).toFixed(1)}:1`);
  await (await p.$('#A')).screenshot({ path: OUT + 'ac-end.png' });
  await p.evaluate(() => document.getElementById('A')._endCard(false));
  // focus ring visible on paper (3:1 for non-text)
  await p.evaluate(() => document.getElementById('A').shadowRoot.querySelector('.b-play').focus({ focusVisible: true }));
  await p.keyboard.press('Tab'); await p.keyboard.press('Shift+Tab');
  const fr = await p.evaluate(() => { const S = document.getElementById('A').shadowRoot, n = S.activeElement, cs = getComputedStyle(n); return [n.className, cs.outlineColor, cs.outlineStyle, cs.outlineWidth]; });
  ok(fr[2] === 'solid' && ratio(fr[1], 'rgb(248, 240, 234)') >= 3, `focus ring on ${fr[0]}: ${fr[1]} ${fr[3]}, ${ratio(fr[1], 'rgb(248, 240, 234)').toFixed(1)}:1 against paper`);
  // ---- 4. progress bar: striped fill follows playback through --rf-p
  await p.evaluate(() => new Promise(r => { const e = document.getElementById('A'); e.video.currentTime = 19; e.video.addEventListener('seeked', () => setTimeout(r, 300), { once: true }); }));
  const pr = await p.evaluate(() => { const n = document.getElementById('A').shadowRoot.querySelector('.played'), cs = getComputedStyle(n); return [n.style.getPropertyValue('--rf-p'), cs.clipPath, cs.transform, cs.backgroundImage.slice(0, 40)]; });
  ok(+pr[0] > .4 && +pr[0] < .6 && /inset/.test(pr[1]) && pr[2] === 'none' && /repeating-linear-gradient/.test(pr[3]), `striped progress at 0:19: --rf-p=${(+pr[0]).toFixed(2)}, ${pr[1]}`);
  await (await p.$('#A')).screenshot({ path: OUT + 'ac-progress.png' });
  // ---- 5. glow is off; confetti colours are the brand colours
  const gl = await p.evaluate(() => { const e = document.getElementById('A'); const cs = getComputedStyle(e.shadowRoot.querySelector('.rf')); return [e.o.glow, ['--rf-accent', '--rf-accent-2', '--rf-accent-3', '--rf-accent-4'].map(v => cs.getPropertyValue(v).trim()).join(' ')]; });
  ok(gl[0] === false, 'ambient glow is off in Appropriate Chaos');
  ok(gl[1] === '#f77605 #721a82 #05b5c3 #fcd602', 'confetti and sparkles read the brand colours: ' + gl[1]);
  // ---- 6. reduced motion: tilts stay still, no transitions
  const c3 = await b.newContext({ viewport: { width: 1100, height: 760 }, reducedMotion: 'reduce' });
  const p3 = await c3.newPage(); await p3.goto(B + '?js=rf130&look=appropriate-chaos'); await ready(p3);
  await p3.evaluate(() => document.getElementById('A').shadowRoot.querySelector('.b-share').click());
  const rm = await p3.evaluate(() => { const S = document.getElementById('A').shadowRoot; return ['.share', '.hot', '.rmenu'].map(s => [s, getComputedStyle(S.querySelector(s)).transitionDuration, getComputedStyle(S.querySelector(s)).transitionProperty]); });
  for (const [s, d, prop] of rm) ok(d === '0s' || prop === 'none', `reduced motion: ${s} has no transition (${prop} ${d})`);
  const rm2 = await p3.evaluate(() => getComputedStyle(document.getElementById('A').shadowRoot.querySelector('.played')).animationName);
  ok(rm2 === 'none', 'reduced motion: progress bar shimmer off');
  await c3.close();
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close();
  process.exit(fails ? 1 : 0);
})();

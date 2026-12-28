const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, q = new URLSearchParams(location.search);
let calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
try { const s = localStorage.getItem('still'); if (s) calm = s === '1'; } catch {}

// ---------- the name is a wave: each letter's width axis rides the swell ----------
const lines = $$('#name > span').map(l => { const t = l.textContent; l.textContent = ''; return [...t].map(c => { const i = document.createElement('i'); i.textContent = c; l.append(i); return i; }); });
let px = -1, py = -1;
addEventListener('pointermove', e => { px = e.clientX / innerWidth; py = e.clientY / innerHeight; }, { passive: true });
function letters(t) {
  lines.forEach((l, k) => l.forEach((el, i) => {
    const u = (i + .5) / l.length, swell = Math.sin(u * 6.4 - t * .9 + k * 1.7), nearY = Math.max(0, 1 - Math.abs(py - (k ? .6 : .32)) * 3), d = Math.max(0, 1 - Math.abs(px - u) * 4.5) * nearY;
    el.style.fontStretch = (96 + swell * 13 + d * 22).toFixed(1) + '%';
    el.style.transform = `translateY(${(Math.sin(u * 5 - t * 1.1 + k) * .018 - d * .025).toFixed(4)}em)`;
  }));
}

// ---------- scroll state ----------
const gauge = $('.gauge'), stillB = $('#still'), depth = $('#depth'), links = $$('.gauge ol a'), secs = links.map(a => $(a.hash)), marks = links.map(a => +a.dataset.m);
const stations = $$('[data-form]'), covers = $$('.sheet, .lib'), sheets = $$('.sheet');
const acts = $$('.act'), pins = acts.map(a => a.firstElementChild), heads = acts.map(a => $('h3', a));
// a phone, upright or on its side: same page, its own layout (see the end of site.css)
const phone = matchMedia('(max-width:700px), (max-height:500px) and (pointer:coarse)');
// before/after figures run from the old value to the new one as you scroll past
const counters = $$('.scale li').map(li => { const n = $('[data-from]', li), d = n?.dataset || {}; if (n) { const w = document.createElement('span'); w.className = 'vh'; w.textContent = n.textContent; n.before(w); n.setAttribute('aria-hidden', 'true'); } return { li, n, from: +d.from, to: +d.to, dp: +d.dp, pre: d.pre || '', v: -1 }; });
const HUES = [[0, 15, 118, 128], [200, 9, 88, 100], [1000, 6, 60, 76], [2200, 4, 40, 54], [4000, 3, 24, 34], [6000, 3, 18, 27]];
const hello = $$('.hail, .dive');
let sea = null, dive = 0, metres = 0, needs = true;
function read() {
  const ph = phone.matches, vh = ph ? root.clientHeight : innerHeight, y = scrollY; // clientHeight ignores the sliding address bar
  dive = Math.min(1, y / (vh * (ph ? .95 : 1.42))); root.style.setProperty('--dive', dive.toFixed(4)); hello.forEach(e => { e.style.opacity = Math.max(0, 1 - dive * 5); e.inert = dive > .2; });
  const at = secs.map(s => s.getBoundingClientRect().top); let i = 0; at.forEach((v, k) => { if (v < vh * .5) i = k; });
  const a = at[i], b = i + 1 < at.length ? at[i + 1] : a + secs[i].offsetHeight, f = Math.min(1, Math.max(0, (vh * .5 - a) / (b - a)));
  metres = y < 4 ? 0 : i + 1 < marks.length ? marks[i] + (marks[i + 1] - marks[i]) * f : marks[i];
  depth.textContent = Math.round(metres).toLocaleString('en');
  links.forEach((l, k) => k === i ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current'));
  let k = 0; while (k < HUES.length - 2 && metres > HUES[k + 1][0]) k++;
  const [m0, ...c0] = HUES[k], [m1, ...c1] = HUES[k + 1], g = Math.min(1, Math.max(0, (metres - m0) / (m1 - m0)));
  const water = c0.map((c, j) => Math.round(c + (c1[j] - c) * g)); root.style.setProperty('--water', `rgb(${water.join(' ')})`);
  const play = ph ? acts.map((a, i) => { const r = a.getBoundingClientRect(), d = pins[i].getBoundingClientRect(), run = r.height - d.height, off = r.top > 0 ? r.top / vh : r.bottom < d.height ? (r.bottom - d.height) / vh : 0; if (Math.abs(off) > 1.3) return [0, off, { x0: 0, x1: 1, y0: -999, y1: -998 }]; const side = innerWidth > d.height * 1.2, t = $('.box', a).getBoundingClientRect(); return [-r.top / run, off, side ? { x0: t.right + 16, x1: innerWidth - 12, y0: d.top + 8, y1: d.top + d.height - 8 } : { x0: 6, x1: innerWidth - 6, y0: d.top + 12, y1: heads[i].getBoundingClientRect().top - 14 }]; }) : acts.map(a => { const r = a.getBoundingClientRect(), run = r.height - vh; return [-r.top / run, r.top > 0 ? r.top / vh : r.bottom < vh ? (r.bottom - vh) / vh : 0]; });
  counters.forEach(c => { const v = calm ? 1 : Math.min(1, Math.max(0, (vh * .92 - c.li.getBoundingClientRect().top) / (vh * .42))); if (v === c.v) return; c.v = v; const k = v * v * (3 - 2 * v); const x = c.from * (c.to / c.from) ** k; c.li.style.setProperty('--k', ((x - c.from) / (c.to - c.from)).toFixed(4)); if (c.n) c.n.textContent = c.pre + x.toLocaleString('en', { minimumFractionDigits: c.dp, maximumFractionDigits: c.dp }); });
  const m = $('#motto'), mr = m.getBoundingClientRect(); m.style.setProperty('--say', Math.min(1, Math.max(0, (vh * .85 - mr.top) / (mr.height - vh * .35))).toFixed(3));
  const over = (el, p) => { const r = el.getBoundingClientRect(); return r.top <= p && r.bottom >= p; };
  gauge.classList.toggle('on-sheet', sheets.some(s => over(s, vh / 2))); stillB.classList.toggle('on-sheet', sheets.some(s => over(s, 24)));
  const st = stations.find(s => over(s, vh * .55));
  const covered = covers.some(s => { const r = s.getBoundingClientRect(); return r.top <= 0 && r.bottom >= vh; });
  root.classList.toggle('covered', covered);
  if (!sea) root.classList.toggle('under', dive > .72);
  sea?.set({ dive, water, acts: play, form: st ? +st.dataset.form : -1, side: st ? +(st.dataset.side || 0) : 0, covered });
}
let lastY = scrollY; addEventListener('scroll', () => { needs = true; const y = scrollY; if (Math.abs(y - lastY) > 6) { gauge.classList.toggle('away', y > lastY && y > 300); lastY = y; } }, { passive: true }); addEventListener('resize', () => { needs = true; });
function tick(now) { if (needs) { needs = false; read(); } if (!calm && dive < .75) letters(now / 1000); requestAnimationFrame(tick); }
function fit() { // size each line so its average width fills the measure
  const box = $('#name'), W = box.clientWidth; root.style.setProperty('--n1', '100px'); root.style.setProperty('--n2', '100px');
  const wide = lines.map(l => { l.forEach(e => e.style.fontStretch = '100%'); return l.reduce((s, e) => s + e.getBoundingClientRect().width, 0); });
  const cap = innerHeight * (innerWidth < 701 ? .3 : phone.matches ? .3 : .36);
  root.style.setProperty('--n1', Math.min(cap, W * 96.5 / wide[0]) + 'px'); root.style.setProperty('--n2', Math.min(cap, W * 96.5 / wide[1]) + 'px'); letters(1.2);
}
fit(); document.fonts?.ready.then(fit); { let w = innerWidth; addEventListener('resize', () => { if (w !== innerWidth || innerWidth > 700) { w = innerWidth; fit(); } }); }
read(); requestAnimationFrame(tick);

// ---------- controls ----------
const listeners = new Set();
export const motion = { get calm() { return calm; }, on(f) { listeners.add(f); f(calm); } };
function setStill(v, save) { calm = v; stillB.setAttribute('aria-pressed', v); stillB.textContent = v ? 'Stir the water' : 'Still the water'; sea?.still(v); listeners.forEach(f => f(v)); if (save) try { localStorage.setItem('still', v ? '1' : '0'); } catch {} needs = true; }
setStill(calm); stillB.onclick = () => setStill(!calm, true);
const gt = $('.gauge-toggle'), menu = v => { gauge.classList.toggle('open', v); gt.setAttribute('aria-expanded', v); };
const mob = phone, tab = () => { gt.tabIndex = mob.matches ? 0 : -1; }; tab(); mob.onchange = tab;
gt.onclick = () => menu(!gauge.classList.contains('open')); links.forEach(l => l.addEventListener('click', () => menu(false)));
addEventListener('keydown', e => { if (e.key === 'Escape') menu(false); });

// ---------- phones: say the short version first, the rest is one tap away ----------
function fold() {
  if (!phone.matches || root.classList.contains('folds')) return; root.classList.add('folds'); let id = 0;
  const flip = (b, box) => { b.setAttribute('aria-expanded', 'false'); b.onclick = () => { const v = !box.classList.contains('open'); box.classList.toggle('open', v); b.setAttribute('aria-expanded', v); if (b.className === 'more') b.textContent = v ? 'Less' : 'More'; needs = true; }; };
  $$('.has-more').forEach(box => { const b = document.createElement('button'); b.className = 'more'; b.textContent = 'More'; const h = $('h3', box); h.id ||= 'h-more-' + ++id; b.setAttribute('aria-describedby', h.id); box.append(b); flip(b, box.closest('.act') || box); });
  $$('.rule, .method dl > div, .also dl > div').forEach(box => { const h = box.firstElementChild, b = document.createElement('button'); b.className = 'row'; b.append(...h.childNodes); h.append(b); flip(b, box); }); $('.rule .row')?.click();
}
fold(); phone.addEventListener('change', fold);

// ---------- the sea ----------
async function openSea() {
  try {
    if (q.get('gl') === 'none') throw new Error('disabled by query');
    const { startSea } = await import('./sea.js');
    sea = await startSea($('#sea'), { reduced: calm, forceWebGL: q.get('gl') === 'webgl' || !navigator.gpu, onDepth: u => root.classList.toggle('under', u) });
    root.classList.add('has-sea');
    $('#engine').textContent = `Your sea is running on ${sea.gpu ? 'WebGPU' : 'WebGL'} with ${sea.count.toLocaleString('en')} particles.`;
    window.__sea = sea; needs = true;
  } catch (e) { root.classList.add('no-sea'); console.info('Static sea:', e.message); }
}
(document.fonts?.ready ?? Promise.resolve()).then(openSea);

// ---------- everything drawn with D3 waits until it is close ----------
const near = (el, f, m = '900px') => { if (!el) return; const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { o.disconnect(); f(el); } }, { rootMargin: m }); o.observe(el); };
near($('#lakehouse'), async () => (await import('./figures.js')).lakehouse(motion));
near($('#opensource'), async () => (await import('./figures.js')).openSource(motion));
near($('#harness'), async () => (await import('./figures.js')).harness(motion));
addEventListener('ref', e => { window.__ref = e.detail; });
near($('#library'), async () => (await import('./library.js')).library(motion));
near($('#games'), async () => (await import('./games.js')).games(motion));
sheets.forEach(s => near($('.isobaths', s), async c => (await import('./figures.js')).isobaths(c)));

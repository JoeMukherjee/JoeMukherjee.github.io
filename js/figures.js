// Every figure outside the library: D3 for geometry, scales and transitions.
const d3 = window.d3, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const INK = '#0b2226', MAG = '#d6177f', TEAL = '#0f7f88', BUOY = '#ffcf4a', CORAL = '#f0442f', FOAM = '#eefaf0';
const phone = matchMedia('(max-width:700px), (max-height:500px) and (pointer:coarse)').matches; // small figures are laid out again, so their text stays readable
const svg = (el, w, h, label) => { const s = d3.select(el).append('svg').attr('viewBox', `0 0 ${w} ${h}`); label ? s.attr('role', 'img').attr('aria-label', label) : s.attr('role', 'presentation'); return s; };
const seen = (el, on, off) => new IntersectionObserver(e => e.forEach(x => x.isIntersecting ? on() : off?.()), { threshold: .05 }).observe(el);
const key = f => e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f(e); } };
function wrap(sel, text, x, y, width, lh, max = 6) { const words = text.split(' '), t = sel.append('text').attr('x', x).attr('y', y); let line = [], n = 0, s = t.append('tspan').attr('x', x); for (const w of words) { line.push(w); s.text(line.join(' ')); if (line.join(' ').length > width && line.length > 1 && n < max) { line.pop(); s.text(line.join(' ')); line = [w]; n++; s = t.append('tspan').attr('x', x).attr('dy', lh).text(w); } } return t; }

// ---------- chart paper: contours of a noise field, with soundings ----------
export function isobaths(c) {
  const W = c.parentElement.clientWidth, H = c.parentElement.clientHeight, buff = c.dataset.tone === 'buff', q = Math.min(1, Math.sqrt(6e6 / (W * H))); c.width = W * q; c.height = H * q;
  const g = c.getContext('2d'), n = W < 701 ? 60 : 120, m = Math.ceil(n * H / W), rnd = d3.randomLcg(+c.dataset.seed / 100), U = d3.randomUniform.source(rnd);
  g.scale(q, q); const hills = d3.range(26 * Math.max(1, m / 90)).map(() => [U(0, n)(), U(0, m)(), n * U(.055, .2)(), U(-1, 1.05)()]); hills.push([n * .97, Math.min(n * .12, m * .06), n * .15, 1.2]);
  const v = new Float64Array(n * m); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) v[j * n + i] = hills.reduce((s, [x, y, r, a]) => s + a * Math.exp(-((i - x) ** 2 + (j - y) ** 2) / r / r), 0) + .1 * Math.sin(i * .5) * Math.cos(j * .43);
  const path = d3.geoPath(d3.geoTransform({ point(x, y) { this.stream.point(x * W / (n - 1), y * H / (m - 1)); } }), g);
  const cs = d3.contours().size([n, m]).thresholds(d3.range(-1.5, 2.2, .22))(v);
  const fill = buff ? d3.scaleLinear([-1.2, .3, 1.5], ['#f3cf78', '#f7e0a3', '#fbedc8']).clamp(true) : d3.scaleLinear([-1.2, -.1, .75, .95], ['#f8fbf7', '#eaf5f2', '#cfe8ea', '#f7dc93']).clamp(true);
  cs.forEach((k, i) => { g.beginPath(); path(k); g.fillStyle = fill(k.value); g.fill(); g.lineWidth = i % 4 ? .7 : 1.5; g.strokeStyle = buff ? '#b9782a55' : '#3d8f9a5e'; g.stroke(); });
  g.fillStyle = buff ? '#8a5a1c77' : '#1f6a7680'; g.font = 'italic 500 12px Newsreader,serif';
  for (let i = 0; i < W * H / 21000; i++) { const x = rnd() * W, y = rnd() * H, d = v[Math.floor(y / H * (m - 1)) * n + Math.floor(x / W * (n - 1))]; if (d < .7) g.fillText(Math.round(18 - d * 22), x, y); }
  // compass rose in chart magenta
  const R = Math.min(130, W * .13), x = W - R * 1.35, y = R * 1.7; if (W > 900 && !buff) { g.translate(x, y); g.strokeStyle = g.fillStyle = buff ? '#b2106c88' : '#d6177f99'; g.lineWidth = 1; for (const r of [1, .9, .55]) { g.beginPath(); g.arc(0, 0, R * r, 0, 7); g.stroke(); } for (let i = 0; i < 72; i++) { g.save(); g.rotate(i * Math.PI / 36); g.beginPath(); g.moveTo(0, -R * (i % 6 ? .96 : .9)); g.lineTo(0, -R); g.stroke(); g.restore(); } for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * Math.PI / 4); const L = R * (i % 2 ? .52 : .86); g.beginPath(); g.moveTo(0, -L); g.lineTo(R * .085, -R * .1); g.lineTo(0, 0); g.closePath(); g.fill(); g.beginPath(); g.moveTo(0, -L); g.lineTo(-R * .085, -R * .1); g.lineTo(0, 0); g.closePath(); g.stroke(); g.restore(); } }
}

// ---------- lakehouse ----------
export function lakehouse(motion) { voi(motion); pipe(motion); }

function pipe(motion) {
  const el = $('#fig-pipe .plot'), read = $('#fig-pipe .readout'), W = phone ? 350 : 1120, H = phone ? 740 : 430, s = svg(el, W, H).style('min-width', phone ? null : '820px');
  const SPOT = { vol: [44, 84], br: [44, 172], si: [44, 260], go: [262, 236], cnn: [176, 340], ml: [176, 424], reg: [176, 508], job: [44, 560], gem: [176, 622], dec: [44, 696] };
  const N = [['vol', 'Volume', 70, 215, 'Cases land as files: numbers and categories, free text, and images.'], ['br', 'Bronze', 235, 215, 'Auto Loader picks up new files as they arrive and appends them to a raw Delta table.'], ['si', 'Silver', 400, 215, 'Declarative pipeline expectations check the rows. Records that fail don’t reach the models.'], ['go', 'Gold', 565, 80, 'Clean, aggregated tables for reporting.'], ['cnn', 'Image model', 520, 345, 'A convolutional network reads each image, so the picture becomes something a tree model can use.'], ['ml', 'Three models', 690, 345, 'XGBoost, CatBoost and an FT-Transformer train on the same cases. The best one becomes champion.'], ['reg', 'Registry', 850, 345, 'The champion is registered in Unity Catalog, with its runs tracked in MLflow.'], ['job', 'Scoring job', 760, 215, 'A Databricks job loads the champion and scores new silver rows.'], ['gem', 'Gemini Decision 2', 930, 95, 'Only borderline cases come here, with whatever numbers, text and images they have. It can’t decline anyone on its own. In the study, 100 trial calls were too few to show whether it helps.'], ['dec', 'Decisions', 1050, 215, 'Every outcome is written to one Delta table, with what it cost and who decided. Anything doubtful goes to a person.']];
  if (phone) N.forEach(n => { [n[2], n[3]] = SPOT[n[0]]; });
  const at = Object.fromEntries(N.map(n => [n[0], n])), E = [['vol', 'br'], ['br', 'si'], ['si', 'go'], ['si', 'cnn'], ['cnn', 'ml'], ['ml', 'reg'], ['reg', 'job'], ['si', 'job'], ['job', 'dec'], ['job', 'gem'], ['gem', 'dec']];
  const link = phone ? d3.linkVertical() : d3.linkHorizontal(), edges = s.append('g').attr('fill', 'none').attr('stroke', INK).attr('stroke-width', 2).selectAll('path').data(E).join('path').attr('d', ([a, b]) => link({ source: at[a].slice(2, 4), target: at[b].slice(2, 4) }));
  const cargo = s.append('g'), st = s.append('g').selectAll('g').data(N).join('g').attr('class', 'station').attr('transform', d => `translate(${d[2]},${d[3]})`).attr('tabindex', 0).attr('role', 'button').attr('aria-label', d => d[1] + '. ' + d[4]);
  st.append('circle').attr('class', 'st-hit').attr('r', 34).attr('fill', '#f3f8f2').attr('stroke', INK).attr('stroke-width', 2.5);
  const fills = { br: '#b8743a', si: '#9fb4b8', go: '#eab632', gem: MAG, dec: INK, cnn: TEAL, ml: TEAL, reg: TEAL };
  st.append('circle').attr('r', 22).attr('fill', d => fills[d[0]] || CORAL);
  st.append('text').attr('text-anchor', 'middle').attr('paint-order', 'stroke').attr('stroke', '#f3f8f2').attr('stroke-width', 6).attr('stroke-linejoin', 'round').attr('y', 56).attr('font-weight', 750).attr('font-size', 17).text(d => d[1]);
  if (phone) { st.selectAll('circle').attr('r', function () { return this.classList.contains('st-hit') ? 25 : 16; }); st.select('text').attr('text-anchor', 'start').attr('x', 34).attr('y', d => d[0] === 'si' ? 26 : 6).attr('font-size', 16); st.insert('rect', 'circle').attr('x', -26).attr('y', -28).attr('width', 150).attr('height', 56).attr('fill', 'transparent'); }
  const pick = (e, d) => { st.select('.st-hit').attr('stroke', x => x === d ? MAG : INK).attr('stroke-width', x => x === d ? 6 : 2.5); read.innerHTML = ''; read.classList.toggle('on', !!e); const b = document.createElement('b'); b.textContent = d[1] + '. '; read.append(b, d[4]); };
  st.on('click', pick).on('mouseenter', pick).on('keydown', (e, d) => key(() => pick(e, d))(e)); pick(null, N[8]);
  const kinds = [[CORAL, 'numbers', d3.symbolSquare], [TEAL, 'text', d3.symbolTriangle], [MAG, 'image', d3.symbolCircle]];
  const lg = s.append('g').attr('transform', phone ? 'translate(16,18)' : 'translate(36,24)').selectAll('g').data(kinds).join('g').attr('transform', (d, i) => `translate(${i * 105},0)`); lg.append('path').attr('d', d => d3.symbol(d[2], 90)()).attr('fill', d => d[0]); lg.append('text').attr('x', 13).attr('y', 5).attr('font-size', 15).text(d => d[1]);
  const P = {}; edges.each(function (d) { P[d.join()] = [this, this.getTotalLength()]; });
  const routes = [['vol', 'br', 'si', 'job', 'dec'], ['vol', 'br', 'si', 'job', 'gem', 'dec'], ['vol', 'br', 'si', 'go'], ['vol', 'br', 'si', 'cnn', 'ml', 'reg']], items = d3.range(46).map(i => ({ k: kinds[i % 3], r: routes[i % 13 === 0 ? 1 : i % 5 === 0 ? 2 : i % 3 === 2 && i % 2 ? 3 : 0], t: -i * .16, o: (i * 37 % 17) - 8 }));
  const c = cargo.selectAll('path').data(items).join('path').attr('d', d => d3.symbol(d.k[2], 70)()).attr('fill', d => d.k[0]);
  let on = false, last = 0; const draw = dt => c.attr('transform', d => { d.t += dt * .55; const L = d.r.length - 1; if (d.t > L) d.t -= L + 1.4; if (d.t < 0) return 'translate(-99,-99)'; const i = Math.min(L - 1, Math.floor(d.t)), [p, len] = P[d.r[i] + ',' + d.r[i + 1]], q = p.getPointAtLength((d.t - i) * len), tidy = d.t < 1 ? 1 : d.t < 2 ? .5 : .12; return `translate(${q.x},${q.y + d.o * tidy * 2})`; });
  items.forEach(d => { d.t += 5; }); draw(0);
  const tm = d3.timer(e => { if (on && !motion.calm) draw(Math.min(.05, (e - last) / 1000)); last = e; }); seen(el, () => { on = true; }, () => { on = false; });
}

// The worth of one more piece of evidence, by arithmetic: a loan of 1,000 loses 600 if bad, earns 120 if repaid.
function voi(motion) {
  const W = phone ? 350 : 660, H = phone ? 285 : 500, m = { l: phone ? 4 : 14, r: phone ? 4 : 14, t: 40, b: phone ? 84 : 104 }, s = svg($('#fig-voi .plot'), W, H, 'Curve of what one more piece of evidence is worth, against the chance that a loan goes bad. It peaks where approving and declining cost the same.');
  const LOSS = 600, GAIN = 120, best = p => Math.min(LOSS * p, GAIN * (1 - p)), worth = (p, a) => { const hi = a * p + (1 - a) * (1 - p), lo = 1 - hi, ph = a * p / hi, pl = (1 - a) * p / lo; return Math.max(0, best(p) - hi * best(ph) - lo * best(pl)); };
  const P = d3.range(0, .7001, .0025), x = d3.scaleLinear([0, .7], [m.l, W - m.r]), y = d3.scaleLinear([0, 100], [H - m.b, m.t]), area = d3.area().x(d => x(d[0])).y0(y(0)).y1(d => y(d[1])), line = d3.line().x(d => x(d[0])).y(d => y(d[1]));
  const zone = s.append('g'), shade = s.append('path').attr('fill', '#0f7f8826'), buy = s.append('path').attr('fill', MAG), curve = s.append('path').attr('fill', 'none').attr('stroke', INK).attr('stroke-width', 3.5), bar = s.append('g');
  bar.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('stroke', INK).attr('stroke-width', 2).attr('stroke-dasharray', '7 6'); bar.append('text').attr('x', W - m.r).attr('y', -9).attr('text-anchor', 'end').attr('font-weight', 700).attr('font-size', 16);
  s.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', INK).attr('stroke-width', 2);
  s.append('g').selectAll('text').data([0, .2, .4, .6]).join('text').attr('x', d => x(d)).attr('y', H - m.b + (phone ? 45 : 54)).attr('text-anchor', d => d ? 'middle' : 'start').attr('font-size', 15).text(d => d3.format('.0%')(d));
  s.append('text').attr('x', m.l).attr('y', H - m.b + (phone ? 68 : 86)).attr('font-size', 15).text('Chance the loan goes bad');
  s.append('text').attr('x', m.l).attr('y', 20).attr('font-weight', 750).attr('font-size', 17).text('What the evidence is worth');
  const names = zone.selectAll('text').data(['approve', 'buy, then decide', 'decline']).join('text').attr('y', y(0) + 24).attr('text-anchor', 'middle').attr('font-weight', 800).attr('font-size', 17).attr('fill', (d, i) => i === 1 ? MAG : INK).text(d => d).style('fill', (d, i) => i === 1 ? MAG : INK);
  const I = $('#voi-price'), J = $('#voi-acc'), go = () => {
    const c = +I.value, a = +J.value / 100, D = P.map(p => [p, worth(p, a)]), on = D.filter(d => d[1] > c); $('#voi-out').textContent = c; $('#voi-acc-out').textContent = J.value + '%';
    shade.attr('d', area(D)); curve.attr('d', line(D)); buy.attr('d', on.length ? d3.area().x(d => x(d[0])).y0(y(c)).y1(d => y(d[1]))(on) : null); bar.attr('transform', `translate(0,${y(c)})`).select('text').text(`price ${c}`);
    const lo = on.length ? on[0][0] : 1 / 6, hi = on.length ? on[on.length - 1][0] : 1 / 6, mid = [(lo) / 2, (lo + hi) / 2, (hi + .7) / 2]; names.attr('x', (d, i) => Math.max(i ? 0 : m.l + 32, x(mid[i]))).attr('opacity', (d, i) => i === 1 ? +(x(hi) - x(lo) > (phone ? 124 : 135)) : +(i ? 1 : x(lo) > (phone ? 70 : 62)));
    $('#voi-read').textContent = on.length ? `Worth buying when the chance of a bad loan is between ${Math.round(lo * 100)}% and ${Math.round(hi * 100)}%.` : 'Never worth buying at this price.';
  }; I.oninput = J.oninput = go; go();
}

// ---------- open source ----------
export function openSource(motion) {
  { // distinct actions, endpoints reported in the Meta-Evolver README
    const D = [['Retrieval only', 8, 50, 'stuck after step 10'], ['Drop bad memories', 7, 50, 'stuck after step 5'], ['Drop them, then say what’s untried', 30, 32, 'solved at step 32']], W = phone ? 330 : 560, gap = phone ? 124 : 116, s = svg($('#fig-ood .plot'), W, phone ? 366 : 350, 'Retrieval only: 8 distinct actions in 50 steps. Eviction only: 7. Eviction plus fallback: 30, solved in 32 steps.');
    const r = s.selectAll('g').data(D).join('g').attr('transform', (d, i) => `translate(0,${(phone ? 16 : 26) + i * gap})`); r.append('text').attr('font-weight', 750).attr('font-size', phone ? 17 : 19).text(d => d[0]); r.append('text').attr('x', phone ? 0 : W).attr('y', phone ? 21 : 0).attr('text-anchor', phone ? 'start' : 'end').attr('font-size', 15).attr('opacity', .85).text(d => phone ? `${d[1]} different actions, ${d[3]}` : d[3]);
    const dots = r.append('g').attr('transform', phone ? 'translate(6,41)' : 'translate(9,24)').selectAll('circle').data((d, k) => d3.range(d[2]).map(i => ({ i, k, lit: i < d[1] }))).join('circle').attr('cx', d => phone ? d.i % 20 * 16.6 : d.i % 25 * 22.4).attr('cy', d => phone ? Math.floor(d.i / 20) * 17 : Math.floor(d.i / 25) * 24).attr('r', phone ? 6.4 : 8).attr('fill', 'none').attr('stroke', '#ffffff55');
    if (!phone) r.append('text').attr('x', 0).attr('y', 82).attr('font-size', 15).text(d => `${d[1]} different actions in ${d[2]} steps`);
    let done = false; seen($('#fig-ood'), () => { if (done) return; done = true; dots.filter(d => d.lit).transition().delay(d => motion.calm ? 0 : d.i * 55 + d.k * 150).duration(motion.calm ? 0 : 250).attr('fill', d => d.k === 2 ? BUOY : '#ff6fb2').attr('stroke', 'none'); });
  }
  cas(motion); truth();
}
function cas(motion) {
  const W = phone ? 340 : 560, H = 340, P = phone ? [150, 190, 162, 328, 156] : [230, 320, 246, 534, 240], s = svg($('#fig-cas .plot'), W, H, 'Eight writers racing to commit to one file; losers re-read and retry.'), read = $('#cas-read'), col = d3.quantize(d3.interpolateRgbBasis([BUOY, '#ff6fb2', '#4fd8c8']), 8);
  s.append('rect').attr('x', P[0]).attr('y', 14).attr('width', P[1]).attr('height', 312).attr('fill', '#0a2c37'); s.append('text').attr('x', P[2]).attr('y', 42).attr('font-weight', 750).attr('font-size', 17).text('notes.md'); const ver = s.append('text').attr('x', P[3]).attr('y', 42).attr('text-anchor', 'end').attr('font-size', phone ? 15 : 17).text('version 1'), out = s.append('g');
  const w = s.append('g').selectAll('g').data(d3.range(8)).join('g').attr('transform', i => `translate(18,${32 + i * 40})`); w.append('circle').attr('r', 13).attr('fill', i => col[i]); w.append('text').attr('text-anchor', 'middle').attr('y', 5).attr('font-size', phone ? 15 : 14).attr('font-weight', 800).style('fill', INK).text(i => i + 1); const st = w.append('text').attr('x', 24).attr('y', 5).attr('font-size', 15).text('holds v1');
  let busy = false; const wait = ms => new Promise(r => setTimeout(r, motion.calm ? 60 : ms));
  $('#cas-go').onclick = async () => {
    if (busy) return; busy = true; let v = 1, tries = 0, left = d3.shuffle(d3.range(8)); out.selectAll('*').remove(); st.text('holds v1'); ver.text('version 1');
    while (left.length) { const i = left.shift(); tries += left.length + 1; v++;
      const p = s.append('circle').attr('cx', 18).attr('cy', 32 + i * 40).attr('r', 9).attr('fill', col[i]); await p.transition().duration(motion.calm ? 0 : 300).attr('cx', P[4]).attr('cy', 30 + (v - 1) * 33).end().catch(() => {}); p.remove();
      out.append('rect').attr('x', P[2]).attr('y', 26 + (v - 1) * 32).attr('width', 4).attr('height', 20).attr('fill', col[i]); out.append('text').attr('x', P[2] + 14).attr('y', 42 + (v - 1) * 32).attr('font-size', 16).text(`line from writer ${i + 1}`); ver.text('version ' + v);
      st.filter(d => d === i).text('committed v' + v); st.filter(d => left.includes(d)).text(phone ? 'stale, retry' : 'stale, re-reading'); await wait(260); st.filter(d => left.includes(d)).text('holds v' + v); await wait(140); left = d3.shuffle(left); }
    read.textContent = `${tries} attempts, 8 commits, 0 lines lost.`; busy = false; };
}
function truth() {
  const Q = ['Asks for a refund?', 'Mentions legal action?', 'Is it spam or empty?', 'Does the help centre answer it?', 'Did the draft pass every check?'], v = [false, false, false, true, true], el = $('#fig-truth .plot'), box = document.createElement('div'); box.className = 'q'; const out = document.createElement('p'); out.className = 'verdict'; out.setAttribute('aria-live', 'polite'); el.append(box, out);
  const say = () => { const [r, l, sp, a, ok] = v, [h, why] = l ? ['Hand off', 'Legal wording always goes to a person.'] : r ? ['Hand off', 'Refunds always go to a person. A model can’t overrule that.'] : sp ? ['Close', 'Nothing here to answer.'] : !a ? ['Hand off', 'No approved source, so no reply.'] : !ok ? ['Hand off', 'A claim could not be traced to a source. The draft goes along for the person to use.'] : ['Send the reply', 'Every number and link in it was found in the source text.']; out.innerHTML = ''; const b = document.createElement('b'); b.textContent = h; out.append(b, why); };
  Q.forEach((t, i) => { const b = document.createElement('button'), y = document.createElement('b'), sync = () => { b.setAttribute('aria-pressed', v[i]); y.textContent = v[i] ? 'Yes' : 'No'; }; b.append(t, y); b.onclick = () => { v[i] = !v[i]; sync(); say(); }; sync(); box.append(b); }); say();
}

// ---------- harness guide ----------
export async function harness(motion) {
  loops(motion); beta();
  const R = await (await fetch(new URL('../references/references.json', import.meta.url))).json(), by = new Map(R.nodes.map(n => [n.id, n]));
  $$('[data-refs]').forEach(p => { const ids = p.dataset.refs.split(','); p.append('See '); ids.forEach((id, i) => { const n = by.get(id); if (!n) { console.warn('missing ref', id); return; } const b = document.createElement('a'); b.href = '#library'; b.textContent = n.k === 'paper' ? n.t.split(':')[0] : n.t; b.title = 'Show in the library'; b.onclick = e => { e.preventDefault(); $('.lib').scrollIntoView(); window.dispatchEvent(new CustomEvent('ref', { detail: id })); }; p.append(b, i < ids.length - 2 ? ', ' : i === ids.length - 2 ? ' and ' : '.'); }); });
}
function loops(motion) {
  const W = phone ? 350 : 760, H = phone ? 480 : 560, el = $('#fig-loops .plot'), s = svg(el, W, H, 'Outer loop: propose, run, measure, held-out gate, adopt. Inner loop: think, act, observe, trim.'), read = $('#fig-loops .readout');
  const O = [['Propose', -150], ['Run', 175], ['Measure', 100], ['Gate', 35], ['Adopt', -40]].map(d => d); const [cx, cy, RX, RY] = phone ? [175, 232, 140, 188] : [400, 280, 285, 218], ix = 235, iy = 330;
  const outer = [['Propose', -90], ['Run inside', 180], ['Measure', 105], ['Held-out gate', 40], ['Adopt', -25]].map(([n, a]) => ({ n, a, x: cx + RX * Math.cos(a * Math.PI / 180), y: cy + RY * Math.sin(a * Math.PI / 180) }));
  s.append('ellipse').attr('cx', cx).attr('cy', cy).attr('rx', RX).attr('ry', RY).attr('fill', 'none').attr('stroke', INK).attr('stroke-width', 3);
  const [r, icx, icy] = phone ? [54, cx - 8, cy + 36] : [92, cx - 95, cy + 6], big = phone ? [cx, cy - 106, cy - 62] : [cx + 142, cy - 52, cy + 8], inner = ['Think', 'Act', 'Observe', 'Trim'].map((n, i) => ({ n, a: -90 + i * 90, x: icx + r * Math.cos((-90 + i * 90) * Math.PI / 180), y: icy + r * Math.sin((-90 + i * 90) * Math.PI / 180) }));
  s.append('path').attr('d', `M${cx - RX},${cy} L${icx - r},${icy}`).attr('stroke', INK).attr('stroke-width', 3).attr('stroke-dasharray', '2 8'); s.append('circle').attr('cx', icx).attr('cy', icy).attr('r', r).attr('fill', 'none').attr('stroke', MAG).attr('stroke-width', 3);
  s.append('text').attr('x', icx).attr('y', icy - 4).attr('text-anchor', 'middle').attr('font-size', 16).attr('font-weight', 700).text('one task'); s.append('text').attr('x', big[0]).attr('y', big[1]).attr('text-anchor', 'middle').attr('font-size', 16).attr('font-weight', 700).text('one harness version'); const steps = s.append('text').attr('x', icx).attr('y', icy + 18).attr('text-anchor', 'middle').attr('font-size', 15), ver = s.append('text').attr('x', big[0]).attr('y', big[2]).attr('text-anchor', 'middle').attr('font-size', phone ? 46 : 54).attr('font-weight', 850).text('v1');
  const draw = (nodes, c, R) => { const g = s.append('g').selectAll('g').data(nodes).join('g').attr('transform', d => `translate(${d.x},${d.y})`); g.append('circle').attr('r', R).attr('fill', c).attr('stroke', '#f6dc97').attr('stroke-width', 6); return g; };
  const go = draw(outer, INK, 17), gi = draw(inner, MAG, 12); go.append('text').attr('text-anchor', d => d.n === 'Run inside' ? 'end' : d.n === 'Propose' ? 'middle' : 'start').attr('x', d => d.n === 'Run inside' ? -26 : d.n === 'Propose' ? 0 : 26).attr('y', d => d.n === 'Propose' ? -28 : d.n === 'Measure' ? 34 : 6).attr('font-size', 19).attr('font-weight', 780).text(d => d.n); gi.append('text').attr('text-anchor', d => ['middle', 'start', 'middle', 'end'][(d.a + 90) / 90]).attr('x', d => [0, 20, 0, -20][(d.a + 90) / 90]).attr('y', d => [-20, 6, 34, 6][(d.a + 90) / 90]).attr('font-size', 16).attr('font-weight', 650).text(d => d.n);
  if (phone) { const L = { 'Propose': ['middle', 0, -22], 'Run inside': ['start', 16, -16], 'Measure': ['middle', 4, 32], 'Held-out gate': ['end', -14, 25], 'Adopt': ['end', -22, 5] }; go.select('text').attr('text-anchor', d => L[d.n][0]).attr('x', d => L[d.n][1]).attr('y', d => L[d.n][2]).attr('font-size', 15); go.select('circle').attr('r', 12).attr('stroke-width', 4); gi.select('circle').attr('r', 9).attr('stroke-width', 4); gi.select('text').attr('font-size', 14).attr('x', d => [0, 15, 0, -15][(d.a + 90) / 90]).attr('y', d => [-15, 5, 25, 5][(d.a + 90) / 90]); }
  const tok = s.append('circle').attr('r', 11).attr('fill', '#fff').attr('stroke', INK).attr('stroke-width', 5), hist = s.append('g').attr('transform', `translate(${cx - RX},${H - 14})`);
  const pt = (a, rx, ry, x, y) => [x + rx * Math.cos(a * Math.PI / 180), y + ry * Math.sin(a * Math.PI / 180)];
  // timeline of one generation, in seconds
  let v = 1, pass = false, t = 0, on = false, paused = false, last = 0, n = 0; const rnd = d3.randomLcg(.31), rec = [];
  const say = x => { if (read.textContent !== x) read.textContent = x; };
  const at = t => {
    if (t < 1.3) { say('Propose: write one small change to the harness.'); return pt(-90 - 90 * t / 1.3, RX, RY, cx, cy); }
    if (t < 1.8) { const k = (t - 1.3) / .5; return [cx - RX + (icx - r - cx + RX) * k, cy + (icy - cy) * k]; }
    if (t < 7.4) { const k = (t - 1.8) / 5.6 * 3; steps.text('step ' + Math.min(12, 1 + Math.floor(k * 4))); say('Run: the task loop works with a fixed harness. It never sees the experiment.'); return pt(180 + 360 * k, r, r, icx, icy); }
    if (t < 7.9) { const k = 1 - (t - 7.4) / .5; return [cx - RX + (icx - r - cx + RX) * k, cy + (icy - cy) * k]; }
    if (t < 9.1) { say('Measure: score the runs with checks written in code.'); return pt(180 - 75 * (t - 7.9) / 1.2, RX, RY, cx, cy); }
    if (t < 10.3) { say('Gate: try the change on tasks the optimiser has never seen.'); return pt(105 - 65 * (t - 9.1) / 1.2, RX, RY, cx, cy); }
    if (t < 11.3) return pt(40, RX, RY, cx, cy);
    if (!pass) { say('Rejected. The proposer learns only that it failed, not why.'); return pt(40, RX, RY, cx, cy); }
    say('Adopted. The new version becomes the baseline.'); return pt(40 - 130 * Math.min(1, (t - 11.3) / 1.6), RX, RY, cx, cy); };
  const step = dt => { const was = t; t += dt; if (was < 11.3 && t >= 11.3) { pass = rnd() < .36; n++; rec.push(pass); if (rec.length > 24) rec.shift(); if (pass) ver.text('v' + ++v); hist.selectAll('rect').data(rec).join('rect').attr('x', (d, i) => i * 24).attr('width', 18).attr('height', d => d ? 14 : 5).attr('y', d => d ? -14 : -5).attr('fill', d => d ? MAG : '#0b222666'); go.filter(d => d.n === 'Held-out gate').select('circle').attr('fill', pass ? MAG : CORAL).transition().duration(1500).attr('fill', INK); } if (t > 13.2) t = 0; const [x, y] = at(t); tok.attr('cx', x).attr('cy', y); };
  step(.01); d3.timer(e => { const d = Math.min(.05, (e - last) / 1000); last = e; if (on && !paused && !motion.calm) step(d * 1.15); }); seen(el, () => { on = true; }, () => { on = false; });
  const b = $('#loops-toggle'); b.onclick = () => { if (motion.calm) { step(t < 1.3 ? 1.4 : t < 7.9 ? 6.2 : t < 9.1 ? 1.2 : t < 10.3 ? 1.2 : t < 11.3 ? 1.1 : 3); return; } paused = !paused; b.setAttribute('aria-pressed', paused); b.textContent = paused ? 'Run the loops' : 'Pause the loops'; };
  motion.on(c => { b.textContent = c ? 'Next step' : paused ? 'Run the loops' : 'Pause the loops'; });
}
function beta() {
  const f = $('#fig-beta'), W = phone ? 340 : 640, H = phone ? 290 : 340, s = svg($('.plot', f), W, H, 'Trust in a memory as it fails repeatedly, with and without discounting.'), cap = $('figcaption', f), N = 200, x = d3.scaleLinear([0, N], [44, W - 10]), y = d3.scaleLinear([0, 1], [H - 42, 12]);
  s.append('rect').attr('x', 44).attr('y', y(.35)).attr('width', W - 54).attr('height', y(0) - y(.35)).attr('fill', '#0b222618'); [0, .35, .5, 1].forEach(v => s.append('text').attr('x', 36).attr('y', y(v) + 5).attr('text-anchor', 'end').attr('font-size', 14).text(v)); s.append('line').attr('x1', 44).attr('x2', W - 10).attr('y1', y(.35)).attr('y2', y(.35)).attr('stroke', INK).attr('stroke-dasharray', '6 5'); s.append('text').attr('x', W - 14).attr('y', y(.35) + 20).attr('text-anchor', 'end').attr('font-size', 14).text('leaves the working set');
  (phone ? [0, 100, 200] : [0, 50, 100, 150, 200]).forEach(v => s.append('text').attr('x', x(v)).attr('y', H - 20).attr('text-anchor', 'middle').attr('font-size', 14).text(v)); s.append('text').attr('x', x(100)).attr('y', H - 1).attr('text-anchor', 'middle').attr('font-size', 14).text('failures in a row from now on');
  const p1 = s.append('path').attr('fill', 'none').attr('stroke', INK).attr('stroke-width', 4), p2 = s.append('path').attr('fill', 'none').attr('stroke', MAG).attr('stroke-width', 5), l1 = s.append('text').attr('font-weight', 750).attr('font-size', 15).text('plain counts'), l2 = s.append('text').attr('font-weight', 750).attr('font-size', 15).style('fill', '#a80d61').text('discounted'), line = d3.line((d, i) => x(i), d => y(d));
  const run = (a, b, g) => { const o = []; let hit = null; for (let i = 0; i <= 1000; i++) { const u = a / (a + b); if (i <= N) o.push(u); if (hit === null && u < .35) hit = i; a *= g; b = b * g + 1; } return [o, hit]; };
  const go = () => { const v = {}; $$('input', f).forEach(i => { v[i.dataset.k] = +i.value; i.previousElementSibling.textContent = i.dataset.k === 'g' ? (+i.value).toFixed(3).replace(/0$/, '') : i.value; }); const [o1, h1] = run(v.s + 1, v.f + 1, 1), [o2, h2] = run(v.s + 1, v.f + 1, v.g); p1.attr('d', line(o1)); p2.attr('d', line(o2)); l1.attr('x', x(96)).attr('y', y(o1[96]) - 12); l2.attr('x', x(58) + 14).attr('y', Math.min(H - 50, y(o2[58]) + 4)); cap.textContent = h1 === 0 ? 'This memory is already below the line.' : v.g >= 1 ? `With no discount, it takes ${h1} straight failures to retire this memory.` : `Plain counting needs ${h1} straight failures to retire this memory. With the discount it takes ${h2}.`; };
  $$('input', f).forEach(i => i.addEventListener('input', go)); go();
}

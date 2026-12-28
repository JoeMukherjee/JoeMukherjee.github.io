// The reference library as a chart of constellations. D3 does the data, layout, zoom, drag and fly-to;
// stars.js draws it on the GPU; a second canvas carries labels that never overlap. The HTML list beside it holds the same content.
import { stars } from './stars.js';
const d3 = window.d3, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const TOPICS = { harness: ['Harness', '#ffcf4a'], self: ['Self-improvement', '#ff6fb2'], memory: ['Memory', '#4fd8c8'], retrieval: ['Retrieval and graphs', '#8fb8ff'], worlds: ['Simulated worlds', '#9be564'], causal: ['Causality and signals', '#ff8a5c'], tools: ['Tools and runtimes', '#d8d0bd'] };
const KINDS = { paper: 'Papers', repo: 'Code', data: 'Datasets' }, FORM = { paper: 0, repo: 1, data: 2, idea: 3, hub: 4 }, FOAM = '#eefaf0';
const ease = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, rgb = h => { const c = d3.rgb(h); return [c.r / 255, c.g / 255, c.b / 255]; };

export async function library(motion) {
  const R = await (await fetch(new URL('../references/references.json', import.meta.url))).json();
  const cv = $('#graph'), box = cv.parentElement, lib = $('.lib'), card = $('#card'), list = $('.lib-list'), items = new Map($$('#refs li').map(l => [l.dataset.id, l]));
  const ink = document.createElement('canvas'); ink.className = 'ink'; ink.setAttribute('aria-hidden', 'true'); cv.after(ink); const g = ink.getContext('2d');
  let gpu = null; try { gpu = new URLSearchParams(location.search).get('gl') === 'none' ? null : stars(cv); } catch (e) { console.info('Graph without WebGL2:', e.message); }

  // ---------- data ----------
  const keys = Object.keys(TOPICS), rnd = d3.randomLcg(.37), nodes = R.nodes.map(n => ({ ...n, year: n.y })), ideas = R.concepts.map(c => ({ ...c, k: 'idea' })), hubs = keys.map(k => ({ id: 'h:' + k, k: 'hub', g: k, t: TOPICS[k][0] }));
  const all = [...hubs, ...ideas, ...nodes], by = new Map(all.map(n => [n.id, n])), ties = R.links.map(([a, b, w]) => ({ source: by.get(a), target: by.get(b), w })), topicTies = nodes.map(n => ({ source: n, target: by.get('h:' + n.g), w: 'topic' }));
  const nb = new Map(all.map(n => [n, new Set()])), deg = new Map(all.map(n => [n, 0]));
  ties.forEach(l => { nb.get(l.source).add(l.target); nb.get(l.target).add(l.source); deg.set(l.source, deg.get(l.source) + 1); deg.set(l.target, deg.get(l.target) + 1); }); topicTies.forEach(l => { nb.get(l.source).add(l.target); nb.get(l.target).add(l.source); });
  all.forEach((n, i) => {
    n.text = [n.t, n.a, n.d, n.year, n.id, n.g && TOPICS[n.g][0]].filter(Boolean).join(' ').toLowerCase(); n.r = n.k === 'hub' ? 15 : n.k === 'idea' ? 7.5 : 4.4 + Math.min(4.2, deg.get(n) * 1.15) + (n.s === 'notes' ? .7 : 0);
    n.c = rgb(n.g ? TOPICS[n.g][1] : FOAM); n.seed = rnd(); n.z = n.k === 'hub' ? 26 : n.k === 'idea' ? 70 : (rnd() - .5) * 190; n.on = 1; n.lift = 0; n.pulse = 2; n.la = 0; n.spot = 0;
    const s = n.t.split(/:\s/)[0], base = n.k !== 'hub' && s.length > 2 && s.length < n.t.length ? s : n.t; n.short = base.length > 34 ? base.slice(0, 32).trimEnd() + '…' : base;
    const a = rnd() * 6.283, r = 500 + rnd() * 700; n.x0 = Math.cos(a) * r; n.y0 = Math.sin(a) * r; n.z0 = -500 - rnd() * 700;
    const j = keys.indexOf(n.g); n.born = n.k === 'idea' ? 1.5 + rnd() * .5 : .12 * j + rnd() * .75;
  });

  // ---------- layout: one anchor per topic on an ellipse that suits the frame ----------
  let W = box.clientWidth || 900, H = box.clientHeight || 700, aspect = 0;
  const handset = matchMedia('(max-width:700px), (max-height:500px) and (pointer:coarse)'), ph = () => handset.matches, tall = () => ph() && W < H * 1.1; // phones start from the topics and open one at a time
  const COLUMNS = { harness: [-118, -345], self: [-118, -110], worlds: [-118, 125], memory: [118, -240], retrieval: [118, -5], tools: [118, 230], causal: [-112, 345] };
  const ROWS = { harness: [-960, -125], memory: [-340, -125], retrieval: [300, -125], tools: [960, -125], self: [-660, 135], worlds: [-20, 135], causal: [640, 135] };
  const anchor = new Map(), order = ['harness', 'tools', 'memory', 'causal', 'worlds', 'retrieval', 'self'];
  const sim = d3.forceSimulation(all).force('tie', d3.forceLink(ties).distance(l => l.w === 'code' ? 24 : 80).strength(l => l.w === 'code' ? .5 : .03)).force('topic', d3.forceLink(topicTies).distance(70).strength(.1)).force('charge', d3.forceManyBody().strength(d => d.k === 'hub' ? -330 : d.k === 'idea' ? -150 : -52).distanceMax(330)).force('hit', d3.forceCollide(d => d.r + (d.k === 'hub' ? 16 : 5.5))).alphaDecay(.03).stop();
  const settle = () => {
    aspect = W / H; const q = Math.sqrt(Math.min(2.1, Math.max(.5, aspect)));
    order.forEach((k, i) => { const a = -Math.PI / 2 - .45 + i / 7 * 6.283; anchor.set(k, tall() ? [COLUMNS[k][0] * Math.max(1, Math.min(1.5, W / H / .66)), COLUMNS[k][1]] : ph() ? ROWS[k] : [Math.cos(a) * 335 * q, Math.sin(a) * 335 / q]); });
    const c = tall() ? .5 : 1; sim.force('charge').strength(d => (d.k === 'hub' ? -330 : d.k === 'idea' ? (c < 1 ? -20 : -150) : -52) * c); sim.force('topic').distance(70 * (c < 1 ? .72 : 1));
    const at = (n, i) => n.g ? anchor.get(n.g)[i] : 0, pull = n => n.k === 'hub' ? .5 : n.k === 'idea' ? .05 : .085; sim.force('x', d3.forceX(n => at(n, 0)).strength(pull)).force('y', d3.forceY(n => at(n, 1)).strength(pull));
  };
  settle(); all.forEach(n => { const [x, y] = n.g ? anchor.get(n.g) : [0, 0]; n.x = x + (rnd() - .5) * 150; n.y = y + (rnd() - .5) * 150; }); sim.tick(260);
  // constellation lines: the shortest tree that joins a topic's stars to its hub
  let trees = [], area = [];
  const chart = () => {
    trees = []; area = hubs.map(h => {
      const m = nodes.filter(n => n.g === h.g), left = new Set(m), best = new Map(m.map(n => [n, [h, Math.hypot(n.x - h.x, n.y - h.y)]]));
      while (left.size) { let n = null; for (const x of left) if (!n || best.get(x)[1] < best.get(n)[1]) n = x; left.delete(n); trees.push({ source: best.get(n)[0], target: n }); for (const x of left) { const d = Math.hypot(x.x - n.x, x.y - n.y); if (d < best.get(x)[1]) best.set(x, [n, d]); } }
      return { n: m.length, r: d3.quantile(m.map(n => Math.hypot(n.x - h.x, n.y - h.y)).sort(d3.ascending), .86) * 1.5 };
    }); trees.forEach(l => { l.at = Math.max(l.source.born, l.target.born) + 1.25; });
  };
  chart(); ties.forEach((l, i) => { l.at = 2.5 + (i % 23) * .045; l.seed = (i * .618) % 1; });

  // ---------- state ----------
  let T = d3.zoomIdentity, hover = null, sel = null, topic = null, kind = null, term = '', hits = new Set(nodes), vis = false, dirty = true, t = 0, clock = motion.calm ? 99 : 0, started = motion.calm, yaw = 0, pitch = 0, mx = 0, my = 0, dpr = 1, full = false;
  const open = () => !(topic || kind || term), ok = n => n.k === 'hub' ? !topic || n.g === topic : n.k === 'idea' ? open() : hits.has(n), touch = matchMedia('(pointer:coarse)').matches;
  const lines = new Float32Array((nodes.length + ties.length + 4) * 16), dots = new Float32Array(all.length * 14), field = new Float32Array(28), tints = new Float32Array(hubs.flatMap(h => h.c));

  // ---------- one frame ----------
  function place(dt) {
    const F = Math.max(W, H) * 1.35, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), zk = Math.min(T.k, 1.7), f = hover || sel, near = f && nb.get(f), e = motion.calm ? 1 : 1 - Math.exp(-dt * 7);
    for (const n of all) {
      const lit = f && f.k !== 'hub' ? n === f || near.has(n) : ok(n), want = n.k === 'idea' && ph() && !lit | (!f && n.k === 'idea' && ph()) ? 0 : lit ? 1 : f ? .13 : .09; n.on += (want - n.on) * e; n.lift += ((n === f ? 1 : lit && (f || !open()) ? .45 : lit ? 0 : -.6) - n.lift) * e; if (n.pulse < 1) n.pulse += dt * .85;
      const b = ease(0, 1.9, clock - n.born), tw = (1 - b) * (1 - b) * 2.4, c = Math.cos(tw), s = Math.sin(tw), wx = n.x0 * (1 - b) + n.x * b, wy = n.y0 * (1 - b) + n.y * b, x = wx * c - wy * s, y = wx * s + wy * c, z = (n.z * b + n.z0 * (1 - b) + n.lift * 60 + (motion.calm ? 0 : Math.sin(t * .5 + n.seed * 20) * 7)) * zk;
      const X = T.x + T.k * x - W / 2, Y = T.y + T.k * y - H / 2, x1 = X * cy + z * sy, z1 = z * cy - X * sy, y1 = Y * cp - z1 * sp, z2 = z1 * cp + Y * sp, p = F / Math.max(F * .3, F - z2);
      n.sx = W / 2 + x1 * p; n.sy = H / 2 + y1 * p; n.p = p; n.b = b; n.sr = n.r * Math.pow(T.k, .62) * p * (n === f ? 1.35 : 1) * (.55 + .45 * n.on) * (n.k === 'hub' ? (W < 560 ? (open() && !f ? 1.1 : .72) : 1.05) : W < 560 ? 1.05 : 1.2);
    }
  }
  function ribbons() {
    const f = hover || sel; let i = 0; const push = (a, b, bend, col, alpha, w, grow, flow, seed, speed) => { if (alpha < .012 || grow <= 0) return; const dx = b.sx - a.sx, dy = b.sy - a.sy; lines.set([a.sx, a.sy, b.sx, b.sy, (a.sx + b.sx) / 2 - dy * bend, (a.sy + b.sy) / 2 + dx * bend, w, 0, ...col, alpha, grow, flow, seed, speed], i++ * 16); };
    const zoomed = Math.min(1.5, Math.pow(T.k, .4));
    for (const l of trees) { const a = l.source, b = l.target; push(a, b, .05, b.c, (f && f.k !== 'hub' ? .05 : .5) * Math.min(a.on, b.on) * (.6 + .2 * b.p), .55 * zoomed, ease(0, .7, clock - l.at), 0, 0, .5); }
    for (const l of ties) { const a = l.source, b = l.target, on = f === a || f === b, v = f ? (on ? 1 : .05) : Math.min(a.on, b.on), idea = l.w === 'idea', c = b.g ? b.c : a.c, r = on && f === b, x = clock - l.at; push(r ? b : a, r ? a : b, r ? -.2 : .2, c, (on ? .95 : idea ? .26 : .6) * v, (on ? 1.5 : l.w === 'code' ? 1.15 : .6) * zoomed, ease(0, 1.1, x), motion.calm ? 0 : (on ? 1 : .5) * v * ease(.6, 1.4, x), l.seed, on ? 1.3 : .7); }
    if (f && f.g && f.k !== 'hub') push(by.get('h:' + f.g), f, .16, f.c, .75, 1.2 * zoomed, 1, motion.calm ? 0 : .8, .2, 1.2);
    return i;
  }
  const boxes = [], span = new Map();
  function names(dt) {
    const f = hover || sel, near = f && f.k !== 'hub' ? nb.get(f) : null, small = W < 560, e = motion.calm ? 1 : 1 - Math.exp(-dt * 11), zoomed = T.k / home().k, rank = []; boxes.length = 0;
    const hit = b => b[0] < 3 || b[1] < 3 || b[2] > W - 3 || b[3] > H - (ph() ? 58 : 3) || boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
    for (const h of hubs) if (h.on > .3) boxes.push([h.sx - h.sr * 1.2, h.sy - h.sr * 1.2, h.sx + h.sr * 1.2, h.sy + h.sr * 1.2]);
    span.clear(); for (const n of nodes) { if (ph() && !open() && !hits.has(n)) continue; const s = span.get(n.g); if (!s) span.set(n.g, [n.sy - n.sr, n.sy + n.sr, n.sx, n.sx]); else { s[0] = Math.min(s[0], n.sy - n.sr); s[1] = Math.max(s[1], n.sy + n.sr); s[2] = Math.min(s[2], n.sx); s[3] = Math.max(s[3], n.sx); } }
    for (const n of all) {
      let r = -1, size = 12, w = 560;
      if (n === f) { r = 1000; size = 15; w = 760; } else if (n.k === 'hub') { r = near ? (near.has(n) ? 800 : -1) : ok(n) && !(ph() && !open() && !span.has(n.g)) ? 900 : -1; size = small ? 16 : 18; w = 830; } else if (near) { r = near.has(n) ? 700 + deg.get(n) : -1; size = 12.5; w = 620; if (small) size = 13; }
      else if (ok(n)) { const lim = open() ? (n.k === 'idea' ? (small ? 1.5 : 1.05) : 1.75 - deg.get(n) * .16) : hits.size < 26 ? 0 : 1.6; if (zoomed >= lim) r = (n.k === 'idea' ? 60 : 0) + deg.get(n) * 6 + n.p * 4 + (n.la > .5 ? 9 : 0); }
      n.show = 0; if (r >= 0 && n.b > .97) rank.push([r, n, small ? Math.max(13, size) : size, w]);
    }
    rank.sort((a, b) => b[0] - a[0]); g.textBaseline = 'middle'; g.textAlign = 'left'; g.lineJoin = 'round'; let put = 0;
    for (const [r, n, size, w] of rank) {
      if (put > (small ? 34 : 90)) break; const s = n === f && n.t.length < (small ? 30 : 60) ? n.t : n.short, key = size + '|' + w + '|' + s; g.font = `${w} ${size}px Archivo,sans-serif`; if (n.mk !== key) { n.mk = key; n.mw = g.measureText(s).width; }
      const m = n.mw, hh = size * .72, o = n.sr * (n.k === 'hub' ? 2 : 1.25) + 6, sub = n.k === 'hub' && (!small || open() && !f) ? 17 : 0, set = (x, y) => { n.lx = x; n.ly = y; n.show = 1; n.lab = [s, size, w, sub]; };
      const c = n.k === 'hub' && span.get(n.g), cx = c && (c[2] + c[3]) / 2 - n.sx - m / 2, spots = c ? [[cx, c[0] - n.sy - hh - sub - 5], [cx, c[1] - n.sy + hh + 5], [-m / 2, -o - hh - sub], [-m / 2, o + hh]] : [[-m / 2, -o - hh * .7], [o, 0], [-m / 2, o + hh * .7], [-o - m, 0]]; let done = false;
      if (c && ph() && open()) { const x = Math.min(W - m - 6, Math.max(6, n.sx + cx)), y = Math.max(hh + 4, c[0] - hh - sub - 5); boxes.push([x - 5, y - hh - 2, x + m + 5, y + hh + 2 + sub]); set(x, y); put++; continue; } // topic names always sit above their cluster
      for (let q = 0; q < 4 && !done; q++) { const j = (n.spot + q) % 4, x = n.sx + spots[j][0], y = n.sy + spots[j][1], b = [x - 5, y - hh - 2, x + m + 5, y + hh + 2 + sub]; if (!hit(b)) { boxes.push(b); n.spot = j; set(x, y); done = true; put++; } }
      if (!done && n === f) set(Math.min(W - m - 6, Math.max(6, n.sx + spots[0][0])), Math.min(H - 12, Math.max(12, n.sy + spots[0][1])));
    }
    let busy = false; const word = (s, x, y) => { g.strokeText(s, x, y); g.fillText(s, x, y); }; g.strokeStyle = '#03151dd9';
    for (const n of all) {
      const d = n.show - n.la; if (Math.abs(d) > .01) { n.la += d * e; busy = true; } if (n.la < .02 || !n.lab) continue; const [s, size, w, sub] = n.lab;
      g.globalAlpha = n.la; g.font = `${w} ${size}px Archivo,sans-serif`; g.lineWidth = 5; g.fillStyle = n === f ? '#fff' : n.k === 'hub' ? d3.interpolateRgb(TOPICS[n.g][1], '#fff')(.25) : n.k === 'idea' ? '#cfeee4' : FOAM; word(s, n.lx, n.ly);
      if (sub) { const a = `${area[hubs.indexOf(n)].n} references`; g.font = 'italic 430 15px Newsreader,serif'; g.lineWidth = 4; g.fillStyle = '#cfeee4'; word(a, n.lx + n.mw / 2 - g.measureText(a).width / 2, n.ly + sub + 1); }
    } g.globalAlpha = 1; return busy;
  }
  function plain(nl) { // no WebGL2: the same picture in flat ink
    g.fillStyle = '#04202a'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < nl; i++) { const o = i * 16, L = lines; g.globalAlpha = Math.min(1, L[o + 11]); g.strokeStyle = `rgb(${L[o + 8] * 255} ${L[o + 9] * 255} ${L[o + 10] * 255})`; g.lineWidth = L[o + 6] * 1.6; g.beginPath(); g.moveTo(L[o], L[o + 1]); g.quadraticCurveTo(L[o + 4], L[o + 5], L[o + 2], L[o + 3]); g.stroke(); }
    for (const n of all) { const r = n.sr; g.globalAlpha = n.on; g.fillStyle = g.strokeStyle = n.g ? TOPICS[n.g][1] : FOAM; g.beginPath(); if (n.k === 'repo') g.rect(n.sx - r * .85, n.sy - r * .85, r * 1.7, r * 1.7); else if (n.k === 'data') { g.moveTo(n.sx, n.sy - r * 1.3); g.lineTo(n.sx + r * 1.2, n.sy + r); g.lineTo(n.sx - r * 1.2, n.sy + r); } else g.arc(n.sx, n.sy, r, 0, 7); if (n.k === 'idea') { g.lineWidth = 2.5; g.stroke(); } else g.fill(); if (n === sel) { g.lineWidth = 2; g.strokeStyle = '#fff'; g.beginPath(); g.arc(n.sx, n.sy, r * 2, 0, 7); g.stroke(); } } g.globalAlpha = 1;
  }
  function draw(dt) {
    box.classList.toggle('busy', !!sel || !open()); place(dt); const nl = ribbons(), f = hover || sel, one = f && f.k !== 'hub'; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    if (gpu && !gpu.lost) {
      const s = [...all].sort((a, b) => a.p * (a.k === 'hub' ? 2 : 1) - b.p * (b.k === 'hub' ? 2 : 1));
      s.forEach((n, i) => { const x = clock - 2.1 - n.born, flare = n.k === 'hub' ? .25 + 1.6 * ease(0, .25, x) * (1 - ease(.25, 1.3, x)) : n === f ? .9 : f && nb.get(f).has(n) ? .3 : 0; dots.set([n.sx, n.sy, n.sr, 0, ...n.c, n.on * Math.min(1, .25 + n.b), FORM[n.k], flare, n.pulse, n.seed, n === sel ? 1 : 0, Math.max(0, .94 - n.p) * .9], i * 14); });
      hubs.forEach((h, i) => field.set([h.sx, h.sy, Math.max(30, area[i].r * T.k * h.p), (one ? (h.g === f.g ? 1 : .3) : .25 + .75 * h.on) * ease(1, 3, clock - h.born)], i * 4));
      gpu.draw({ W, H, dpr, t, pan: [T.x + yaw * 700, T.y - pitch * 700], hubs: field, tints, lines, nl, dots, nd: all.length });
    } else plain(nl);
    return names(dt);
  }
  let last = 0; d3.timer(ms => {
    const dt = Math.min(.05, (ms - last) / 1000); last = ms; if (!vis) return; if (!motion.calm) { t += dt; if (started) clock += dt; } else if (clock < 99) clock = 99;
    if (sim.alpha() > .012) { sim.tick(); dirty = true; } const ty = motion.calm ? 0 : mx * .2 + Math.sin(t * .13) * .07, tp = motion.calm ? 0 : -my * .13 + Math.cos(t * .11) * .035; yaw += (ty - yaw) * (motion.calm ? 1 : .045); pitch += (tp - pitch) * (motion.calm ? 1 : .045);
    if (!motion.calm || dirty) { dirty = false; if (draw(dt) && motion.calm) dirty = true; }
  });
  new IntersectionObserver(e => { const x = e[e.length - 1]; vis = x.isIntersecting; dirty = true; if (x.intersectionRatio > .3) started = true; }, { threshold: [0, .32] }).observe(cv); motion.on(() => { dirty = true; });

  // ---------- moving about ----------
  const frame = (set, room) => { const x = d3.extent(set, d => d.x), y = d3.extent(set, d => d.y), low = ph() && !tall(), px = low ? 90 : room ?? (W < 560 ? 34 : 86), py = low ? 34 : room ?? (W < 560 ? 44 : 66), bar = ph() ? low ? 24 : 62 : 0, k = Math.min((W - px * 2) / Math.max(60, x[1] - x[0]), (H - bar - py * 2) / Math.max(60, y[1] - y[0]), 2.6); return d3.zoomIdentity.translate(W / 2, (H - bar) / 2 + (bar && open() ? 18 : 0)).scale(k).translate(-(x[0] + x[1]) / 2, -(y[0] + y[1]) / 2); };
  let homeT = null; const home = () => homeT ??= ph() ? frame([...hubs, ...nodes], 36) : frame(all);
  const zoom = d3.zoom().scaleExtent([.2, 7]).filter(e => e.type === 'wheel' ? full || e.ctrlKey || e.metaKey : e.type.startsWith('touch') ? full || e.touches.length > 1 : !e.button).on('zoom', e => { T = e.transform; dirty = true; });
  const C = d3.select(cv), fly = (tr, ms = 1150) => (motion.calm ? C.interrupt() : C.transition().duration(ms).ease(d3.easeCubicInOut)).call(zoom.transform, tr);
  const toward = n => { // frame a star together with everything it touches, clear of the card
    const set = [n, ...nb.get(n)], x = d3.extent(set, d => d.x), y = d3.extent(set, d => d.y), w = full && W > 900 ? W - 420 : ph() && W >= H * 1.1 ? W - 320 : W, h = ph() && W < H * 1.1 ? Math.max(130, H - card.offsetHeight - 66) : full && W <= 1000 ? H * .5 : H, k = Math.min((w - (ph() ? 150 : Math.min(420, w * .46))) / Math.max(50, x[1] - x[0]), Math.max(50, h - (ph() ? 110 : 230)) / Math.max(50, y[1] - y[0]), 2.3);
    return d3.zoomIdentity.translate(w / 2, h / 2).scale(k).translate(-(x[0] + x[1]) / 2, -(y[0] + y[1]) / 2); };
  new ResizeObserver(() => {
    const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; W = w; H = h; dpr = Math.min(devicePixelRatio || 1, W < 560 ? 1.6 : 1.75); for (const c of [cv, ink]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); } homeT = null; dirty = true;
    if (Math.abs(Math.log(W / H / aspect)) > .22) { // a very different frame gets a new arrangement
      const was = all.map(n => [n.x, n.y]); settle(); sim.alpha(1).tick(200); sim.alpha(0); chart(); homeT = null; const to = sel ? toward(sel) : home();
      if (!motion.calm && clock > 4) { const now = all.map(n => [n.x, n.y]); d3.select(ink).transition('move').duration(1300).ease(d3.easeCubicInOut).tween('p', () => u => all.forEach((n, i) => { n.x = was[i][0] + (now[i][0] - was[i][0]) * u; n.y = was[i][1] + (now[i][1] - was[i][1]) * u; n.vx = n.vy = 0; })); fly(to, 1300); return; }
    }
    C.interrupt().call(zoom.transform, sel ? toward(sel) : home());
  }).observe(box);
  const pick = (x, y) => { let best = null, m = touch ? 26 : 15;
    if (ph() && open() && !sel) { m = 1e9; hubs.forEach((n, i) => { const d = Math.hypot(n.sx - x, n.sy - y); if (d < m && d < Math.max(70, area[i].r * T.k)) { m = d; best = n; } }); return best; }
    for (const n of all) { if (!ok(n) && !(sel && nb.get(sel).has(n))) continue; const d = Math.hypot(n.sx - x, n.sy - y) - n.sr * .8; if (d < m) { m = d; best = n; } } return best; };
  C.call(d3.drag().container(cv).filter(e => !e.button && !e.touches).subject(e => pick(e.x, e.y)).on('start', e => { const n = e.subject; n.fx = n.x; n.fy = n.y; n.moved = 0; }).on('drag', e => { const n = e.subject; n.moved += Math.abs(e.dx) + Math.abs(e.dy); if (n.moved < 4) return; n.fx += e.dx / T.k / n.p; n.fy += e.dy / T.k / n.p; if (motion.calm) { n.x = n.fx; n.y = n.fy; } else sim.alpha(Math.max(sim.alpha(), .12)); dirty = true; }).on('end', e => { const n = e.subject; n.fx = n.fy = null; if (n.moved < 4) choose(n); })).call(zoom).on('dblclick.zoom', null);
  const over = n => { if (n === hover) return; hover = n; cv.classList.toggle('over', !!n); if (n && !motion.calm) n.pulse = 0; dirty = true; };
  cv.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; mx = e.offsetX / W * 2 - 1; my = e.offsetY / H * 2 - 1; over(pick(e.offsetX, e.offsetY)); }); cv.addEventListener('pointerleave', () => { mx = my = 0; over(null); });
  cv.addEventListener('click', e => { const n = pick(e.offsetX, e.offsetY); if (!n) choose(null); else if (touch && n !== sel) choose(n); });

  // ---------- the card ----------
  function choose(n, scroll = true) {
    if (n?.k === 'hub') { setTopic(topic === n.g ? null : n.g); return; }
    items.get(sel?.id)?.classList.remove('on'); const had = sel; sel = n; hover = null; dirty = true; card.hidden = !n; sync(); if (!n) { if (had && (full || ph())) apply(); return; }
    if (!motion.calm) { n.pulse = 0; nb.get(n).forEach(x => { if (x.k !== 'hub') x.pulse = -.35; }); }
    card.className = 'card ' + (n.g ? 'g-' + n.g : ''); card.style.setProperty('--c', n.g ? TOPICS[n.g][1] : '#0b2226'); card.innerHTML = '';
    const add = (tag, text, to = card, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; to.append(e); return e; }, shut = add('button', '×', card, 'shut'); shut.setAttribute('aria-label', 'Close details'); shut.onclick = () => { choose(null); $('#lucky').focus({ preventScroll: true }); };
    add('h3', n.t); const kin = [...nb.get(n)].filter(x => x.k !== 'hub');
    if (n.k === 'idea') add('p', 'An idea from my notes.'); else { add('p', [{ paper: 'Paper', repo: 'Repository', data: 'Dataset' }[n.k], n.a, n.year].filter(Boolean).join(', ')); if (n.d) add('p', n.d); add('p', `${TOPICS[n.g][0]}. ${n.s === 'notes' ? 'I kept notes on this one.' : 'On my reading shelf, not yet written up.'}`); }
    if (kin.length) { add('h4', n.k === 'idea' ? 'Where it comes from' : 'Connected to'); const u = add('ul'); kin.forEach(x => { const b = add('button', x.short, add('li', '', u)); b.style.setProperty('--c', x.g ? TOPICS[x.g][1] : '#4b777a'); b.title = x.t; b.onclick = () => { choose(x); card.querySelector('.shut')?.focus({ preventScroll: true }); }; b.onpointerenter = b.onfocus = () => over(x); b.onpointerleave = b.onblur = () => over(null); }); }
    if (n.k !== 'idea') { const a = add('a', n.k === 'paper' ? 'Read the paper' : n.k === 'repo' ? 'Open on GitHub' : 'Open the dataset', card, 'go'); a.href = n.u; const l = items.get(n.id); if (l) { l.classList.add('on'); if (scroll) list.scrollTo({ top: l.offsetTop - list.offsetTop - 60, behavior: motion.calm ? 'auto' : 'smooth' }); } }
    card.scrollTop = 0; fly(toward(n), 1000);
  }

  // ---------- phones: map or list, and a way back ----------
  const up = $('#up'), modes = $$('.mode button'), mode = v => { lib.classList.toggle('list', v === 'list'); modes.forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); dirty = true; };
  modes.forEach(b => b.onclick = () => { if (sel) choose(null); mode(b.dataset.v); });
  function sync() { up.hidden = !ph() || (open() && !sel); up.textContent = sel && topic ? 'Back' : 'All topics'; }
  up.onclick = () => { if (sel && topic) return choose(null); if (sel) { items.get(sel.id)?.classList.remove('on'); sel = null; card.hidden = true; } topic = kind = null; term = $('#q').value = ''; apply(); };

  // ---------- search and filters ----------
  function apply(move = true) {
    const ws = term.toLowerCase().split(/\s+/).filter(Boolean); hits = new Set(nodes.filter(n => (!topic || n.g === topic) && (!kind || n.k === kind) && ws.every(w => n.text.includes(w)))); items.forEach((l, id) => { l.hidden = !hits.has(by.get(id)); });
    $('#lib-count').textContent = hits.size === nodes.length ? `${nodes.length} references` : `${hits.size} of ${nodes.length}`; if (sel && sel.k !== 'idea' && !hits.has(sel)) { items.get(sel.id)?.classList.remove('on'); sel = null; card.hidden = true; } if (!open() && !motion.calm) hits.forEach(n => { n.pulse = -n.seed * .5; }); dirty = true;
    $$('.chips button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === topic || b.dataset.k === kind)); list.scrollTop = 0; sync(); if (move && !sel) fly(open() || !hits.size || hits.size > 90 ? home() : frame([...hits, ...(topic ? [by.get('h:' + topic)] : [])], W < 560 ? 78 : 130));
  }
  function setTopic(k) { if (sel) { items.get(sel.id)?.classList.remove('on'); sel = null; card.hidden = true; } topic = k; apply(); }
  const chips = $('.chips'), kinds = $('.kinds'); keys.forEach(k => { const b = document.createElement('button'); b.dataset.t = k; b.className = 'g-' + k; b.append(document.createElement('i'), TOPICS[k][0]); b.onclick = () => setTopic(topic === k ? null : k); chips.append(b); });
  Object.entries(KINDS).forEach(([k, l]) => { const b = document.createElement('button'); b.dataset.k = k; b.textContent = l; b.onclick = () => { kind = kind === k ? null : k; apply(); }; kinds.append(b); }); apply(false);
  let wait = 0; $('#q').addEventListener('input', e => { term = e.target.value; apply(false); clearTimeout(wait); wait = setTimeout(() => apply(), 260); });
  $$('.zoom button[data-z]').forEach(b => b.onclick = () => { if (+b.dataset.z) return (motion.calm ? C : C.transition().duration(350)).call(zoom.scaleBy, +b.dataset.z); topic = kind = null; term = $('#q').value = ''; setTopic(null); });
  $('#lucky').onclick = () => { const pool = [...hits].filter(n => n !== sel && nb.get(n).size > 1), n = pool[Math.floor(Math.random() * pool.length)] || [...hits][0]; if (n) choose(n); };
  items.forEach((l, id) => { const n = by.get(id), show = () => over(n); l.addEventListener('pointerenter', show); l.addEventListener('focusin', show); l.addEventListener('pointerleave', () => over(null)); l.addEventListener('focusout', () => over(null)); l.addEventListener('click', e => { if (!e.target.closest('a')) { mode('map'); choose(n, false); } }); });

  // ---------- full screen ----------
  const fb = $('#wide'), rest = () => [...$$('main > section:not(#library)'), ...$$('.library > :not(.lib)'), ...$$('.gauge, .still, .skip')], native = () => document.fullscreenElement === lib;
  function wide(v) { if (v === full) return; full = v; lib.classList.toggle('full', v); document.documentElement.classList.toggle('locked', v); rest().forEach(e => { e.inert = v; }); fb.textContent = v ? (ph() ? 'Close' : 'Leave full screen') : 'Full screen'; fb.setAttribute('aria-pressed', v); if (!v) { if (native()) document.exitFullscreen(); lib.scrollIntoView({ behavior: 'instant', block: 'start' }); } dirty = true; }
  fb.onclick = () => { if (full) return wide(false); wide(true); lib.requestFullscreen?.().catch(() => {}); }; document.addEventListener('fullscreenchange', () => { if (!native()) wide(false); });
  lib.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (sel) choose(null); else if (full) wide(false); });

  const focus = id => { const n = by.get(id); if (!n) return; mode('map'); clock = Math.max(clock, 9); started = true; term = $('#q').value = ''; topic = kind = null; apply(false); choose(n); };
  addEventListener('ref', e => focus(e.detail)); if (window.__ref) focus(window.__ref);
  window.__lib = { nodes, gpu: !!gpu, get sel() { return sel; }, at: id => [by.get(id).sx, by.get(id).sy], get clock() { return clock; } };
}

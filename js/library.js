// The reference library: D3 force graph on canvas, kept in step with the real HTML list beside it.
const d3 = window.d3, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const TOPICS = { harness: ['Harness', '#ffcf4a'], self: ['Self-improvement', '#ff6fb2'], memory: ['Memory', '#4fd8c8'], retrieval: ['Retrieval and graphs', '#8fb8ff'], worlds: ['Simulated worlds', '#9be564'], causal: ['Causality and signals', '#ff8a5c'], tools: ['Tools and runtimes', '#d8d0bd'] };
const KINDS = { paper: 'Papers', repo: 'Code', data: 'Datasets' };

export async function library(motion) {
  const R = await (await fetch(new URL('../references/references.json', import.meta.url))).json();
  const cv = $('#graph'), box = cv.parentElement, g = cv.getContext('2d'), card = $('#card'), list = $('.lib-list'), items = new Map($$('#refs li').map(l => [l.dataset.id, l]));
  const keys = Object.keys(TOPICS), nodes = R.nodes.map(n => ({ ...n, r: n.k === 'paper' ? 5.5 : 5 })), ideas = R.concepts.map(c => ({ ...c, k: 'idea', r: 7 })), hubs = keys.map((k, i) => ({ id: 'h:' + k, k: 'hub', g: k, t: TOPICS[k][0], r: 15 }));
  const all = [...hubs, ...ideas, ...nodes], by = new Map(all.map(n => [n.id, n])), links = [...nodes.map(n => ({ source: n.id, target: 'h:' + n.g, w: 'topic' })), ...R.links.map(([a, b, w]) => ({ source: a, target: b, w }))];
  all.forEach((n, i) => { n.text = [n.t, n.a, n.d, n.y, n.id, n.g && TOPICS[n.g][0]].filter(Boolean).join(' ').toLowerCase(); const j = keys.indexOf(n.g), a = j < 0 ? i : j / 7 * Math.PI * 2, r = j < 0 ? 60 : n.k === 'hub' ? 250 : 260 + (i * 53 % 90); n.x = Math.cos(a + (n.k === 'hub' ? 0 : (i % 11 - 5) * .06)) * r * 1.25; n.y = Math.sin(a + (n.k === 'hub' ? 0 : (i % 7 - 3) * .06)) * r; n.y0 = n.y; });
  nodes.forEach((n, i) => { n.year = R.nodes[i].y; });
  const sim = d3.forceSimulation(all).force('link', d3.forceLink(links).id(d => d.id).distance(l => l.w === 'topic' ? 62 : l.w === 'code' ? 26 : 90).strength(l => l.w === 'topic' ? .32 : l.w === 'code' ? .5 : .045)).force('charge', d3.forceManyBody().strength(d => d.k === 'hub' ? -520 : d.k === 'idea' ? -110 : -46).distanceMax(420)).force('x', d3.forceX().strength(.028)).force('y', d3.forceY().strength(.05)).force('hit', d3.forceCollide(d => d.r + 3.5)).alphaDecay(.03).stop();
  sim.tick(170);
  const nb = new Map(all.map(n => [n, new Set()])); links.forEach(l => { nb.get(l.source).add(l.target); nb.get(l.target).add(l.source); });
  let W = 0, H = 0, T = d3.zoomIdentity, hover = null, sel = null, topic = null, kind = null, term = '', hits = new Set(nodes), vis = false, dirty = true, t = 0;
  const ok = n => n.k === 'hub' ? !topic || n.g === topic : n.k === 'idea' ? [...nb.get(n)].some(x => hits.has(x)) && !(topic || kind || term) : hits.has(n);

  function draw() {
    const D = Math.min(devicePixelRatio, 1.75); g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H); g.translate(T.x, T.y); g.scale(T.k, T.k);
    const f = hover || sel, near = f && nb.get(f), lit = n => f ? n === f || near.has(n) : ok(n);
    for (const l of links) { const on = f ? l.source === f || l.target === f : ok(l.source) && ok(l.target); const c = TOPICS[l.source.g || l.target.g]?.[1] || '#fff'; g.globalAlpha = on ? (f ? .85 : l.w === 'topic' ? .2 : .55) : .035; g.strokeStyle = l.w === 'idea' ? '#eefaf0' : c; g.lineWidth = (l.w === 'code' ? 2 : 1) / Math.sqrt(T.k); g.setLineDash(l.w === 'idea' ? [3, 4] : []); const mx = (l.source.x + l.target.x) / 2, my = (l.source.y + l.target.y) / 2, k = l.w === 'topic' ? .1 : .16; g.beginPath(); g.moveTo(l.source.x, l.source.y); g.quadraticCurveTo(mx - (l.target.y - l.source.y) * k, my + (l.target.x - l.source.x) * k, l.target.x, l.target.y); g.stroke();
      if (f && on && !motion.calm) { const u = (t * .5) % 1, a = f === l.source ? u : 1 - u, cx = mx - (l.target.y - l.source.y) * k, cy = my + (l.target.x - l.source.x) * k, b = 1 - a; g.fillStyle = '#fff'; g.globalAlpha = 1; g.beginPath(); g.arc(b * b * l.source.x + 2 * b * a * cx + a * a * l.target.x, b * b * l.source.y + 2 * b * a * cy + a * a * l.target.y, 1.8, 0, 7); g.fill(); } }
    g.setLineDash([]);
    for (const n of all) { const on = lit(n), c = n.g ? TOPICS[n.g][1] : '#eefaf0', r = n.r * (n === f ? 1.5 : 1); g.globalAlpha = on ? 1 : .13; g.beginPath(); if (n.k === 'repo') g.rect(n.x - r, n.y - r, r * 2, r * 2); else if (n.k === 'data') { g.moveTo(n.x, n.y - r * 1.4); g.lineTo(n.x + r * 1.3, n.y + r); g.lineTo(n.x - r * 1.3, n.y + r); g.closePath(); } else g.arc(n.x, n.y, r, 0, 7); if (n.k === 'idea') { g.strokeStyle = c; g.lineWidth = 2; g.fillStyle = '#03151d'; g.fill(); g.stroke(); } else { g.fillStyle = c; g.fill(); } if (n === sel) { g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke(); } }
    g.textAlign = 'center'; g.lineJoin = 'round';
    const label = (n, size, w, dy) => { g.font = `${w} ${size / T.k}px Archivo,sans-serif`; let s = n.t; if (n.k !== 'hub' && s.length > 46) s = s.slice(0, 44).trimEnd() + '…'; g.lineWidth = 5 / T.k; g.strokeStyle = '#03151d'; g.strokeText(s, n.x, n.y + dy); g.fillStyle = '#eefaf0'; g.fillText(s, n.x, n.y + dy); };
    for (const n of ideas) if (lit(n) && (T.k > .95 || f)) { g.globalAlpha = .9; label(n, 11.5, 500, -12); }
    if (T.k > 2.1 && !f) for (const n of nodes) if (ok(n)) { g.globalAlpha = .9; label(n, 11, 500, -9); }
    for (const n of hubs) if (lit(n) || !f && ok(n)) { g.globalAlpha = 1; label(n, innerWidth < 701 ? 13 : 16, 800, n.g === 'tools' || n.g === 'memory' ? 34 : -23); }
    if (f && f.k !== 'hub') { g.globalAlpha = 1; label(f, 14, 750, -15); if (near.size < 9) near.forEach(n => n.k !== 'hub' && label(n, 11.5, 550, -11)); }
    g.globalAlpha = 1;
  }
  const loop = d3.timer(e => { if (!vis) return; t = e / 1000; if (sim.alpha() > .012) { sim.tick(); dirty = true; } if (dirty || (hover || sel) && !motion.calm) { dirty = false; draw(); } });
  new IntersectionObserver(e => { vis = e[0].isIntersecting; dirty = true; }).observe(cv);
  const home = () => { const x = d3.extent(all, d => d.x), y = d3.extent(all, d => d.y), pad = innerWidth > 1000 ? 44 : 0, k = Math.min((W - pad * 2) / (x[1] - x[0] + (W < 500 ? 230 : 110)), H / (y[1] - y[0] + 90)); return d3.zoomIdentity.translate(W / 2 + pad, H / 2).scale(k).translate(-(x[0] + x[1]) / 2, -(y[0] + y[1]) / 2); };
  const zoom = d3.zoom().scaleExtent([.25, 6]).filter(e => e.type === 'wheel' ? e.ctrlKey || e.metaKey : e.type.startsWith('touch') ? e.touches.length > 1 : !e.button).on('zoom', e => { T = e.transform; dirty = true; });
  const C = d3.select(cv), fly = tr => (motion.calm ? C : C.transition().duration(750)).call(zoom.transform, tr);
  new ResizeObserver(() => { W = box.clientWidth; H = box.clientHeight; const D = Math.min(devicePixelRatio, 1.75); cv.width = W * D; cv.height = H * D; C.call(zoom.transform, home()); }).observe(box);
  const pick = (x, y) => { const [a, b] = T.invert([x, y]); let best = null, m = 16 / T.k; for (const n of all) { if (!ok(n)) continue; const d = Math.hypot(n.x - a, n.y - b) - n.r * .6; if (d < m) { m = d; best = n; } } return best; };
  C.call(d3.drag().container(cv).filter(e => !e.button && !e.touches).subject(e => pick(e.x, e.y)).on('start', e => { if (!motion.calm) sim.alpha(.3); e.subject.fx = e.subject.x; e.subject.fy = e.subject.y; e.subject.moved = 0; }).on('drag', e => { e.subject.fx += e.dx / T.k; e.subject.fy += e.dy / T.k; e.subject.moved = 1; if (motion.calm) { e.subject.x = e.subject.fx; e.subject.y = e.subject.fy; } else sim.alpha(Math.max(sim.alpha(), .14)); dirty = true; }).on('end', e => { e.subject.fx = e.subject.fy = null; if (!e.subject.moved) choose(e.subject); })).call(zoom).on('dblclick.zoom', null);
  cv.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const n = pick(e.offsetX, e.offsetY); if (n !== hover) { hover = n; cv.classList.toggle('over', !!n); dirty = true; } }); cv.addEventListener('pointerleave', () => { hover = null; dirty = true; });
  cv.addEventListener('click', e => { const n = pick(e.offsetX, e.offsetY); if (!n) choose(null); else if (n !== sel) choose(n); });

  function choose(n, scroll = true) {
    if (n?.k === 'hub') { setTopic(topic === n.g ? null : n.g); return; }
    items.get(sel?.id)?.classList.remove('on'); sel = n; hover = null; dirty = true; card.hidden = !n; if (!n) return;
    card.className = 'card ' + (n.g ? 'g-' + n.g : ''); card.style.setProperty('--c', n.g ? TOPICS[n.g][1] : '#0b2226'); card.innerHTML = '';
    const add = (tag, text) => { const e = document.createElement(tag); e.textContent = text; card.append(e); return e; }; add('h3', n.t);
    if (n.k === 'idea') add('p', 'An idea from my notes, connected to: ' + [...nb.get(n)].map(x => x.t.split(':')[0]).join('; ') + '.');
    else { add('p', [{ paper: 'Paper', repo: 'Repository', data: 'Dataset' }[n.k], n.a, n.year].filter(Boolean).join(', ')); if (n.d) add('p', n.d); add('p', n.s === 'notes' ? 'I kept notes on this one.' : 'On my reading shelf, not yet written up.'); const a = document.createElement('a'); a.href = n.u; a.textContent = n.k === 'paper' ? 'Read the paper' : n.k === 'repo' ? 'Open on GitHub' : 'Open the dataset'; card.append(a); const l = items.get(n.id); if (l) { l.classList.add('on'); if (scroll) list.scrollTo({ top: l.offsetTop - list.offsetTop - 60, behavior: motion.calm ? 'auto' : 'smooth' }); } }
  }
  function apply() {
    const ws = term.toLowerCase().split(/\s+/).filter(Boolean); hits = new Set(nodes.filter(n => (!topic || n.g === topic) && (!kind || n.k === kind) && ws.every(w => n.text.includes(w)))); items.forEach((l, id) => { l.hidden = !hits.has(by.get(id)); }); $('#lib-count').textContent = hits.size === nodes.length ? `${nodes.length} references` : `${hits.size} of ${nodes.length}`; if (sel && sel.k !== 'idea' && !hits.has(sel)) choose(null); dirty = true;
    $$('.chips button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === topic || b.dataset.k === kind)); list.scrollTop = 0;
  }
  function setTopic(k) { topic = k; apply(); if (!k) return fly(home()); const h = by.get('h:' + k), m = [...nb.get(h)], cx = d3.mean(m, d => d.x), cy = d3.mean(m, d => d.y); fly(d3.zoomIdentity.translate(W / 2, H / 2).scale(Math.min(2, home().k * 2)).translate(-cx, -cy)); }
  const chips = $('.chips'), kinds = $('.kinds'); keys.forEach(k => { const b = document.createElement('button'); b.dataset.t = k; b.className = 'g-' + k; b.append(document.createElement('i'), TOPICS[k][0]); b.onclick = () => setTopic(topic === k ? null : k); chips.append(b); });
  Object.entries(KINDS).forEach(([k, l]) => { const b = document.createElement('button'); b.dataset.k = k; b.textContent = l; b.onclick = () => { kind = kind === k ? null : k; apply(); }; kinds.append(b); }); apply();
  $('#q').addEventListener('input', e => { term = e.target.value; apply(); });
  $$('.zoom button').forEach(b => b.onclick = () => +b.dataset.z ? (motion.calm ? C : C.transition().duration(300)).call(zoom.scaleBy, +b.dataset.z) : fly(home()));
  items.forEach((l, id) => { const show = () => { hover = by.get(id); dirty = true; }; l.addEventListener('pointerenter', show); l.addEventListener('focusin', show); l.addEventListener('pointerleave', () => { hover = null; dirty = true; }); l.addEventListener('focusout', () => { hover = null; dirty = true; }); l.addEventListener('click', e => { if (!e.target.closest('a')) choose(by.get(id), false); }); });
  const focus = id => { const n = by.get(id); if (!n) return; term = $('#q').value = ''; topic = kind = null; apply(); choose(n); fly(d3.zoomIdentity.translate(W / 2, H / 2).scale(Math.min(1.7, home().k * 2.1)).translate(-n.x, -n.y)); };
  addEventListener('ref', e => focus(e.detail)); if (window.__ref) focus(window.__ref);
  window.__lib = { nodes, get sel() { return sel; }, at: id => T.apply([by.get(id).x, by.get(id).y]) };
}

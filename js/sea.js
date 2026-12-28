// The sea: one fixed canvas behind the page.
// WebGPU when available (compute-shader swarm), WebGL2 otherwise (same shaders, transform feedback),
// and if neither starts, the page keeps its static SVG sea.
import * as T from '../vendor/three-sea.min.js';
import { buildWorks } from './works.js';

const {
  Fn, uniform, float, vec2, vec3, vec4, color, mix, smoothstep, sin, cos, abs, fract, length,
  max, clamp, uv, varying, instanceIndex, instancedArray, hash, positionLocal, normalLocal,
  mx_noise_float, select, dot, cameraPosition
} = T;

// Wave set shared by the shader and the ship: [dirX, dirZ, frequency, amplitude, speed]
const WAVES = [[.86, .5, .33, .42, .9], [-.42, .9, .56, .23, 1.25], [.2, -.98, .95, .12, 1.7], [.97, -.2, 1.7, .05, 2.4]];
export const waveHeight = (x, z, t) => WAVES.reduce((h, [a, b, f, m, s]) => h + Math.sin((x * a + z * b) * f + t * s) * m, 0);
const ease = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

// ---------- formations, all in camera space (camera at origin, looking down -z) ----------
function whale(n, r) {
  const a = new Float32Array(n * 4);
  // body along x: head at +5.6, tail at -6.4
  const top = u => Math.pow(Math.sin(Math.PI * Math.pow(u, .74)), .84) * (1 - .1 * u);
  for (let i = 0; i < n; i++) {
    const k = r(); let x, y, z, w = 0;
    if (k < .7) {
      let u; do u = r(); while (r() > (.14 + top(u)) / 1.1);
      const rad = .13 + 1.68 * top(u);
      const th = r() * Math.PI * 2; x = 5.6 - 12 * u;
      const cy = Math.sin(th), belly = cy < 0 ? 1.12 - .35 * u : .6 + .34 * Math.min(1, u * 3.2);
      y = cy * rad * belly + .25 * u; z = Math.cos(th) * rad * .88;
      if (cy < -.1 && u < .52) { const g = Math.round(th * 9) / 9; if (r() < .72) { y = Math.sin(g) * rad * belly + .25 * u; z = Math.cos(g) * rad * .88; w = 1; } }
    } else if (k < .86) { // long pectoral fins
      const s = r() < .5 ? -1 : 1, v = Math.pow(r(), .8), c = (r() - .5) * (1.25 - .85 * v) * (v < .08 ? .7 : 1);
      x = 2.1 - v * 2.3 + c; y = -1 - v * 1.7 + Math.sin(v * 3) * .25; z = s * (1.2 + v * 3.6); w = r() < .4 ? 1 : 0;
    } else if (k < .97) { // tail flukes
      const s = r() < .5 ? -1 : 1, v = r(), c = r();
      x = -5.9 - Math.pow(v, 1.6) * 1.5 - c * (1.25 * (1 - v * v) + .06) + (v < .12 ? (.12 - v) * 4 * c : 0); y = .3 + v * .3; z = s * v * 2.9;
    } else { // dorsal fin
      const v = r(); x = -1.9 - v * .8 - r() * (1 - v) * 1.2; y = 1.35 + v * .62; z = (r() - .5) * .12;
    }
    a.set([x, y, z, w], i * 4);
  }
  return a;
}
function lanes(n, r) { // scattered cargo that sorts itself into three layers, then one stream
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) a.set([r() * 34 - 17, Math.floor(r() * 3), r() * 2 - 1, r() * 2 - 1], i * 4);
  return a;
}
function rings(n, r) { // two linked loops: a small fast one through a large slow one
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const inner = r() < .42, th = r() * Math.PI * 2, ph = r() * Math.PI * 2;
    const R = inner ? 2.1 : 4.2, q = (inner ? .3 : .42) * Math.sqrt(r()), strand = Math.floor(r() * 5) / 5 * Math.PI * 2 + th * 3;
    const pr = r() < .75 ? strand : ph;
    a.set([R + Math.cos(pr) * q, Math.sin(pr) * q, th, inner ? 1 : 0], i * 4);
  }
  return a;
}
function globe(n, r) {
  const a = new Float32Array(n * 4), hubs = [];
  for (let i = 0; i < 64; i++) { const y = 1 - 2 * (i + .5) / 64, p = i * 2.39996, q = Math.sqrt(1 - y * y); hubs.push([Math.cos(p) * q, y, Math.sin(p) * q]); }
  const pairs = [];
  hubs.forEach((h, i) => hubs.map((g, j) => [Math.hypot(h[0] - g[0], h[1] - g[1], h[2] - g[2]), j]).sort((x, y) => x[0] - y[0]).slice(1, 5).forEach(([, j]) => pairs.push([i, j])));
  for (let i = 0; i < n; i++) {
    let p, w = 0;
    if (r() < .3) { const h = hubs[Math.floor(r() * 64)], s = .05 + .05 * r(); p = h.map(c => c + (r() - .5) * s * 2); w = 1; }
    else { const [i0, j0] = pairs[Math.floor(r() * pairs.length)], t = r(); p = hubs[i0].map((c, k) => c + (hubs[j0][k] - c) * t); const l = Math.hypot(...p); p = p.map(c => c / l * (1 + .05 * Math.sin(t * Math.PI))); }
    a.set([p[0] * 5, p[1] * 5, p[2] * 5, w], i * 4);
  }
  return a;
}
const ground = (x, z) => Math.sin(x * .22 + 1) * 1.1 + Math.cos(z * .28 + x * .1) * 1.2 + Math.sin(x * .55 - z * .4) * .45 + 2.6 * Math.exp(-((x - 7) ** 2 + (z + 24) ** 2) / 40) + 1.6 * Math.exp(-((x + 10) ** 2 + (z + 18) ** 2) / 22);
function seabed(n, r) { // particles settle on the isobaths of a sea floor
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    let x, z, h, k = 0;
    do { x = r() * 52 - 26; z = -5 - r() * 36; h = ground(x, z); k++; } while (Math.abs(((h * 2.6) % 1 + 1) % 1 - .5) > .07 && k < 24);
    a.set([x, h - 5.4, z, Math.round(h * 2.6) % 4 === 0 ? 1 : 0], i * 4);
  }
  return a;
}

function buildShip() {
  const g = new T.Group();
  const lit = (hex, dark) => { const m = new T.MeshBasicNodeMaterial({ side: T.DoubleSide }); const n = varying(normalLocal); m.colorNode = mix(color(dark), color(hex), smoothstep(-.35, .75, n.x.mul(.55).add(n.y.mul(.6)).add(n.z.mul(.45)))); return m; };
  const s = new T.Shape(); s.moveTo(-1.5, .55); s.quadraticCurveTo(-1.35, -.35, -.6, -.42); s.lineTo(.7, -.42); s.quadraticCurveTo(1.5, -.3, 2, .72); s.lineTo(1.2, .48); s.lineTo(-.9, .42); s.closePath();
  const hullG = new T.ExtrudeGeometry(s, { depth: .5, bevelEnabled: true, bevelThickness: .2, bevelSize: .1, bevelSegments: 3, steps: 6, curveSegments: 14 });
  hullG.translate(0, 0, -.25);
  const p = hullG.attributes.position; // pinch bow and keel
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, p.getZ(i) * (1 - .86 * ease(.5, 2, x)) * (.5 + .5 * ease(-.5, .4, y))); }
  hullG.computeVertexNormals();
  g.add(new T.Mesh(hullG, lit('#b3273f', '#4d1026')));
  const mast = (x, h) => { const m = new T.Mesh(new T.CylinderGeometry(.03, .045, h, 6), lit('#3a2a20', '#1a1210')); m.position.set(x, .4 + h / 2, 0); g.add(m); };
  mast(-.15, 3); mast(.95, 2.1);
  const sail = (x, y, w, h, hex, dark, bulge) => { const q = new T.PlaneGeometry(w, h, 10, 10), a = q.attributes.position; for (let i = 0; i < a.count; i++) { const u = a.getX(i) / w * 2, v = a.getY(i) / h * 2; a.setX(i, a.getX(i) * (1 - .16 * v)); a.setZ(i, (1 - u * u) * (1 - v * v * .7) * bulge); } q.rotateY(Math.PI / 2); q.computeVertexNormals(); const m = new T.Mesh(q, lit(hex, dark)); m.position.set(x, y, 0); g.add(m); };
  sail(-.12, 1.45, 1.7, 1.15, '#fff6dc', '#d9a65a', .42); sail(-.12, 2.6, 1.2, .85, '#fff6dc', '#d9a65a', .3); sail(.98, 1.35, 1.25, .95, '#ffe39a', '#d98a3a', .34);
  const f = new T.Mesh(new T.PlaneGeometry(.5, .2), lit('#d6177f', '#8d0d57')); f.position.set(-.42, 3.32, 0); g.add(f);
  return g;
}

export async function startSea(canvas, { reduced = false, forceWebGL = false, onDepth = () => {} } = {}) {
  const small = Math.min(innerWidth, innerHeight) < 600;
  const renderer = new T.WebGPURenderer({ canvas, alpha: true, antialias: true, forceWebGL, powerPreference: 'high-performance' });
  await renderer.init();
  const gpu = !!renderer.backend.isWebGPUBackend;
  const N = gpu ? (small ? 20000 : 96000) : (small ? 9000 : 34000);
  let dpr = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.35);
  renderer.setClearColor(0x000000, 0);

  const scene = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, .05, 420);
  scene.add(cam);
  const uT = uniform(0), uDepth = uniform(0), uFade = uniform(0), uQuiet = uniform(1);

  // ---------- surface ----------
  const seaG = new T.PlaneGeometry(1, 1, small ? 130 : 230, small ? 130 : 210); seaG.rotateX(-Math.PI / 2);
  { // denser near the camera
    const p = seaG.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) * 2, z = p.getZ(i) * 2, d = (z + 1) / 2; const far = 1 - d; const Z = 14 - 280 * Math.pow(far, 2.6) - 12 * far; p.setXYZ(i, x * (20 + 210 * Math.pow(far, 1.8)), 0, Z); }
    seaG.computeBoundingSphere();
  }
  const wave = Fn(([p]) => { const h = float(0).toVar(); for (const [a, b, f, m, s] of WAVES) h.addAssign(sin(p.x.mul(a).add(p.y.mul(b)).mul(f).add(uT.mul(s))).mul(m)); return h; });
  const slope = Fn(([p]) => { const g = vec2(0).toVar(); for (const [a, b, f, m, s] of WAVES) g.addAssign(vec2(a, b).mul(cos(p.x.mul(a).add(p.y.mul(b)).mul(f).add(uT.mul(s))).mul(m * f))); return g; });
  const seaM = new T.MeshBasicNodeMaterial({ side: T.DoubleSide, transparent: true });
  seaM.positionNode = positionLocal.add(vec3(0, wave(positionLocal.xz), 0));
  const P = varying(positionLocal.xz), H = wave(P), G = slope(P);
  const above = Fn(() => {
    const rel = P.sub(cameraPosition.xz), dist = length(rel), near = smoothstep(70, 6, dist);
    const n = mx_noise_float(vec3(P.mul(vec2(.8, 1.5)), uT.mul(.35)));
    const lvl = H.add(n.mul(.22));
    let c = mix(color('#063c4a'), color('#0f7f88'), smoothstep(-.7, .35, lvl));
    c = mix(c, color('#5cc3b4'), smoothstep(.3, .72, lvl));
    // isobath lines
    const iso = abs(fract(lvl.mul(4.2)).sub(.5)).mul(2);
    c = mix(c, color('#c9f0dd'), smoothstep(.9, .985, iso).mul(near).mul(.62));
    // foam on the crests
    const f = mx_noise_float(vec3(P.mul(vec2(2.2, 3.4)), uT.mul(.5)));
    c = mix(c, color('#fff8e4'), smoothstep(.55, .62, lvl.add(f.mul(.34))).mul(near));
    // the sun's road, broken by the swell
    const lane = smoothstep(.34, .02, abs(rel.x.div(max(rel.y.negate(), 1)).sub(.27)).add(f.mul(.06)));
    const glint = smoothstep(.02, .14, G.y.add(f.mul(.2))).mul(smoothstep(3, 22, dist));
    c = mix(c, mix(color('#ff5a4d'), color('#ffd76a'), smoothstep(10, 120, dist)), lane.mul(glint).mul(.92));
    return mix(c, color('#e9a55c'), smoothstep(60, 270, dist).mul(.72));
  });
  const below = Fn(() => {
    const rel = P.sub(cameraPosition.xz), dist = length(rel);
    const n = mx_noise_float(vec3(P.mul(1.5).add(G.mul(2.2)), uT.mul(.5))), n2 = mx_noise_float(vec3(P.mul(.7).sub(G), uT.mul(.3)));
    const web = smoothstep(.09, .0, abs(n)).mul(smoothstep(-.25, .35, n2));
    const c = mix(color('#0d7f8a'), color('#d9ffe9'), web.mul(.85).add(H.mul(.25)));
    return vec4(c, smoothstep(46, 3, dist).mul(uFade));
  });
  const under = uniform(0);
  seaM.colorNode = select(under.greaterThan(.5), below().rgb, above());
  seaM.opacityNode = select(under.greaterThan(.5), below().a, float(1));
  const sea = new T.Mesh(seaG, seaM); sea.frustumCulled = false; scene.add(sea);
  const ship = buildShip(); ship.scale.setScalar(small ? .62 : .82); scene.add(ship);

  // ---------- swarm ----------
  const r = rng(20261), W = [0, 1, 2, 3, 4].map(() => uniform(0));
  const shapes = [whale, lanes, rings, globe, seabed].map(f => f(N, r));
  // WebGL2 transform feedback can hold only four buffers, so there the formations share one and take turns.
  const shared = gpu ? null : instancedArray(shapes[0].slice(), 'vec4'), tg = shapes.map(a => shared || instancedArray(a, 'vec4')); let loaded = 0;
  const start = new Float32Array(N * 3); for (let i = 0; i < N * 3; i += 3) { start[i] = r() * 40 - 20; start[i + 1] = r() * 22 - 11; start[i + 2] = -4 - r() * 26; }
  const pos = instancedArray(start, 'vec3'), vel = instancedArray(N, 'vec3');
  const dt = uniform(.016), rayD = uniform(new T.Vector3(0, 0, -1)), push = uniform(0), snap = uniform(0), off = uniform(new T.Vector3()), scl = uniform(1);
  const step = Fn(() => {
    const p = pos.element(instanceIndex), v = vel.element(instanceIndex);
    const h1 = hash(instanceIndex), h2 = hash(instanceIndex.add(7919)), t = uT;
    // whale: the body flexes in a travelling wave that grows toward the tail
    const a = tg[0].element(instanceIndex), tail = smoothstep(3, -7, a.x);
    const wy = a.y.add(sin(a.x.mul(.42).add(t.mul(1.35))).mul(tail.mul(.8).add(.05)));
    const flap = sin(t.mul(.9)).mul(abs(a.z).sub(1.2).max(0)).mul(select(a.x.greaterThan(-4), float(.26), float(0)));
    const y0 = wy.add(flap), roll = float(.42), wq = vec3(a.x, y0.mul(cos(roll)).add(a.z.mul(sin(roll)).negate()), a.z.mul(cos(roll)).add(y0.mul(sin(roll)))), ca = cos(float(-.5)), sa = sin(float(-.5));
    const q0 = vec3(wq.x.mul(ca).add(wq.z.mul(sa)), wq.y.add(a.x.mul(.12)), wq.z.mul(ca).sub(wq.x.mul(sa))).mul(scl.mul(.78)).add(vec3(1.9, sin(t.mul(.4)).mul(.35), -15.5));
    // lanes: left side is unsorted, right side has converged
    const b = tg[1].element(instanceIndex), bx = fract(b.x.add(17).div(34).add(t.mul(h1.mul(.012).add(.022)))).mul(34).sub(17);
    const order = smoothstep(-9, 0, bx), gate = smoothstep(3, 10, bx), lane = b.y.sub(1).mul(2.5).mul(float(1).sub(gate));
    const q1 = vec3(bx, mix(b.z.mul(5.5), lane.add(b.z.mul(.34).mul(gate.mul(.4).add(.8))), order).add(sin(bx.mul(.5).add(t.mul(.6)).add(b.y)).mul(.25)), b.w.mul(mix(float(4), float(1.3), order)).sub(14)).mul(vec3(scl, scl, 1));
    // rings
    const c = tg[2].element(instanceIndex), th = c.z.add(t.mul(mix(float(.16), float(-.62), c.w)));
    const big = vec3(cos(th).mul(c.x), c.y, sin(th).mul(c.x)), lit = vec3(cos(th).mul(c.x).add(4.2), sin(th).mul(c.x), c.y);
    const e = mix(big, lit, c.w), ti = float(.62), ro = t.mul(.07);
    const e1 = vec3(e.x.mul(cos(ro)).add(e.z.mul(sin(ro))), e.y, e.z.mul(cos(ro)).sub(e.x.mul(sin(ro))));
    const q2 = vec3(e1.x, e1.y.mul(cos(ti)).sub(e1.z.mul(sin(ti))), e1.y.mul(sin(ti)).add(e1.z.mul(cos(ti)))).mul(scl).add(vec3(0, 0, -15));
    // globe
    const d = tg[3].element(instanceIndex), gr = t.mul(.09);
    const q3 = vec3(d.x.mul(cos(gr)).add(d.z.mul(sin(gr))), d.y, d.z.mul(cos(gr)).sub(d.x.mul(sin(gr)))).mul(scl).add(vec3(0, 0, -14));
    const q4 = tg[4].element(instanceIndex).xyz;
    const tot = W[0].add(W[1]).add(W[2]).add(W[3]).add(W[4]);
    const goal = q0.add(off).mul(W[0]).add(q1.add(off).mul(W[1])).add(q2.add(off).mul(W[2])).add(q3.add(off).mul(W[3])).add(q4.mul(W[4])).div(max(tot, .001));
    // free drift: an ABC flow, which is divergence-free, so the plankton never clumps
    const s = p.mul(.32).add(vec3(h1, h2, h1.add(h2)).mul(5)), k = t.mul(.12);
    const flow = vec3(sin(s.z.add(k)).add(cos(s.y.mul(1.1))), sin(s.x.sub(k)).add(cos(s.z.mul(.9))), sin(s.y.add(k)).add(cos(s.x.mul(1.2)))).mul(.55);
    const strays = select(h2.greaterThan(.93), float(.0), float(1)); // a few never join in
    const hold = clamp(tot, 0, 1).mul(strays);
    const acc = goal.sub(p).mul(h1.mul(5).add(3.2)).mul(hold).add(flow.sub(v).mul(mix(float(1.4), float(.25), hold))).sub(v.mul(hold.mul(3.4))).toVar();
    // the pointer parts the water
    const near = rayD.mul(dot(p, rayD)), away = p.sub(near), dd = length(away);
    acc.addAssign(away.div(max(dd, .05)).mul(smoothstep(1.9, 0, dd)).mul(push).mul(46));
    v.addAssign(acc.mul(dt)); p.addAssign(v.mul(dt));
    p.assign(mix(p, mix(p, goal, hold), snap));
    // wrap drifters
    p.assign(select(p.z.greaterThan(-1.5), vec3(p.x, p.y, p.z.sub(26)), p));
    p.assign(select(abs(p.x).greaterThan(28), vec3(p.x.negate().mul(.97), p.y, p.z), p));
    p.assign(select(abs(p.y).greaterThan(16), vec3(p.x, p.y.negate().mul(.97), p.z), p));
  })().compute(N);

  const sm = new T.SpriteNodeMaterial({ transparent: true, depthWrite: false, depthTest: true, blending: T.AdditiveBlending });
  sm.positionNode = pos.toAttribute();
  const h = hash(instanceIndex.add(31)), mark = tg[0].toAttribute().w.mul(W[0]).add(tg[2].toAttribute().w.mul(W[2])).add(tg[3].toAttribute().w.mul(W[3])).add(tg[4].toAttribute().w.mul(W[4])), laneI = tg[1].toAttribute().y;
  let sc = mix(color('#3fd0c4'), color('#d8fff0'), h.mul(h));
  sc = mix(sc, color('#ffcf4a'), clamp(mark, 0, 1).mul(.92));
  sc = mix(sc, mix(color('#ff5fa8'), color('#ffd45e'), laneI.mul(.5)), W[1].mul(select(laneI.equal(1), float(0), float(.95))));
  sc = mix(sc, color('#ff4f9e'), select(h.greaterThan(.965), float(1), float(0)));
  sm.colorNode = sc;
  const sizeH = hash(instanceIndex.add(97));
  sm.scaleNode = sizeH.mul(sizeH).mul(sizeH).mul(.095).add(gpu ? .024 : .034);
  const dq = length(uv().sub(.5)).mul(2);
  sm.opacityNode = smoothstep(1, .15, dq).mul(uFade).mul(uQuiet).mul(gpu ? .36 : .6);
  const swarm = new T.Sprite(sm); swarm.count = N; swarm.frustumCulled = false; swarm.renderOrder = 5; cam.add(swarm);

  // ---------- driving it from the page ----------
  const works = buildWorks(T, cam, { small });
  const S = { acts: null, water: null, dive: 0, form: -1, covered: false, side: 0 }, ptr = { x: 0, y: 0, sx: 0, sy: 0, e: 0 };
  let w = 0, hgt = 0, narrow = false;
  const resize = () => { w = innerWidth; hgt = small ? canvas.clientHeight || innerHeight : innerHeight; narrow = w / hgt < .85; renderer.setPixelRatio(dpr); renderer.setSize(w, hgt, false); cam.aspect = w / hgt; cam.fov = narrow ? 62 : 50; cam.updateProjectionMatrix(); scl.value = narrow ? .5 : Math.min(1, .62 + cam.aspect * .22); };
  resize(); let lastW = innerWidth; addEventListener('resize', () => { if (small && innerWidth === lastW) return; lastW = innerWidth; resize(); dirty = true; });
  addEventListener('pointermove', e => { ptr.x = e.clientX / w * 2 - 1; ptr.y = 1 - e.clientY / hgt * 2; ptr.e = 1; }, { passive: true });
  let t = reduced ? 3 : 0, last = performance.now(), dirty = true, slow = 0, frames = 0, wasUnder = null, shipX = 0, run = true, spare = 3;
  const cur = [0, 0, 0, 0, 0];

  function frame(now) {
    if (!run) return;
    const d = Math.min(.04, (now - last) / 1000); last = now;
    if (document.hidden) return;
    if (!S.covered) spare = 3; else if (spare-- <= 0) return; // a few last frames so no scene is left frozen behind a sheet
    if (S.covered) dirty = true;
    if (reduced && !dirty) return;
    dirty = false;
    if (!reduced) t += d;
    uT.value = t; dt.value = d || .016;
    ptr.sx += (ptr.x - ptr.sx) * .05; ptr.sy += (ptr.y - ptr.sy) * .05; ptr.e *= .96;
    const k = S.dive, depth = 2.35 - 1.1 * ease(0, .5, k) - 7.2 * ease(.42, 1, k);
    cam.position.set(reduced ? 0 : ptr.sx * .35, depth, 9);
    cam.rotation.set((small ? .06 : .105) * (1 - ease(.1, .5, k)) - .03 + (reduced ? 0 : ptr.sy * .02) + .5 * ease(.5, .66, k) * (1 - ease(.8, 1, k)), reduced ? 0 : -ptr.sx * .05, 0);
    const sub = cam.position.y < waveHeight(cam.position.x, cam.position.z, t) - .02;
    under.value = sub ? 1 : 0;
    if (sub !== wasUnder) { wasUnder = sub; onDepth(sub); }
    sea.visible = k < 1 || !sub; ship.visible = sea.visible;
    if (ship.visible) {
      shipX += ((narrow ? .55 : 3.1) + ptr.sx * 1.5 - shipX) * .02;
      const z = -1.5, y = waveHeight(shipX, z, t), dx = waveHeight(shipX + .9, z, t) - waveHeight(shipX - .9, z, t), dz = waveHeight(shipX, z + .5, t) - waveHeight(shipX, z - .5, t);
      ship.position.set(shipX, y + .02, z); ship.rotation.set(dz * .5, .5 + ptr.sx * .15, dx * .42);
    }
    uFade.value = sub ? (reduced ? 1 : Math.min(1, uFade.value + d * 1.6)) : 0;
    swarm.visible = sub;
    if (sub) {
      for (let i = 0; i < 5; i++) { const want = S.form === i && (gpu || loaded === i) ? 1 : 0; cur[i] += (want - cur[i]) * (reduced ? 1 : .09); W[i].value = cur[i]; }
      if (shared && S.form >= 0 && loaded !== S.form && (reduced || cur[loaded] < .06)) { cur.fill(0); shared.value.array.set(shapes[S.form]); shared.value.needsUpdate = true; loaded = S.form; if (reduced) { cur[loaded] = 1; dirty = true; } W.forEach((u, i) => { u.value = cur[i]; }); }
      off.value.set(narrow ? 0 : S.side * 4.6 * Math.min(1.25, cam.aspect / 1.7), narrow ? (S.form === 0 ? 5.2 : -1.8) : 0, 0);
      snap.value = reduced ? 1 : 0; push.value = reduced ? 0 : ptr.e;
      const f = Math.tan(cam.fov * Math.PI / 360); rayD.value.set(ptr.x * f * cam.aspect, ptr.y * f, -1).normalize();
      renderer.compute(step);
    }
    if (S.water) works.water.value.setRGB(S.water[0] / 255, S.water[1] / 255, S.water[2] / 255, T.SRGBColorSpace);
    cam.updateMatrixWorld(true); works.update(sub ? S.acts : null, t, { narrow, w, h: hgt, ptr, still: reduced });
    uQuiet.value += ((works.on ? .3 : small ? .55 : 1) - uQuiet.value) * (reduced ? 1 : .05);
    renderer.render(scene, cam);
    // step the resolution down if the machine cannot keep up
    if (!reduced && ++frames > 90) { slow = d > .024 ? slow + 1 : Math.max(0, slow - .5); if (slow > 45 && dpr > .75) { dpr = Math.max(.75, dpr * .82); slow = 0; frames = 0; resize(); } }
  }
  renderer.setAnimationLoop(frame);
  return {
    gpu, count: N, state: S,
    set(o) { Object.assign(S, o); dirty = true; },
    pause(v) { run = !v; last = performance.now(); },
    still(v) { reduced = v; dirty = true; }
  };
}

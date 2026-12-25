// The game itself: moving, fighting, monsters, loot and drawing each frame.
import { T, buildLevel, creature, person, pose, prop, glow, glowTex } from './art.js';
import { makeFloor, makeHub, OPEN, CELL } from './level.js';
import * as D from './data.js';
import { rnd, irnd, pick, clamp } from './data.js';
import { sfx, setMood, setTension } from './audio.js';

const TAU = Math.PI * 2, hyp = Math.hypot;
const turn = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

export const G = {
  mode: 'title', paused: false, t: 0, save: null, hero: null, S: null, L: null, p: null,
  foes: [], shots: [], tele: [], fires: [], coils: [], drops: [], fx: [], crates: [], chests: [], nums: [], bolts: [], npcs: [],
  input: { x: 0, z: 0, dodge: false, skill: [false, false, false], drink: false }, shake: 0, stop: 0, near: null, ui: null, boss: null,
};

/* ---------- Drawing setup ---------- */

let R, scene, cam, hemi, sun, lamp, pool = [], world, actors, dust, rain, over, ox, W = 0, H = 0, dpr = 1, view = { x: 0, z: 0 }, quality = 1, slow = 0;
const V = new T.Vector3(), O = new T.Object3D(), COL = new T.Color(), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DUST = 260;

export function initView(canvas, overlay) {
  R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.25;
  scene = new T.Scene(); cam = new T.PerspectiveCamera(34, 1, 1, 120);
  hemi = new T.HemisphereLight(0xffffff, 0x20202a, 1); scene.add(hemi);
  sun = new T.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.002; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 14, bottom: -14, near: 1, far: 44 }); scene.add(sun, sun.target);
  lamp = new T.PointLight(0xffe0b0, 26, 15, 1.5); scene.add(lamp);
  for (let i = 0; i < 5; i++) { const l = new T.PointLight(0xffffff, 0, 11, 1.5); l.position.y = -50; scene.add(l); pool.push(l); }
  actors = new T.Group(); scene.add(actors);
  dust = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), DUST); dust.frustumCulled = false; dust.bits = []; dust.instanceMatrix.setUsage(T.DynamicDrawUsage);
  for (let i = 0; i < DUST; i++) { dust.bits.push({ t: 0 }); dust.setColorAt(i, COL.set(0xffffff)); } scene.add(dust);
  const rp = new Float32Array(260 * 6); rain = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(rp, 3)), new T.LineBasicMaterial({ color: 0x9fc0e0, transparent: true, opacity: .3 }));
  rain.frustumCulled = false; rain.drops = Array.from({ length: 260 }, () => ({ x: rnd(-11, 11), y: rnd(0, 13), z: rnd(-14, 14) })); scene.add(rain);
  over = overlay; ox = over.getContext('2d'); resize(); addEventListener('resize', resize);
}
export function resize() {
  const e = R.domElement.parentElement; W = e.clientWidth || innerWidth; H = e.clientHeight || innerHeight; dpr = Math.min(devicePixelRatio || 1, 2);
  R.setPixelRatio(dpr * quality); R.setSize(W, H, false); over.width = W * dpr; over.height = H * dpr; cam.aspect = W / H; cam.updateProjectionMatrix();
}
const toScreen = (x, y, z) => { V.set(x, y, z).project(cam); return { x: (V.x + 1) / 2 * W, y: (1 - V.y) / 2 * H, off: V.z > 1 }; };

function dropTree(o) { o.traverse(m => { if (m.geometry && !m.geometry.keep) m.geometry.dispose(); if (m.isSprite) m.material.dispose(); if (m.material?.map && m.material.transparent && m.material.map !== glowTex) m.material.map.dispose(); }); o.removeFromParent(); }

/* ---------- Starting places ---------- */

function setLevel(L) {
  if (world) dropTree(world);
  for (const l of [G.foes, G.shots, G.tele, G.fires, G.coils, G.drops, G.fx, G.crates, G.chests, G.npcs]) l.length = 0;
  G.nums.length = G.bolts.length = 0; actors.clear(); G.boss = null; G.near = null; setTension(0);
  G.L = L; world = buildLevel(L); scene.add(world);
  const th = D.THEMES[L.theme];
  scene.background = COL.clone().set(th.fog); hemi.color.set(th.amb); hemi.intensity = th.ambI * 1.5; sun.color.set(th.dir); sun.intensity = th.dirI * 2.2; lamp.color.set(L.hub ? 0xbcd2ff : 0xffe2b8);
  rain.visible = !!L.hub; setMood(L.theme);
}
export function toHub() {
  G.mode = 'play'; G.L = null; setLevel(makeHub()); const L = G.L;
  for (const n of L.npcs) { const r = person(n.id); r.root.position.set(n.x, 0, n.z); actors.add(r.root); G.npcs.push({ ...n, r }); }
  G.hero.drinks = Math.max(G.hero.drinks, 3); spawnHero(L.start); G.ui.stock(); G.ui.banner('Mercy Street', '3:13 AM'); save();
}
export function toFloor(d) {
  G.mode = 'play'; const L = makeFloor(d); setLevel(L);
  G.hero.deep = Math.max(G.hero.deep, d);
  for (const c of L.crates) { const m = prop('crate'); m.position.set(c.x, 0, c.z); actors.add(m); G.crates.push({ ...c, m, r: .4, crate: 1 }); }
  for (const c of L.chests) { const m = prop('chest'); m.position.set(c.x, 0, c.z); const g = glow(0xffc21a, 2, .4); g.position.y = .8; m.add(g); actors.add(m); G.chests.push({ ...c, m, g }); }
  spawnHero(L.start); for (const s of L.spawns) addFoe(s.type, s.x, s.z, s);
  const i = L.info; G.ui.banner(i.name, i.place + (i.ot ? ` · Overtime ${i.ot}` : ` · Floor ${i.n}`)); sfx('stairs'); save();
}
function spawnHero(at) {
  const h = G.hero, r = person(h.cls); G.S = D.statsOf(h);
  G.p = { x: at.x, z: at.z, a: 0, r: .42, hp: G.S.hp, cd: [0, 0, 0], dodgeCd: 0, roll: 0, atk: 0, atkDur: 1, combo: 0, walk: 0, buff: 0, whirl: 0, whirlT: 0, drinkCd: 0, heal: 0, rig: r, hurt: 0, dead: 0, fight: 0 };
  const ring = new T.Mesh(ringGeo, addMat(0xffc21a, .4)); ring.position.y = .04; ring.scale.setScalar(.6); r.root.add(ring); actors.add(r.root); view.x = at.x; view.z = at.z; G.L.fill(at.x, at.z); look();
}
export function refresh() { // After gear or skills change.
  const before = G.S; G.S = D.statsOf(G.hero); if (G.p && before) G.p.hp = clamp(G.p.hp * G.S.hp / before.hp, 1, G.S.hp);
}
export function titleScene(cls) {
  G.mode = 'title'; if (!G.L?.hub || G.npcs.length) { setLevel(makeHub()); }
  if (G.p?.rig) G.p.rig.root.removeFromParent();
  const r = person(cls); r.root.position.set(26, 0, 17); actors.add(r.root); G.p = { x: 26, z: 17, a: 0, rig: r, title: 1 }; G.S = null;
}

/* ---------- Saving ---------- */

let lastSave = 0;
export function save() { lastSave = G.t; G.ui.store(); }

/* ---------- Effects ---------- */

let di = 0;
function burst(x, y, z, n, color, pow = 4, size = .12) {
  for (let i = 0; i < n; i++) {
    const b = dust.bits[di = (di + 1) % DUST], a = rnd(TAU), s = rnd(.3, 1) * pow;
    Object.assign(b, { x, y, z, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: rnd(.4, 1.1) * pow, t: rnd(.35, .75), s: size * rnd(.6, 1.4), rot: rnd(6) }); dust.setColorAt(di, COL.set(color));
  }
  dust.instanceColor.needsUpdate = true;
}
const num = (x, z, text, color, big, y = 1.9) => { if (G.nums.length > 40) G.nums.shift(); G.nums.push({ x: x + rnd(-.25, .25), y, z, text, color, big, t: 0 }); };
const bolt = (a, b, color = '#8fe9ff', w = 3) => G.bolts.push({ a, b, color, w, t: .16, seed: Math.random() * 99 });
function addFx(mesh, dur, upd) { actors.add(mesh); G.fx.push({ mesh, t: 0, dur, upd }); }
const ringGeo = new T.RingGeometry(.82, 1, 40), discGeo = new T.CircleGeometry(1, 36), quad = new T.PlaneGeometry(1, 1);
for (const g of [ringGeo, discGeo, quad]) { g.rotateX(-Math.PI / 2); g.keep = true; }
const addMat = (c, o = .8) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
function ripple(x, z, r, color, dur = .4) { const m = new T.Mesh(ringGeo, addMat(color)); m.position.set(x, .12, z); addFx(m, dur, (f, k) => { m.scale.setScalar(.2 + r * Math.sqrt(k)); m.material.opacity = .9 * (1 - k); }); }
function flash(x, y, z, color, size, dur = .22) { const s = glow(color, size, .65); s.position.set(x, y, z); addFx(s, dur, (f, k) => { s.material.opacity = .65 * (1 - k); s.scale.setScalar(size * (1 + k * .5)); }); }
const slashGeo = new T.RingGeometry(1.1, 2.45, 26, 1, 0, 2.3); slashGeo.keep = true; slashGeo.rotateX(-Math.PI / 2);
{ // Fades along the arc and towards the hero, so it reads as a swipe and not a solid shape.
  const q = slashGeo.attributes.position, c = new Float32Array(q.count * 3);
  for (let i = 0; i < q.count; i++) { const a = Math.atan2(-q.getZ(i), q.getX(i)) / 2.3, k = Math.pow(clamp(a, 0, 1), 1.6) * (hyp(q.getX(i), q.getZ(i)) > 1.7 ? 1 : 0); c.fill(k, i * 3, i * 3 + 3); }
  slashGeo.setAttribute('color', new T.BufferAttribute(c, 3));
}
function slash(p, color, flip, k0 = 1) {
  const m = new T.Mesh(slashGeo, addMat(color, .7)); m.material.vertexColors = true; m.position.set(p.x, 1, p.z);
  // The arc starts beside the hero and sweeps across the front.
  addFx(m, .2, (f, k) => { m.position.set(p.x, 1, p.z); m.rotation.y = p.a - Math.PI / 2 - 1.15 + (flip ? 1 : -1) * (.8 - k * 1.6); m.scale.setScalar(k0 * (.85 + k * .2)); m.material.opacity = .65 * (1 - k * k); });
}
const quake = v => { G.shake = Math.max(G.shake, calm ? v * .2 : v); };

/* ---------- Hero ---------- */

function targets(x, z, r, wall = true) { const o = []; for (const f of G.foes) if (!f.dead && f.awake !== -1) { const d = hyp(f.x - x, f.z - z) - f.r; if (d < r && (!wall || G.L.sees(x, z, f.x, f.z))) o.push([d, f]); } return o.sort((a, b) => a[0] - b[0]).map(q => q[1]); }
function smashNear(x, z, r) { for (const c of [...G.crates]) if (hyp(c.x - x, c.z - z) < r + .4) smash(c); }
function smash(c) {
  G.crates.splice(G.crates.indexOf(c), 1); c.m.removeFromParent(); burst(c.x, .6, c.z, 14, 0x8d98a2, 4); sfx('smash');
  const r = Math.random(); if (r < .5) dropCash(c.x, c.z); else if (r < .58) dropDrink(c.x, c.z); else if (r < .64) dropItem(c.x, c.z);
}
function harm(f, mul, o = {}) {
  if (f.dead || f.hp <= 0) return;
  const S = G.S, p = G.p, crit = Math.random() * 100 < S.crit;
  let v = S.dmg * mul * rnd(.87, 1.13) * (crit ? 1 + S.critd / 100 : 1) * (o.skill ? S.skill : 1);
  if (p.buff > 0 && G.hero.cls === 'bouncer') v *= 1.3 + .1 * G.hero.act[2];
  if (f.elite === 'tough') v *= .7; v = Math.max(1, v);
  f.hp -= v; f.flash = .12; f.awake = 1; p.fight = 3;
  num(f.x, f.z, Math.round(v), crit ? '#ffd447' : '#fff', crit, f.high);
  burst(f.x, f.high * .5, f.z, crit ? 7 : 3, f.blood, crit ? 5 : 3); sfx(o.quiet ? '' : crit ? 'crit' : 'hit');
  if (o.kb && !f.boss) { const d = hyp(f.x - p.x, f.z - p.z) || 1, k = o.kb / f.mass; f.kx += (f.x - p.x) / d * k; f.kz += (f.z - p.z) / d * k; }
  if (o.stun) f.stun = Math.max(f.stun, f.boss ? o.stun * .25 : o.stun);
  if (S.leech && o.main) p.hp = Math.min(S.hp, p.hp + S.leech);
  if (crit && o.main) G.stop = Math.max(G.stop, .025);
  if (f.hp <= 0) kill(f);
}
function kill(f) {
  f.dead = 1; f.rig.root.removeFromParent(); f.rig.mat.dispose(); G.hero.kills++; const p = G.p, S = G.S, d = G.L.depth;
  burst(f.x, f.high * .5, f.z, f.boss ? 60 : 13, f.blood, f.boss ? 9 : 5, f.boss ? .2 : .14); flash(f.x, .8, f.z, f.blood, f.boss ? 9 : 2.4); sfx(f.boss ? 'boom' : 'die'); quake(f.boss ? .9 : f.elite ? .3 : .07);
  gainXp(f.xp);
  if (S.onkill) p.hp = Math.min(S.hp, p.hp + S.hp * S.onkill / 100);
  if (S.pow.reset && Math.random() < .12) { p.cd = [0, 0, 0]; num(p.x, p.z, 'Skills ready', '#58f0d8', 0, 2.6); }
  if (S.pow.explode && !G.chain) { G.chain = 1; ripple(f.x, f.z, 2.4, 0xff7a2a); flash(f.x, .8, f.z, 0xff7a2a, 4); for (const q of targets(f.x, f.z, 2.4)) harm(q, .9, { quiet: 1 }); G.chain = 0; }
  if (f.elite === 'volatile') { for (let i = 0; i < 8; i++) shoot(f.x, f.z, i / 8 * TAU, 4.5, f.dmg * .6, 0xd86bff); }
  if (f.boss) return bossDown(f);
  if (f.minion) return;
  if (f.elite) { const n = f.bounty ? 2 : 1; for (let i = 0; i < n; i++) dropItem(f.x, f.z, { luck: 2.6, rar: i ? undefined : Math.max(1, D.rollRarity(3)) }); for (let i = 0; i < 4; i++) dropCash(f.x, f.z); if (f.bounty) { const v = Math.round(35 * (1 + .5 * (d - 1))); G.hero.cash += v; G.ui.toast(`Bounty paid: ${f.bounty}`, `$${v}`, '#ffc21a'); L_bounty(null); } }
  else { const r = Math.random(); if (r < .085) dropItem(f.x, f.z); else if (r < .43) dropCash(f.x, f.z); else if (r < .46) dropDrink(f.x, f.z); }
}
const L_bounty = v => { G.L.bounty = v; G.ui.quest(); };
function bossDown(f) {
  const h = G.hero, d = G.L.depth, first = h.deep <= d; G.boss = null; setTension(0); G.tele.length && G.tele.splice(0).forEach(t => t.m.removeFromParent()); G.shots.splice(0).forEach(s => s.m.removeFromParent());
  for (const q of [...G.foes]) if (!q.dead && q !== f) { q.minion = 1; kill(q); }
  for (let i = 0; i < 4; i++) dropItem(f.x, f.z, { luck: 3, rar: i === 0 ? (first ? 3 : Math.random() < .35 ? 3 : 2) : undefined }); for (let i = 0; i < 9; i++) dropCash(f.x, f.z); dropDrink(f.x, f.z);
  G.L.exit.open = true; G.stop = .25; h.deep = Math.max(h.deep, d + 1); G.ui.banner(f.name, 'is gone. The way down is open.'); G.ui.quest();
  if ((d - 1) % 9 === 8) { h.won = Math.max(h.won, G.L.info.ot + 1); setTimeout(() => G.ui.ending(first), 3500); } save();
}
function gainXp(v) {
  const h = G.hero; h.xp += v;
  while (h.lv < 60 && h.xp >= D.xpFor(h.lv)) { h.xp -= D.xpFor(h.lv); h.lv++; h.pts++; refresh(); G.p.hp = G.S.hp; sfx('level'); ripple(G.p.x, G.p.z, 4, 0xffc21a, .8); flash(G.p.x, 1, G.p.z, 0xffc21a, 7, .6); G.ui.toast(`Level ${h.lv}`, 'You have a skill point', '#ffc21a', () => G.ui.open('skills')); }
}
export function hitHero(v, from) {
  const p = G.p, S = G.S; if (p.dead || p.roll > 0 || G.mode !== 'play' || G.god) return false;
  v *= (1 - D.armorCut(S.arm, G.L.depth || 1)) * rnd(.9, 1.1); if (p.buff > 0 && G.hero.cls === 'bouncer') v *= .7; if (S.pow.laststand && p.hp < S.hp * .35) v *= .5;
  p.hp -= v; p.hurt = .25; p.fight = 3; num(p.x, p.z, Math.round(v), '#ff5a4a', v > S.hp * .15, 2.2); burst(p.x, 1, p.z, 4, 0xc4121a, 3); sfx('hurt'); quake(Math.min(.4, .08 + v / S.hp)); G.ui.hurt();
  if (S.pow.thorns && from && !from.dead) harm(from, 1.5, { quiet: 1 });
  if (p.hp <= 0) { p.hp = 0; p.dead = 1; sfx('dead'); burst(p.x, 1, p.z, 30, 0xc4121a, 6); G.stop = .3; setTimeout(() => G.ui.died(), G.bot ? 0 : 1300); }
  return true;
}
function aim(range) { const p = G.p, t = targets(p.x, p.z, range); return t[0]; }
const face = q => Math.atan2(q.x - G.p.x, q.z - G.p.z);

function zapChain(from, first, jumps, mul, opt, fall = 1) {
  const done = new Set(); let a = { x: from.x, y: 1.4, z: from.z }, f = first, m = mul;
  for (let i = 0; i < jumps && f; i++) { done.add(f); const b = { x: f.x, y: f.high * .55, z: f.z }; bolt(a, b, opt.color, i ? 2.5 : 3.5); harm(f, m, opt); a = b; m *= fall; f = targets(a.x, a.z, 4.6).find(q => !done.has(q)); }
}
function strike() { // The moment a basic attack lands.
  const p = G.p, S = G.S, k = D.CLASSES[G.hero.cls].kind; p.combo++;
  const once = () => {
    if (k === 'melee') { let any = 0; for (const f of targets(p.x, p.z, 2.35)) if (Math.abs(turn(p.a, face(f))) < 1.25 || hyp(f.x - p.x, f.z - p.z) < 1.1) { harm(f, 1, { main: 1, kb: 3.4 }); any = 1; } for (const c of [...G.crates]) if (hyp(c.x - p.x, c.z - p.z) < 2.5) smash(c); if (any) quake(.05); }
    else if (k === 'gun') { nail(p.a, 1, { main: 1 }); sfx('shot'); }
    else { const t = p.tgt; if (t && !t.dead && !t.crate) { zapChain(hand(), t, 2, 1, { main: 1, kb: 1 }, .55); sfx('zap'); } else if (t?.crate && G.crates.includes(t)) { bolt({ ...hand(), y: 1.4 }, { x: t.x, y: .5, z: t.z }); smash(t); sfx('zap'); } }
  };
  once(); if (S.pow.twin && p.combo % 3 === 0) once();
  if (S.pow.arc && Math.random() < .25) { const t = aim(6); if (t) { zapChain(hand(), t, 3, .7, { quiet: 1 }); sfx('zap'); } }
}
const hand = () => ({ x: G.p.x + Math.sin(G.p.a) * .7, z: G.p.z + Math.cos(G.p.a) * .7 });
const nailGeo = new T.BoxGeometry(.09, .09, .7), orbGeo = new T.SphereGeometry(.2, 10, 8); nailGeo.keep = orbGeo.keep = true;
function nail(a, mul, o = {}) {
  const h = hand(), m = new T.Mesh(nailGeo, new T.MeshBasicMaterial({ color: 0xfff0a8 })); m.position.set(h.x, 1.1, h.z); m.rotation.y = a; const g = glow(0xffc24a, 1.1, .7); m.add(g); actors.add(m);
  // Starts at the hero, not at the muzzle, so it can't skip past something standing right there.
  G.shots.push({ m, x: G.p.x, z: G.p.z, a, v: 19, t: .55, mul, mine: 1, r: .18, o, seen: new Set() });
}
function shoot(x, z, a, v, dmg, color = 0xff6bd0) { const m = new T.Mesh(orbGeo, new T.MeshBasicMaterial({ color: COL.clone().set(color).lerp(new T.Color(0xffffff), .5) })); m.add(glow(color, 1.7, .85)); m.position.set(x, 1, z); actors.add(m); G.shots.push({ m, x, z, a, v, t: 3.4, dmg, r: .22, color }); }
function fire(x, z, r, dur, mul, foe) {
  const m = new T.Group(), d = new T.Mesh(discGeo, addMat(foe ? 0xff2a10 : 0xff7a1a, .4)); d.position.y = .04; d.scale.setScalar(r); m.add(d); m.position.set(x, 0, z);
  for (let i = 0; i < 5; i++) { const s = glow(foe ? 0xff3a1a : 0xff9a2a, 1.5, .5); const a = rnd(TAU), q = rnd(r * .8); s.position.set(Math.cos(a) * q, .4, Math.sin(a) * q); s.seed = rnd(9); m.add(s); }
  actors.add(m); G.fires.push({ m, x, z, r, t: dur, tick: 0, mul, foe });
}

export function useSkill(i) {
  const p = G.p, h = G.hero, S = G.S, r = h.act[i], s = D.CLASSES[h.cls].skills[i];
  if (!r || p.cd[i] > 0 || p.dead || p.roll > 0 || G.L.hub) return false;
  const m = D.rankMul(r), t = aim(9) || null; if (t) p.a = face(t);
  p.cd[i] = p['max' + i] = s.cd * S.cdr;
  const K = { skill: 1 };
  if (s.id === 'slam') { const x = p.x + Math.sin(p.a) * 1.2, z = p.z + Math.cos(p.a) * 1.2; act(.45); for (const f of targets(x, z, 3.1)) harm(f, 2.1 * m, { ...K, stun: 1.1, kb: 5 }); smashNear(x, z, 3); ripple(x, z, 3.7, 0xffc21a, .5); ripple(x, z, 2.4, 0xff7a2a, .35); burst(x, .2, z, 24, 0x9a8f80, 6); quake(.45); sfx('slam'); }
  if (s.id === 'whirl') { p.whirl = 2.4; p.whirlT = 0; }
  if (s.id === 'shout') { p.buff = 6; p.hp = Math.min(S.hp, p.hp + S.hp * (.14 + .04 * r)); ripple(p.x, p.z, 5, 0xff4a2a, .6); sfx('shout'); quake(.2); }
  if (s.id === 'fan') { act(.3); for (let k = -3; k <= 3; k++) nail(p.a + k * .16, .95 * m, { ...K, kb: 3 }); sfx('shot'); sfx('slam'); quake(.12); }
  if (s.id === 'molotov') { act(.4); const q = t || { x: p.x + Math.sin(p.a) * 4, z: p.z + Math.cos(p.a) * 4 }, ax = p.x, az = p.z, bx = q.x, bz = q.z, o = new T.Mesh(orbGeo, new T.MeshBasicMaterial({ color: 0xffc27a })); o.add(glow(0xff8a2a, 2)); sfx('throw');
    addFx(o, .38, (f, k) => { o.position.set(ax + (bx - ax) * k, 1 + Math.sin(k * Math.PI) * 2.4, az + (bz - az) * k); }); G.fx[G.fx.length - 1].end = () => { fire(bx, bz, 2.5, 4, 1.3 * m); for (const f of targets(bx, bz, 2.5)) harm(f, .8 * m, K); smashNear(bx, bz, 2.4); flash(bx, .8, bz, 0xff8a2a, 6, .35); burst(bx, .4, bz, 22, 0xff8a2a, 6); sfx('fire'); quake(.25); }; }
  if (s.id === 'rush') { p.buff = 6; ripple(p.x, p.z, 3, 0xffc21a, .5); sfx('rush'); }
  if (s.id === 'chain') { act(.35); const q = t; if (!q) { p.cd[i] = .4; return false; } zapChain(hand(), q, 8, 1.45 * m, { ...K, stun: .35, color: '#d6f6ff' }); sfx('bigzap'); quake(.2); }
  if (s.id === 'coil') { const g = new T.Group(), c = new T.Mesh(new T.CylinderGeometry(.1, .3, 1.3, 8), new T.MeshLambertMaterial({ color: 0x4a505a })); c.position.y = .65; const b = glow(0x6fe0ff, 2.6, .9); b.position.y = 1.4; g.add(c, b); g.position.set(p.x, 0, p.z); actors.add(g); G.coils.push({ m: g, b, x: p.x, z: p.z, t: 6, tick: .1, mul: .7 * m }); ripple(p.x, p.z, 2, 0x6fe0ff); sfx('zap'); }
  if (s.id === 'nova') { act(.4); for (const f of targets(p.x, p.z, 5.6, false)) { bolt({ x: p.x, y: 1.2, z: p.z }, { x: f.x, y: 1, z: f.z }, '#d6f6ff', 3); harm(f, 2.6 * m, { ...K, stun: 1.6, kb: 4 }); } smashNear(p.x, p.z, 5); ripple(p.x, p.z, 6.4, 0x6fe0ff, .55); ripple(p.x, p.z, 4, 0xffffff, .4); flash(p.x, 1, p.z, 0x9feaff, 12, .3); quake(.5); sfx('bigzap'); sfx('boom'); }
  return true;
  function act(d) { p.atk = .001; p.atkDur = d; p.struck = 1; }
}
export function dodge() {
  const p = G.p; if (p.dodgeCd > 0 || p.dead || p.roll > 0) return; const I = G.input, m = hyp(I.x, I.z);
  if (m > .2) p.a = Math.atan2(I.x, I.z); p.roll = .32; p.ra = p.a; p.dodgeCd = p.maxD = 2.2 * G.S.dodge; p.atk = 0; sfx('dodge'); burst(p.x, .2, p.z, 7, 0x8a9098, 2.4);
}
export function drink() { const p = G.p, h = G.hero; if (h.drinks < 1 || p.drinkCd > 0 || p.dead || p.hp >= G.S.hp) { sfx('no'); return; } h.drinks--; p.drinkCd = 1.5; p.heal = .8; sfx('drink'); ripple(p.x, p.z, 1.8, 0x7dff6a); }

function stepHero(dt) {
  const p = G.p, S = G.S, h = G.hero, I = G.input, C = D.CLASSES[h.cls]; if (p.dead) return;
  for (let i = 0; i < 3; i++) p.cd[i] = Math.max(0, p.cd[i] - dt);
  for (const k of ['dodgeCd', 'drinkCd', 'buff', 'hurt', 'fight']) p[k] = Math.max(0, p[k] - dt);
  if (p.heal > 0) { const k = Math.min(dt, p.heal); p.heal -= dt; p.hp = Math.min(S.hp, p.hp + S.hp * .5 * k / .8); }
  if (p.fight <= 0) p.hp = Math.min(S.hp, p.hp + S.hp * .025 * dt);
  let m = Math.min(1, hyp(I.x, I.z)), sp = S.speed * (p.buff > 0 && h.cls === 'courier' ? 1.25 : 1);
  if (m < .12) m = 0; const ma = m ? Math.atan2(I.x, I.z) : p.a;
  p.moving = m;
  if (p.roll > 0) {
    p.roll -= dt; p.x += Math.sin(p.ra) * 13.5 * dt; p.z += Math.cos(p.ra) * 13.5 * dt;
    if (S.pow.icedodge) for (const f of targets(p.x, p.z, 1.6)) { if (f.stun < .5) ripple(f.x, f.z, 1.2, 0x9fe8ff); f.stun = Math.max(f.stun, f.boss ? .3 : 1.6); }
    if (S.pow.firedodge && (p.ft = (p.ft || 0) - dt) <= 0) { p.ft = .09; fire(p.x, p.z, 1, 2.4, .8); }
  } else if (m) { const k = sp * m * (p.atk > 0 && p.whirl <= 0 && C.kind !== 'gun' ? .72 : 1) * dt; p.x += Math.sin(ma) * k; p.z += Math.cos(ma) * k; }
  G.L.collide(p, p.r); p.walk += ((m ? m : 0) - p.walk) * Math.min(1, dt * 12);
  if (p.whirl > 0) {
    p.whirl -= dt; p.whirlT -= dt;
    if (p.whirlT <= 0) { p.whirlT = .25; sfx('whirl'); for (const f of targets(p.x, p.z, 2.5)) harm(f, .62 * D.rankMul(h.act[1]), { skill: 1, kb: 1.5 }); smashNear(p.x, p.z, 2.3); slash({ get x() { return p.x; }, get z() { return p.z; }, a: G.t * 22 }, 0xffc21a, 1, 1.1); }
  }
  // Attacks happen by themselves when something is in reach.
  if (!G.L.hub && p.roll <= 0 && p.whirl <= 0) {
    const rate = S.rate * (p.buff > 0 && h.cls === 'courier' ? 1.4 + .12 * h.act[2] : 1);
    if (p.atk > 0) {
      p.atk += dt / p.atkDur; const t = p.tgt; if (t && !t.dead && !p.struck) p.a += turn(p.a, face(t)) * Math.min(1, dt * 18);
      if (!p.struck && p.atk > (C.kind === 'gun' ? .08 : .34)) { p.struck = 1; strike(); }
      if (p.atk >= 1) p.atk = 0;
    } else {
      let t = aim(C.range); if (!t) t = G.crates.find(c => hyp(c.x - p.x, c.z - p.z) < 2.2);
      if (t) { p.tgt = t; p.a = C.kind === 'gun' ? face(t) : p.a + turn(p.a, face(t)) * .6; p.atk = .001; p.atkDur = 1 / rate; p.struck = 0; if (C.kind === 'melee') { sfx('swing'); slash(p, 0xffe2a8, p.combo % 2); } }
      else if (m) p.a += turn(p.a, ma) * Math.min(1, dt * 14);
    }
  } else if (m && p.roll <= 0) p.a += turn(p.a, ma) * Math.min(1, dt * 14);
  if (G.auto && !G.L.hub) { const n = targets(p.x, p.z, 5), big = n.some(f => f.boss || f.elite); if (n.length > 1 || big) for (let i = 0; i < 3; i++) if (p.cd[i] <= 0 && h.act[i] && (C.skills[i].id !== 'slam' || targets(p.x, p.z, 3).length) && (i < 2 || n.length > 3 || big)) { if (useSkill(i)) break; } }
  for (let i = 0; i < 3; i++) if (I.skill[i]) { useSkill(i); I.skill[i] = false; }
  if (I.dodge) { dodge(); I.dodge = false; } if (I.drink) { drink(); I.drink = false; }
  h.time += dt;
}

/* ---------- Monsters ---------- */

const BLOOD = { drone: 0xffb13a, manq: 0xf3ece6, manager: 0xff5fb8, gas: 0xff8a2a, conductor: 0x7dffcf, suit: 0xff3a1a, landlord: 0xff5a1a };
function addFoe(type, x, z, o = {}) {
  const F = D.FOES[type], d = G.L.depth, e = o.elite, ms = D.foeDmg(d), rig = creature(type);
  const f = { type, F, x, z, a: rnd(TAU), r: F.r, hp: F.hp * D.foeHp(d) * (F.boss ? 2.7 : 1.2), dmg: F.dmg * ms * 1.55, speed: F.speed * rnd(1, 1.2), xp: F.xp * (1 + .35 * (d - 1)), rig, stun: 0, kx: 0, kz: 0, st: 'chase', t: rnd(.6), walk: 0, atk: 0, awake: o.awake ? 1 : 0, elite: e, bounty: o.bounty, boss: F.boss, minion: o.minion, mass: F.r * 2.2, flash: 0, high: 1.7, blood: BLOOD[type] || 0x9a1218, seed: rnd(9), name: F.name };
  if (e) { const k = o.bounty ? 5 : 3.4; f.hp *= k; f.dmg *= 1.25; f.xp *= 5; f.r *= 1.25; f.mass *= 2; rig.root.scale.multiplyScalar(1.28); if (e === 'quick') f.speed *= 1.45; f.name = o.bounty || `${D.ELITE[e].name} ${F.name}`; const g = glow(D.ELITE[e].color, 3.4, .5); g.position.y = .7; rig.root.add(g); const m = new T.Mesh(ringGeo, addMat(D.ELITE[e].color, .7)); m.position.y = .05; m.scale.setScalar(.85); rig.root.add(m); if (o.bounty) G.L.bounty = o.bounty; }
  if (F.boss) { f.a = 0; G.bossFoe = f; f.next = 2; f.high = 3; f.phase = 0; } else if (type === 'rat') f.high = .9; else if (type === 'heavy' || e) f.high = 2.2;
  f.max = f.hp; rig.root.position.set(x, 0, z); actors.add(rig.root); G.foes.push(f); return f;
}
function summon(type, n, x, z) { for (let i = 0; i < n; i++) { if (G.foes.length > 26) return; const a = rnd(TAU), q = { x: x + Math.cos(a) * 3, z: z + Math.sin(a) * 3 }; G.L.collide(q, .5); ripple(q.x, q.z, 1.4, 0xff3a2a, .6); flash(q.x, .6, q.z, 0xff3a2a, 3, .4); addFoe(type, q.x, q.z, { awake: 1, minion: 1 }); } }
/** A marked patch of ground that hurts when the marker fills up. */
function warn(o) {
  const c = o.color || 0xff2a1a, m = new T.Group(), full = new T.Mesh(o.len ? quad : discGeo, addMat(c, .2)), fill = new T.Mesh(o.len ? quad : discGeo, addMat(c, .38)); m.add(full, fill);
  if (o.len) { full.scale.set(o.w, 1, o.len); fill.scale.set(.01, 1, o.len); m.rotation.y = o.a; } else { full.scale.setScalar(o.r); const e = new T.Mesh(ringGeo, addMat(c, .7)); e.scale.setScalar(o.r); m.add(e); }
  m.position.set(o.x, .07, o.z); actors.add(m); G.tele.push({ ...o, m, fill, t: 0 });
}
function inTele(t, p, pad) { const dx = p.x - t.x, dz = p.z - t.z; if (!t.len) return hyp(dx, dz) < t.r + pad; const s = Math.sin(t.a), c = Math.cos(t.a); return Math.abs(dx * c - dz * s) < t.w / 2 + pad && Math.abs(dx * s + dz * c) < t.len / 2 + pad; }

function stepFoe(f, dt) {
  const p = G.p, L = G.L, F = f.F, dx = p.x - f.x, dz = p.z - f.z, dist = hyp(dx, dz);
  f.flash = Math.max(0, f.flash - dt);
  if (!f.awake) { if (dist < (f.boss ? 13 : 9.5) && !p.dead && L.sees(f.x, f.z, p.x, p.z)) { f.awake = 1; f.t = rnd(.1, .5); if (f.boss) { G.boss = f; setTension(1); sfx('roar'); quake(.6); G.ui.banner(f.name, F.sub); f.next = 1.8; } else for (const q of G.foes) if (!q.awake && !q.boss && hyp(q.x - f.x, q.z - f.z) < 4.5) q.awake = 1; } else return; }
  f.kx *= Math.exp(-9 * dt); f.kz *= Math.exp(-9 * dt); f.x += f.kx * dt * 3; f.z += f.kz * dt * 3;
  let mv = 0;
  if (f.stun > 0) { f.stun -= dt; f.atk = 0; if (f.st === 'wind') { f.st = 'rest'; f.t = .4; } }
  else if (p.dead) { f.atk = 0; }
  else if (f.boss) mv = bossMind(f, dt, dist, dx, dz);
  else {
    f.t -= dt; const see = dist < 12 && L.sees(f.x, f.z, p.x, p.z), want = Math.atan2(dx, dz);
    if (f.st === 'chase') {
      const near = F.shot ? dist < F.reach && see : dist < F.reach + f.r * .5 && see;
      if (near && f.t <= 0) {
        f.st = 'wind'; f.t = f.wind = F.wind * (f.elite === 'quick' ? .75 : 1); f.aim = want;
        if (F.slam) { f.sx = f.x + Math.sin(want) * 1.5; f.sz = f.z + Math.cos(want) * 1.5; warn({ x: f.sx, z: f.sz, r: F.slam, dur: f.t, dmg: f.dmg, by: f, boom: 1 }); }
        if (F.boom) { warn({ x: f.x, z: f.z, r: F.boom, dur: f.t, dmg: f.dmg, by: f, boom: 2, color: 0xffa01a }); }
      } else {
        let to = null; const back = F.shot && dist < 4 && see;
        if (F.shot && see && dist < F.reach * .85 && !back) to = null; else if (back) to = { x: f.x - dx, z: f.z - dz };
        else if (dist < F.reach * .8) to = null; else to = F.fly || (see && L.clearWalk(f.x, f.z, p.x, p.z)) ? p : L.stepToward(f.x, f.z) || (see ? p : null);
        if (F.jerk && Math.sin(G.t * 5 + f.seed) < -.1) to = null;
        if (to) { const a = Math.atan2(to.x - f.x, to.z - f.z), k = f.speed * (back ? .6 : 1) * dt; f.x += Math.sin(a) * k; f.z += Math.cos(a) * k; f.a += turn(f.a, back ? want : a) * Math.min(1, dt * 9); mv = 1; } else f.a += turn(f.a, want) * Math.min(1, dt * 9);
      }
    } else if (f.st === 'wind') {
      f.atk = .4 * (1 - f.t / f.wind); f.a += turn(f.a, f.aim) * Math.min(1, dt * 12);
      if (f.t <= 0) {
        f.st = 'rest'; f.t = F.rest * rnd(.85, 1.2) * (f.elite === 'quick' ? .7 : 1); f.atk = .41;
        if (F.shot) { sfx('foeshot'); const a = Math.atan2(p.x - f.x, p.z - f.z); for (let i = 0; i < F.shot; i++) shoot(f.x, f.z, a + (i - (F.shot - 1) / 2) * .24, F.shot > 1 ? 6.2 : 5.6, f.dmg, f.type === 'drone' ? 0xff3a2a : 0xff6bd0); }
        else if (F.boom) { f.hp = 0; f.xp *= .5; f.minion = 1; kill(f); return; }
        else if (!F.slam) { const d2 = hyp(p.x - f.x, p.z - f.z); if (d2 < F.reach + f.r + .35 && Math.abs(turn(f.aim, Math.atan2(p.x - f.x, p.z - f.z))) < 1.1) hitHero(f.dmg, f); }
        if (f.elite === 'burning') fire(f.x, f.z, 1.7, 3, f.dmg * .5, 1);
      }
    } else { f.atk = f.atk > 0 ? f.atk + dt * 2.2 : 0; if (f.atk >= 1) f.atk = 0; if (f.t <= 0) { f.st = 'chase'; f.t = 0; f.atk = 0; } }
  }
  for (const q of G.foes) if (q !== f && !q.dead) { const ex = f.x - q.x, ez = f.z - q.z, r = f.r + q.r, d2 = ex * ex + ez * ez; if (d2 < r * r && d2 > 1e-6) { const d = Math.sqrt(d2), k = (r - d) / d * .5 * Math.min(1, q.mass / f.mass); f.x += ex * k; f.z += ez * k; } }
  if (!p.dead && p.roll <= 0) { const r = f.r + p.r, ex = f.x - p.x, ez = f.z - p.z, d = hyp(ex, ez); if (d < r && d > 1e-4) { f.x += ex / d * (r - d); f.z += ez / d * (r - d); } }
  L.collide(f, Math.min(f.r, .85), F.fly); f.walk += (mv - f.walk) * Math.min(1, dt * 10);
}

function bossMind(f, dt, dist, dx, dz) {
  const p = G.p, A = G.L.arena, ax = A.x * CELL, az = A.y * CELL, aw = A.w * CELL, ah = A.h * CELL, hot = f.hp < f.max * .5, want = Math.atan2(dx, dz);
  if (hot && !f.phase) { f.phase = 1; sfx('roar'); quake(.6); ripple(f.x, f.z, 6, 0xff3a1a, .8); f.next = .8; }
  f.next -= dt * (hot ? 1.35 : 1); f.t -= dt;
  if (f.dash) { f.dash.t -= dt; if (f.dash.t > 0) { f.x += Math.sin(f.dash.a) * 17 * dt; f.z += Math.cos(f.dash.a) * 17 * dt; if (dist < f.r + 1.1 && !f.dash.hit) { f.dash.hit = 1; hitHero(f.dmg * 1.3, f); } return 1; } f.dash = null; }
  if (f.cast > 0) { f.cast -= dt; f.atk = .3; f.a += turn(f.a, want) * dt * 4; if (f.cast <= 0) f.atk = .41; return 0; }
  if (f.atk > .4) { f.atk += dt * 2; if (f.atk >= 1) f.atk = 0; }
  if (f.st === 'wind') { f.atk = .4 * (1 - f.t / f.F.wind); if (f.t <= 0) { f.st = 'rest'; f.t = f.F.rest; f.atk = .41; sfx('swing'); if (dist < f.F.reach + 1.2 && Math.abs(turn(f.a, want)) < 1.2) hitHero(f.dmg, f); } return 0; }
  if (f.next <= 0) {
    f.next = rnd(2.6, 3.6); const n = f.moves = (f.moves || 0) + 1, dmg = f.dmg, ring = (k, v, c) => { const o = rnd(TAU); for (let i = 0; i < k; i++) shoot(f.x, f.z, o + i / k * TAU, v, dmg * .75, c); sfx('foeshot'); };
    const lane = (z, delay, vertical) => warn({ x: vertical ? z : ax + aw / 2, z: vertical ? az + ah / 2 : z, a: vertical ? 0 : Math.PI / 2, w: 2.7, len: vertical ? ah : aw, dur: 1.25 + delay, dmg: dmg * 1.6, train: 1, color: 0x3affb0 });
    const rush = () => { const a = want; f.a = a; warn({ x: f.x + Math.sin(a) * 4.6, z: f.z + Math.cos(a) * 4.6, a, w: 2.4, len: 9.2, dur: .85, dmg: 0 }); f.cast = .85; f.after = () => { f.dash = { a, t: .52 }; sfx('dodge'); }; };
    if (f.type === 'conductor') {
      const m = n % 4; f.cast = .8;
      if (m === 1) { lane(clamp(p.z, az + 1.5, az + ah - 1.5), 0); if (hot) lane(clamp(p.z + pick([-4.5, 4.5]), az + 1.5, az + ah - 1.5), .5); sfx('train'); }
      else if (m === 2) ring(hot ? 14 : 10, 4.6, 0x3affb0); else if (m === 3) summon('strap', hot ? 4 : 3, f.x, f.z);
      else { lane(clamp(p.x, ax + 1.5, ax + aw - 1.5), 0, 1); lane(clamp(p.z, az + 1.5, az + ah - 1.5), .6); sfx('train'); }
    } else if (f.type === 'manager') {
      const m = n % 4; f.cast = .7;
      if (m === 1) { for (let i = 0; i < (hot ? 8 : 5); i++) warn({ x: i ? clamp(p.x + rnd(-5, 5), ax + 1, ax + aw - 1) : p.x, z: i ? clamp(p.z + rnd(-5, 5), az + 1, az + ah - 1) : p.z, r: 1.7, dur: 1 + i * .16, dmg: dmg * 1.1, boom: 1, color: 0xff4fa8 }); }
      else if (m === 2) rush(); else if (m === 3) summon('manq', hot ? 4 : 2, f.x, f.z); else { f.spiral = hot ? 30 : 20; f.sa = rnd(TAU); f.cast = 0; }
    } else {
      const m = n % 5; f.cast = .8;
      if (m === 1) { const o = rnd(TAU); for (let i = 0; i < (hot ? 4 : 3); i++) warn({ x: f.x, z: f.z, a: o + i / (hot ? 4 : 3) * Math.PI, w: 1.5, len: 30, dur: 1.15, dmg: dmg * 1.4, boom: 1 }); }
      else if (m === 2) rush(); else if (m === 3) ring(hot ? 20 : 14, 5, 0xff6a1a); else if (m === 4) summon('suit', hot ? 3 : 2, f.x, f.z);
      else for (let i = 0; i < (hot ? 7 : 5); i++) warn({ x: i ? clamp(p.x + rnd(-4, 4), ax + 1, ax + aw - 1) : p.x, z: i ? clamp(p.z + rnd(-4, 4), az + 1, az + ah - 1) : p.z, r: 1.9, dur: 1 + i * .2, dmg: dmg * 1.1, boom: 1, burn: 3 });
    }
    return 0;
  }
  if (f.after) { f.after(); f.after = null; return 1; }
  if (f.spiral > 0 && (f.sp = (f.sp || 0) - dt) <= 0) { f.sp = .1; f.spiral--; f.sa += .42; shoot(f.x, f.z, f.sa, 4.8, f.dmg * .7, 0xff4fa8); shoot(f.x, f.z, f.sa + Math.PI, 4.8, f.dmg * .7, 0xff4fa8); if (f.spiral % 4 === 0) sfx('foeshot'); }
  f.a += turn(f.a, want) * Math.min(1, dt * 5);
  if (dist < f.F.reach + .5 && f.t <= 0) { f.st = 'wind'; f.t = f.F.wind; return 0; }
  if (dist > f.F.reach) { const to = G.L.clearWalk(f.x, f.z, p.x, p.z) ? p : G.L.stepToward(f.x, f.z) || p, a = Math.atan2(to.x - f.x, to.z - f.z); f.x += Math.sin(a) * f.speed * dt; f.z += Math.cos(a) * f.speed * dt; return 1; }
  return 0;
}

/* ---------- Loot ---------- */

const cashGeo = new T.BoxGeometry(.34, .1, .2), canGeo = new T.CylinderGeometry(.14, .14, .42, 10), bagGeo = new T.BoxGeometry(.5, .36, .4); for (const g of [cashGeo, canGeo, bagGeo]) g.keep = true;
const mats = { cash: new T.MeshLambertMaterial({ color: 0x5fc26a, emissive: 0x1f5a28 }), can: new T.MeshLambertMaterial({ color: 0x7dff6a, emissive: 0x2a7a1f }) };
function drop(x, z, m, o) { const a = rnd(TAU), q = { x: x + Math.cos(a) * rnd(.4, 1.5), z: z + Math.sin(a) * rnd(.4, 1.5) }; G.L.collide(q, .4);
  if (G.L.atPos(q.x, q.z) !== OPEN) { // Never leave loot inside a wall or a table.
    let best = 1e9; const cx = Math.floor(x / CELL), cy = Math.floor(z / CELL), from = { x, z };
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (G.L.at(cx + i, cy + j) === OPEN) { const ex = (cx + i + .5) * CELL, ez = (cy + j + .5) * CELL, d = hyp(ex - from.x, ez - from.z); if (d < best) { best = d; q.x = ex; q.z = ez; } }
  }
  m.position.set(x, .5, z); actors.add(m); G.drops.push({ ...o, m, x: q.x, z: q.z, fx: x, fz: z, t: 0 }); }
function dropCash(x, z) { drop(x, z, new T.Mesh(cashGeo, mats.cash), { cash: Math.max(1, Math.round(irnd(3, 8) * (1 + .45 * (G.L.depth - 1)) * (1 + G.S.cash / 100))) }); }
function dropDrink(x, z) { const m = new T.Mesh(canGeo, mats.can); m.add(glow(0x7dff6a, 1.2, .5)); drop(x, z, m, { drink: 1 }); }
function dropItem(x, z, o = {}) {
  const it = D.rollItem(G.hero.cls, G.L.depth, o), c = D.RARITY[it.rar].color, m = new T.Mesh(bagGeo, new T.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: .35 }));
  m.add(glow(c, 1 + it.rar * .7, .35 + it.rar * .12));
  if (it.rar > 1) { const b = new T.Mesh(new T.PlaneGeometry(.5 + it.rar * .12, 7), new T.MeshBasicMaterial({ map: glowTex, color: c, transparent: true, opacity: .75, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); b.position.y = 2.6; m.add(b); m.beam = b; }
  drop(x, z, m, { item: it }); if (it.rar > 1) sfx(it.rar === 3 ? 'cursed' : 'prime'); if (it.rar === 3) quake(.3);
}
function stepDrops(dt) {
  const p = G.p, h = G.hero;
  for (let i = G.drops.length; i--;) {
    const d = G.drops[i]; d.t += dt; const k = Math.min(1, d.t / .35), dist = hyp(p.x - d.x, p.z - d.z);
    d.m.position.set(d.fx + (d.x - d.fx) * k, .28 + Math.sin(k * Math.PI) * 1.1 + (k >= 1 ? Math.sin(G.t * 3 + i) * .06 : 0), d.fz + (d.z - d.fz) * k); d.m.rotation.y += dt * 1.6; if (d.m.beam) d.m.beam.rotation.y = -d.m.rotation.y;
    if (k < 1 || p.dead) continue;
    if (!d.item && dist < 3.2 && !(d.drink && h.drinks >= 5)) { const s = Math.min(1, dt * 9 / dist); d.x += (p.x - d.x) * s; d.z += (p.z - d.z) * s; }
    if (dist > (d.item ? 1.15 : .7)) continue;
    if (d.cash) { h.cash += d.cash; num(p.x, p.z, `+$${d.cash}`, '#7dea86', 0, 2.3); sfx('cash'); if (G.S.pow.cashheal) p.hp = Math.min(G.S.hp, p.hp + G.S.hp * .04); }
    else if (d.drink) { if (h.drinks >= 5) continue; h.drinks++; sfx('item'); }
    else if (!take(d.item)) { if (!d.told) { d.told = 1; G.ui.toast('Your bag is full', 'Scrap something to make room', '#ff5a4a', () => G.ui.open('gear')); } continue; }
    d.m.removeFromParent(); G.drops.splice(i, 1);
  }
}
function take(it) {
  const h = G.hero;
  const better = D.powerOf(h, { ...h.gear, [it.slot]: it }, G.L.depth) > D.powerOf(h, h.gear, G.L.depth);
  if (G.skipWorn && it.rar === 0 && !better) { const v = D.itemValue(it); h.cash += v; num(G.p.x, G.p.z, `+$${v}`, '#7dea86', 0, 2.3); sfx('cash'); return true; }
  if (h.bag.length >= D.BAG) return false;
  h.bag.push(it); sfx('item'); G.ui.found(it, better); return true;
}
export function equip(it) { const h = G.hero, i = h.bag.indexOf(it); if (i < 0) return; const old = h.gear[it.slot]; if (old) h.bag[i] = old; else h.bag.splice(i, 1); h.gear[it.slot] = it; refresh(); save(); }

/* ---------- One step of the world ---------- */

let flowT = 0;
export function step(dt) {
  G.t += dt; const p = G.p, L = G.L;
  stepHero(dt);
  if ((flowT -= dt) <= 0) { flowT = .2; if (!L.hub) L.fill(p.x, p.z, L.flow, 26); reveal(); }
  for (const f of [...G.foes]) if (!f.dead) stepFoe(f, dt); for (let i = G.foes.length; i--;) if (G.foes[i].dead) G.foes.splice(i, 1);
  for (let i = G.shots.length; i--;) {
    const s = G.shots[i]; if (!s) continue; s.t -= dt; s.x += Math.sin(s.a) * s.v * dt; s.z += Math.cos(s.a) * s.v * dt; let gone = s.t <= 0 || L.atPos(s.x, s.z) === 0;
    if (gone && s.t > 0) burst(s.x, 1, s.z, 3, 0xffd9a0, 2, .07);
    if (!gone && s.mine) { for (const f of G.foes) if (!f.dead && !s.seen.has(f) && hyp(f.x - s.x, f.z - s.z) < f.r + s.r + .15) { s.seen.add(f); harm(f, s.mul, { kb: 1.6, ...s.o }); if (!G.S.pow.pierce) { gone = 1; break; } } if (!gone) for (const c of G.crates) if (hyp(c.x - s.x, c.z - s.z) < .6) { smash(c); gone = 1; break; } }
    else if (!gone && !s.mine && !p.dead && hyp(p.x - s.x, p.z - s.z) < p.r + s.r) { if (p.roll <= 0) { hitHero(s.dmg); gone = 1; } }
    if (gone) { s.m.removeFromParent(); const at = G.shots.indexOf(s); if (at >= 0) G.shots.splice(at, 1); } else { s.m.position.x = s.x; s.m.position.z = s.z; }
  }
  for (let i = G.tele.length; i--;) {
    const t = G.tele[i]; if (!t) continue; t.t += dt; const k = Math.min(1, t.t / t.dur); if (t.len) t.fill.scale.x = Math.max(.01, t.w * k); else t.fill.scale.setScalar(Math.max(.01, t.r * k));
    if (t.by?.dead && t.boom !== 2 || t.by?.stun > 0) { t.m.removeFromParent(); G.tele.splice(i, 1); continue; }
    if (k < 1) continue; t.m.removeFromParent(); G.tele.splice(i, 1);
    if (t.dmg && inTele(t, p, .25)) hitHero(t.dmg, t.by);
    if (t.boom) { if (!t.len) { ripple(t.x, t.z, t.r * 1.15, t.color || 0xff5a2a); burst(t.x, .3, t.z, 14, t.color || 0xb09a84, 5); flash(t.x, .5, t.z, t.color || 0xff5a2a, t.r * 2); } else beam(t); sfx(t.boom === 2 ? 'boom' : 'slam'); quake(.22); if (t.boom === 2) for (const f of targets(t.x, t.z, t.r)) { f.hp -= t.dmg * 2; f.flash = .12; if (f.hp <= 0) kill(f); } }
    if (t.burn) fire(t.x, t.z, t.r * .85, t.burn, t.dmg * .3, 1); if (t.train) train(t);
  }
  for (let i = G.fires.length; i--;) {
    const f = G.fires[i]; f.t -= dt; f.tick -= dt; if (f.t <= 0) { f.m.removeFromParent(); G.fires.splice(i, 1); continue; }
    if (f.tick <= 0) { f.tick = f.foe ? .5 : .33; if (f.foe) { if (hyp(p.x - f.x, p.z - f.z) < f.r + .2) hitHero(f.mul); } else for (const q of targets(f.x, f.z, f.r)) harm(q, f.mul / 3, { skill: 1, quiet: 1 }); }
  }
  for (let i = G.coils.length; i--;) { const c = G.coils[i]; c.t -= dt; c.tick -= dt; if (c.t <= 0) { c.m.removeFromParent(); G.coils.splice(i, 1); continue; } c.b.scale.setScalar(2.2 + Math.random()); if (c.tick <= 0) { c.tick = .45; const ts = targets(c.x, c.z, 5.5).slice(0, 2); for (const f of ts) { bolt({ x: c.x, y: 1.4, z: c.z }, { x: f.x, y: f.high * .5, z: f.z }); harm(f, c.mul, { skill: 1, quiet: 1 }); } if (ts.length) sfx('zap'); } }
  stepDrops(dt);
  for (const c of G.chests) if (!c.done && hyp(c.x - p.x, c.z - p.z) < 1.5) { c.done = 1; c.g.visible = false; c.m.rotation.z = .12; sfx('smash'); burst(c.x, .9, c.z, 16, 0xffc21a, 5); dropItem(c.x, c.z, { luck: 2 }); if (Math.random() < .5) dropItem(c.x, c.z, { luck: 1.5 }); for (let i = 0; i < 3; i++) dropCash(c.x, c.z); if (Math.random() < .4) dropDrink(c.x, c.z); }
  for (const c of G.crates) { const d = hyp(c.x - p.x, c.z - p.z), r = p.r + .36; if (d < r && d > 1e-4) { p.x += (p.x - c.x) / d * (r - d); p.z += (p.z - c.z) / d * (r - d); } }
  for (const n of G.npcs) { const d = hyp(n.x - p.x, n.z - p.z), r = .95; if (d < r && d > 1e-4) { p.x += (p.x - n.x) / d * (r - d); p.z += (p.z - n.z) / d * (r - d); } }
  // What the action button would do here.
  let near = null; for (const n of G.npcs) if (hyp(n.x - p.x, n.z - p.z) < 2.6) near = { id: n.id, label: `Talk to ${n.name}` };
  if (L.exit.open && hyp(L.exit.x - p.x, L.exit.z - p.z) < (L.hub ? 2.7 : 1.7)) near = L.hub ? { id: 'subway', label: 'Go down' } : { id: 'next', label: (L.depth % 9) ? 'Go deeper' : 'Go back up' };
  if (near?.label !== G.near?.label) { G.near = near; G.ui.near(near); }
  if (G.t - lastSave > 12) save();
}
function reveal() {
  const L = G.L, p = G.p, cx = Math.floor(p.x / CELL), cy = Math.floor(p.z / CELL);
  for (let j = -6; j <= 6; j++) for (let i = -5; i <= 5; i++) { const x = cx + i, y = cy + j; if (x < 0 || y < 0 || x >= L.W || y >= L.H || L.seen[y * L.W + x]) continue; if (L.at(x, y) && L.sees(p.x, p.z, (x + .5) * CELL, (y + .5) * CELL)) L.seen[y * L.W + x] = 1; }
}
function beam(t) { const m = new T.Mesh(quad, addMat(0xff7a2a, .9)); m.position.set(t.x, .5, t.z); m.rotation.y = t.a; addFx(m, .3, (f, k) => { m.scale.set(t.w * (1.2 - k), 1, t.len); m.material.opacity = .9 * (1 - k); }); }
function train(t) {
  const g = new T.Group(), b = new T.Mesh(new T.BoxGeometry(2.3, 2.2, 9), new T.MeshBasicMaterial({ color: 0x1f7a5c, transparent: true, opacity: .8 })); b.position.y = 1.2; g.add(b);
  for (let i = -3; i <= 3; i++) for (const s of [-1.17, 1.17]) { const w = new T.Mesh(new T.BoxGeometry(.04, .7, .8), new T.MeshBasicMaterial({ color: 0xc8ffe6 })); w.position.set(s, 1.5, i * 1.25); g.add(w); }
  const top = new T.Mesh(new T.BoxGeometry(1.4, .06, 8.4), new T.MeshBasicMaterial({ color: 0x8dffd0 })); top.position.y = 2.34; g.add(top); const l = glow(0xaaffdd, 6, 1); l.position.set(0, 1.2, 4.8); g.add(l); g.rotation.y = t.a;
  sfx('train'); quake(.5); addFx(g, .5, (f, k) => { const q = (k - .5) * (t.len + 14); g.position.set(t.x + Math.sin(t.a) * q, 0, t.z + Math.cos(t.a) * q); });
}

/* ---------- Drawing ---------- */

function look() {
  const port = W / H < 1, d = G.mode === 'title' ? (port ? 17 : 13) : Math.max(13.5 / .611, 10.8 / (.611 * W / H)), pitch = G.mode === 'title' ? .3 : 1.0, sh = G.shake * .5;
  const tx = view.x + rnd(-sh, sh), tz = view.z + rnd(-sh, sh), ty = G.mode === 'title' ? (port ? 1.7 : 1.4) : .6;
  cam.position.set(tx, ty + Math.sin(pitch) * d, tz + Math.cos(pitch) * d); cam.lookAt(tx, ty, tz); cam.updateMatrixWorld();
  sun.position.set(tx - 7, 17, tz + 5); sun.target.position.set(tx, 0, tz - 1); 
}
export function draw(dt) {
  const p = G.p, L = G.L; if (!p) return; const t = G.t;
  const k = 1 - Math.exp(-dt * 9); view.x += (p.x + (G.input.x || 0) * .9 - view.x) * (p.title ? 1 : k); view.z += (p.z + (G.input.z || 0) * .9 - view.z) * (p.title ? 1 : k); G.shake = Math.max(0, G.shake - dt * 1.7); look();
  const r = p.rig; r.root.position.set(p.x, 0, p.z); r.root.rotation.y = p.title ? Math.sin(t * .5) * .35 : p.a; lamp.position.set(p.x, 3.4, p.z + .8);
  if (p.dead) { r.root.rotation.x = Math.max(-Math.PI / 2, (r.root.rotation.x || 0) - dt * 5); r.root.position.y = .25; }
  else { pose(r, t, p.walk || 0, p.atk || 0, { spin: p.whirl > 0, roll: p.roll > 0 ? 1 - p.roll / .32 : 0 }); r.mat.emissive.setHex(p.hurt > .12 ? 0x8a1010 : p.buff > 0 ? 0x3a2200 : 0); }
  for (const f of G.foes) {
    const on = Math.abs(f.x - view.x) < 13 && Math.abs(f.z - view.z) < 17; f.rig.root.visible = on; if (!on) continue;
    f.rig.root.position.set(f.x, 0, f.z); f.rig.root.rotation.y = f.a; pose(f.rig, f.stun > 0 ? f.seed : t * (f.F.speed / 4 + .5), f.walk, f.atk, { cheer: f.cast > 0 });
    f.rig.mat.emissive.setHex(f.flash > 0 ? (f.boss ? 0x2c2c2c : 0x8a8a8a) : f.st === 'wind' ? 0x4a1000 : f.stun > 0 ? 0x10405a : 0);
  }
  for (const n of G.npcs) { pose(n.r, t, 0, 0); n.r.root.rotation.y += turn(n.r.root.rotation.y, hyp(p.x - n.x, p.z - n.z) < 6 ? Math.atan2(p.x - n.x, p.z - n.z) : 0) * Math.min(1, dt * 5); }
  for (let i = G.fx.length; i--;) { const f = G.fx[i]; f.t += dt; const q = Math.min(1, f.t / f.dur); f.upd(f, q); if (q >= 1) { f.mesh.removeFromParent(); G.fx.splice(i, 1); f.end?.(); } }
  for (const f of G.fires) for (const s of f.m.children) if (s.seed) { s.position.y = .3 + (t * 1.6 + s.seed) % 1; s.material.opacity = .6 * (1 - (t * 1.6 + s.seed) % 1) * Math.min(1, f.t); }
  if (L.exitMesh) { L.exitMesh.visible = L.exit.open; L.exitMesh.halo.material.opacity = .4 + Math.sin(t * 3) * .15; }
  drawDust(dt); if (rain.visible) drawRain(dt); lights(t); R.render(scene, cam); drawOver(dt); tune(dt);
}
function drawDust(dt) {
  dust.bits.forEach((b, i) => { if (b.t <= 0) { if (b.on !== 0) { b.on = 0; O.scale.setScalar(0); O.position.set(0, -9, 0); O.updateMatrix(); dust.setMatrixAt(i, O.matrix); } return; } b.on = 1; b.t -= dt; b.vy -= 16 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < .06) { b.y = .06; b.vy *= -.3; b.vx *= .6; b.vz *= .6; } O.position.set(b.x, b.y, b.z); O.rotation.set(b.rot, b.rot + b.t * 5, 0); O.scale.setScalar(b.s * Math.min(1, b.t * 5)); O.updateMatrix(); dust.setMatrixAt(i, O.matrix); }); dust.instanceMatrix.needsUpdate = true;
}
function drawRain(dt) { const a = rain.geometry.attributes.position; rain.drops.forEach((d, i) => { d.y -= 17 * dt; if (d.y < 0) { d.y = 13; d.x = rnd(-11, 11); d.z = rnd(-14, 14); } const x = view.x + d.x, z = view.z + d.z; a.setXYZ(i * 2, x, d.y, z); a.setXYZ(i * 2 + 1, x + .05, d.y + .5, z); }); a.needsUpdate = true; }
function lights(t) {
  const L = G.L, th = D.THEMES[L.theme], c = [];
  for (const l of L.lamps) { let k = l.k || 1; if (l.flicker && Math.sin(t * 13 + l.x) * Math.sin(t * 7.3 + l.z) > .6) k *= .35; if (l.glow) l.glow.material.opacity = .6 * k; c.push([hyp(l.x - view.x, l.z - view.z), l.x, l.y, l.z + .5, l.color || th.lamp, 24 * k]); }
  if (L.exit.open && !L.hub) c.push([hyp(L.exit.x - view.x, L.exit.z - view.z), L.exit.x, 1.2, L.exit.z, 0xff3b1f, 18]);
  for (const f of G.fires) c.push([hyp(f.x - view.x, f.z - view.z) - 4, f.x, 1.2, f.z, f.foe ? 0xff3a1a : 0xff8a2a, 16 + Math.sin(t * 20 + f.x) * 5]);
  for (const f of G.coils) c.push([hyp(f.x - view.x, f.z - view.z) - 4, f.x, 1.6, f.z, 0x6fe0ff, 20 + rnd(-8, 8)]);
  for (const f of G.drops) if (f.item?.rar > 1) c.push([hyp(f.x - view.x, f.z - view.z), f.x, 1, f.z, D.RARITY[f.item.rar].color, 12]);
  if (G.boss) c.push([hyp(G.boss.x - view.x, G.boss.z - view.z) - 3, G.boss.x, 3, G.boss.z + 1, G.boss.blood, 26]);
  c.sort((a, b) => a[0] - b[0]); pool.forEach((l, i) => { const s = c[i]; if (!s || s[0] > 19) { l.intensity = 0; return; } l.position.set(s[1], s[2], s[3]); l.color.set(s[4]); l.intensity = s[5] * clamp((19 - s[0]) / 6, 0, 1); });
}
function drawOver(dt) {
  ox.setTransform(dpr, 0, 0, dpr, 0, 0); ox.clearRect(0, 0, W, H); if (G.mode === 'title') return;
  ox.textAlign = 'center'; ox.lineJoin = 'round'; ox.textBaseline = 'alphabetic';
  for (const f of G.foes) if (!f.boss && f.awake && f.rig.root.visible && (f.hp < f.max || f.elite)) {
    const s = toScreen(f.x, f.high + .45, f.z), w = f.elite ? 58 : 32, y = s.y; ox.fillStyle = 'rgba(8,9,11,.75)'; ox.fillRect(s.x - w / 2 - 1, y - 1, w + 2, 6); ox.fillStyle = f.elite ? '#ffc21a' : '#e5362b'; ox.fillRect(s.x - w / 2, y, w * Math.max(0, f.hp / f.max), 4);
    if (f.elite) { ox.font = '700 14px "Barlow Condensed"'; ox.lineWidth = 3; ox.strokeStyle = 'rgba(8,9,11,.85)'; ox.strokeText(f.name, s.x, y - 5); ox.fillStyle = '#ffe6a0'; ox.fillText(f.name, s.x, y - 5); }
  }
  ox.font = '700 14px "Barlow Condensed"'; const used = [];
  for (const d of G.drops) if (d.item && d.t > .35 && Math.abs(d.x - view.x) < 8 && Math.abs(d.z - view.z) < 12) { const s = toScreen(d.x, .9, d.z), n = d.item.name, w = ox.measureText(n).width + 12; let y = s.y; for (let i = 0; i < 6 && used.some(u => Math.abs(u[1] - y) < 19 && Math.abs(u[0] - s.x) < (u[2] + w) / 2); i++) y -= 19; used.push([s.x, y, w]); ox.fillStyle = 'rgba(8,9,11,.78)'; ox.fillRect(s.x - w / 2, y - 14, w, 18); ox.fillStyle = D.RARITY[d.item.rar].color; ox.fillText(n, s.x, y); }
  for (const n of G.npcs) { const s = toScreen(n.x, 2.4, n.z); ox.lineWidth = 3; ox.strokeStyle = 'rgba(8,9,11,.85)'; ox.strokeText(n.name, s.x, s.y); ox.fillStyle = '#fff'; ox.fillText(n.name, s.x, s.y); }
  ox.globalCompositeOperation = 'lighter';
  for (let i = G.bolts.length; i--;) {
    const b = G.bolts[i]; b.t -= dt; if (b.t <= 0) { G.bolts.splice(i, 1); continue; } const a = toScreen(b.a.x, b.a.y, b.a.z), c = toScreen(b.b.x, b.b.y, b.b.z), dx = c.x - a.x, dy = c.y - a.y, n = Math.max(3, Math.ceil(hyp(dx, dy) / 16)), l = hyp(dx, dy) || 1;
    ox.globalAlpha = b.t / .16; ox.beginPath(); ox.moveTo(a.x, a.y); for (let q = 1; q < n; q++) { const o = rnd(-9, 9); ox.lineTo(a.x + dx * q / n - dy / l * o, a.y + dy * q / n + dx / l * o); } ox.lineTo(c.x, c.y); ox.strokeStyle = b.color; ox.lineWidth = b.w * 3; ox.globalAlpha *= .3; ox.stroke(); ox.globalAlpha = b.t / .16; ox.lineWidth = b.w; ox.stroke(); ox.strokeStyle = '#fff'; ox.lineWidth = b.w * .4; ox.stroke();
  }
  ox.globalCompositeOperation = 'source-over';
  for (let i = G.nums.length; i--;) { const n = G.nums[i]; n.t += dt; if (n.t > .8) { G.nums.splice(i, 1); continue; } const s = toScreen(n.x, n.y + n.t * 1.5, n.z), z = (n.big ? 25 : 18) * (n.t < .1 ? .6 + n.t * 5 : 1.1 - Math.min(.1, n.t * .1)); ox.globalAlpha = Math.min(1, (.8 - n.t) * 3.5); ox.font = `700 ${z}px "Barlow Condensed"`; ox.lineWidth = 3.5; ox.strokeStyle = 'rgba(8,9,11,.9)'; ox.strokeText(n.text, s.x, s.y); ox.fillStyle = n.color; ox.fillText(n.text, s.x, s.y); }
  ox.globalAlpha = 1;
}
/** Lowers the resolution a little if the phone can't keep up. */
function tune(dt) { slow = slow * .97 + (dt > .024 ? 1 : 0) * .03; if (slow > .75 && quality > .55 && !G.bot) { quality -= .15; slow = 0; resize(); } }

let prev = 0;
export function frame(now) {
  requestAnimationFrame(frame); if (G.manual) return; tick(Math.min(.05, (now - prev) / 1000 || .016)); prev = now;
}
export function tick(dt) {
  if (document.hidden && !G.manual) return;
  if (G.mode === 'title') { G.t += dt; draw(dt); return; }
  if (G.paused) return;
  let s = dt; if (G.stop > 0) { G.stop -= dt; s = dt * .08; }
  const n = s > .025 ? 2 : 1; for (let i = 0; i < n; i++) if (!G.paused) step(s / n);
  draw(s); G.ui.hud();
}
G.view = () => ({ W, H, cam, R, scene, toScreen, targets });

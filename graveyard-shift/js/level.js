// Builds a floor plan: which squares are open, and where lamps, furniture, monsters and the exit go.
import { rnd, irnd, pick, floorInfo, BOUNTIES, ELITE, THEMES } from './data.js';

export const CELL = 2;
export const WALL = 0, OPEN = 1, PROP = 2;

export class Level {
  constructor(W, H, theme) {
    this.W = W; this.H = H; this.theme = theme;
    this.g = new Uint8Array(W * H);
    this.seen = new Uint8Array(W * H);
    this.flow = new Int16Array(W * H).fill(-1);
    this.props = []; this.lamps = []; this.crates = []; this.chests = []; this.spawns = []; this.rooms = [];
  }
  at(cx, cy) { return cx < 0 || cy < 0 || cx >= this.W || cy >= this.H ? WALL : this.g[cy * this.W + cx]; }
  atPos(x, z) { return this.at(Math.floor(x / CELL), Math.floor(z / CELL)); }
  carve(x, y, w, h) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++)
      if (i > 0 && j > 0 && i < this.W - 1 && j < this.H - 1) this.g[j * this.W + i] = OPEN;
  }
  /** Pushes a circle out of walls and furniture. */
  collide(o, r, fly) {
    const cx = Math.floor(o.x / CELL), cy = Math.floor(o.z / CELL);
    let hit = false;
    for (let j = cy - 1; j <= cy + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) {
      const v = this.at(i, j);
      if (v === OPEN || (fly && v === PROP)) continue;
      const pad = v === PROP ? .25 : 0;
      const nx = Math.max(i * CELL + pad, Math.min(o.x, (i + 1) * CELL - pad)), nz = Math.max(j * CELL + pad, Math.min(o.z, (j + 1) * CELL - pad));
      let dx = o.x - nx, dz = o.z - nz; const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      hit = true;
      if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; o.x += dx * k; o.z += dz * k; }
      else { // Centre is inside the block: leave by the nearest side.
        const l = o.x - i * CELL, t = o.z - j * CELL, m = Math.min(l, CELL - l, t, CELL - t);
        if (m === l) o.x = i * CELL - r; else if (m === CELL - l) o.x = (i + 1) * CELL + r;
        else if (m === t) o.z = j * CELL - r; else o.z = (j + 1) * CELL + r;
      }
    }
    return hit;
  }
  /** Can something at a see b? Only walls block sight. */
  sees(ax, az, bx, bz) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / .2);
    for (let i = 1; i < n; i++) if (this.atPos(ax + (bx - ax) * i / n, az + (bz - az) * i / n) === WALL) return false;
    return true;
  }
  clearWalk(ax, az, bx, bz) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / .6);
    for (let i = 1; i < n; i++) if (this.atPos(ax + (bx - ax) * i / n, az + (bz - az) * i / n) !== OPEN) return false;
    return true;
  }
  /** Distance in squares from one point to everywhere, so monsters can walk around corners. */
  fill(x, z, out = this.flow, max = 999) {
    out.fill(-1);
    const s = Math.floor(z / CELL) * this.W + Math.floor(x / CELL);
    if (s < 0 || s >= out.length) return out;
    const q = [s]; out[s] = 0;
    for (let h = 0; h < q.length; h++) {
      const c = q[h], d = out[c] + 1; if (d > max) continue;
      for (const n of [c - 1, c + 1, c - this.W, c + this.W])
        if (n >= 0 && n < out.length && out[n] < 0 && this.g[n] === OPEN) { out[n] = d; q.push(n); }
    }
    return out;
  }
  stepToward(x, z, f = this.flow) {
    const cx = Math.floor(x / CELL), cy = Math.floor(z / CELL);
    let best = f[cy * this.W + cx]; if (best < 0) best = 9999;
    let to = null;
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      if (this.at(cx + i, cy + j) !== OPEN) continue;
      if (i && j && (this.at(cx + i, cy) !== OPEN || this.at(cx, cy + j) !== OPEN)) continue;
      const v = f[(cy + j) * this.W + cx + i];
      if (v >= 0 && v < best) { best = v; to = [cx + i, cy + j]; }
    }
    return to && { x: (to[0] + .5) * CELL, z: (to[1] + .5) * CELL };
  }
}

const mid = r => ({ x: (r.x + r.w / 2) * CELL, z: (r.y + r.h / 2) * CELL });
const weighted = t => { let s = 0; for (const k in t) s += t[k]; let r = rnd(s); for (const k in t) if ((r -= t[k]) <= 0) return k; };

const FURNITURE = {
  subway: { solo: ['pillar', 'pillar', 'bench'], wall: ['vending', 'bench', 'gate', 'map'] },
  mall: { solo: ['planter', 'kiosk', 'rack', 'dummy'], wall: ['shutter', 'vending', 'rack', 'dummy'] },
  tower: { solo: ['desk', 'server', 'pillar2'], wall: ['server', 'server', 'desk', 'painting'] },
};

export function makeFloor(d) {
  const info = floorInfo(d), T = info.theme;
  const L = info.boss ? bossPlan(T) : plan(T, 8 + Math.min(3, (info.n - 1) % 3 * 2));
  L.info = info; L.depth = d;
  furnish(L, T);
  if (info.boss) {
    const a = L.arena; L.spawns.push({ type: info.boss, x: mid(a).x, z: mid(a).z - 4, boss: 1 });
    L.chests.push(); return L;
  }
  populate(L, T, d);
  return L;
}

function plan(T, want) {
  const L = new Level(46, 46, T), R = L.rooms;
  for (let t = 0; t < 500 && R.length < want; t++) {
    const w = irnd(5, 8), h = irnd(5, 8), x = irnd(2, 43 - w), y = irnd(2, 43 - h);
    if (R.some(r => x < r.x + r.w + 2 && x + w + 2 > r.x && y < r.y + r.h + 2 && y + h + 2 > r.y)) continue;
    // Stay near another room, so corridors are short.
    if (R.length && !R.some(r => Math.hypot(r.x + r.w / 2 - x - w / 2, r.y + r.h / 2 - y - h / 2) < 13)) continue;
    R.push({ x, y, w, h });
  }
  const c = r => [Math.floor(r.x + r.w / 2), Math.floor(r.y + r.h / 2)];
  const dist = (a, b) => { const p = c(a), q = c(b); return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]); };
  const link = (a, b) => {
    const [ax, ay] = c(a), [bx, by] = c(b);
    const hx = Math.min(ax, bx), hw = Math.abs(ax - bx) + 2, vy = Math.min(ay, by), vh = Math.abs(ay - by) + 2;
    if (Math.random() < .5) { L.carve(hx, ay, hw, 2); L.carve(bx, vy, 2, vh); }
    else { L.carve(ax, vy, 2, vh); L.carve(hx, by, hw, 2); }
  };
  R.forEach(r => L.carve(r.x, r.y, r.w, r.h));
  const inn = [R[0]], out = R.slice(1);
  while (out.length) {
    let b = null;
    for (const i of inn) for (const o of out) { const k = dist(i, o); if (!b || k < b[0]) b = [k, i, o]; }
    link(b[1], b[2]); inn.push(b[2]); out.splice(out.indexOf(b[2]), 1);
  }
  for (let i = 0; i < 2; i++) { const a = pick(R), b = R.filter(r => r !== a).sort((p, q) => dist(a, p) - dist(a, q))[1]; if (b) link(a, b); }
  // Start at one end of the map and leave by the other.
  const far = from => { const m = mid(from), f = L.fill(m.x, m.z, new Int16Array(L.g.length)); let best = from, bd = -1; for (const r of R) { const p = c(r), v = f[p[1] * L.W + p[0]]; if (v > bd) { bd = v; best = r; } } return best; };
  const s = far(R[0]), e = far(s);
  L.startRoom = s; L.exitRoom = e; L.start = mid(s); L.exit = { ...mid(e), open: true };
  return L;
}

function bossPlan(T) {
  const L = new Level(24, 32, T);
  const a = { x: 5, y: 4, w: 13, h: 12 }, s = { x: 8, y: 22, w: 7, h: 6 };
  L.rooms.push(s, a); L.carve(a.x, a.y, a.w, a.h); L.carve(s.x, s.y, s.w, s.h); L.carve(10, 15, 3, 8);
  L.startRoom = s; L.exitRoom = a; L.arena = a; L.start = mid(s); L.exit = { x: mid(a).x, z: (a.y + 1.8) * CELL, open: false };
  return L;
}

function furnish(L, T) {
  const F = FURNITURE[T], ex = Math.floor(L.exit.x / CELL), ey = Math.floor(L.exit.z / CELL);
  const near = (x, y) => (Math.abs(x - ex) < 2 && Math.abs(y - ey) < 2) || (Math.abs(x + .5 - L.start.x / CELL) < 2 && Math.abs(y + .5 - L.start.z / CELL) < 2);
  for (const r of L.rooms) {
    // A lamp on the wall behind each room.
    const xs = []; for (let x = r.x; x < r.x + r.w; x++) if (L.at(x, r.y - 1) === WALL) xs.push(x);
    if (xs.length) { const x = xs[Math.floor(xs.length / 2)]; L.lamps.push({ x: (x + .5) * CELL, z: r.y * CELL + .12, y: 1.75 }); if (r.w > 6 && xs.length > 4) { L.lamps.push({ x: (xs[xs.length - 1] + .5) * CELL, z: r.y * CELL + .12, y: 1.75 }); } }
    const free = (x, y) => { for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (L.at(x + i, y + j) !== OPEN) return false; return true; };
    const n = r === L.arena ? 0 : irnd(1, Math.floor(r.w * r.h / 13));
    for (let i = 0, t = 0; i < n && t < 30; t++) {
      const x = irnd(r.x + 1, r.x + r.w - 2), y = irnd(r.y + 1, r.y + r.h - 2);
      if (near(x, y) || !free(x, y)) continue;
      L.g[y * L.W + x] = PROP; L.props.push({ kind: pick(F.solo), x: (x + .5) * CELL, z: (y + .5) * CELL, rot: irnd(0, 3) * Math.PI / 2 }); i++;
    }
    // Things standing against the back wall. They are drawn thin, so nothing is blocked.
    for (const x of xs) if (Math.random() < .42 && !L.lamps.some(l => Math.abs(l.x - (x + .5) * CELL) < 1.5)) L.props.push({ kind: pick(F.wall), x: (x + .5) * CELL, z: r.y * CELL + .32, rot: 0, back: 1 });
    if (r === L.arena) for (const [i, j] of [[2, 3], [10, 3], [2, 8], [10, 8]]) { L.g[(r.y + j) * L.W + r.x + i] = PROP; L.props.push({ kind: T === 'tower' ? 'pillar2' : 'pillar', x: (r.x + i + .5) * CELL, z: (r.y + j + .5) * CELL, rot: 0 }); }
    for (let i = irnd(1, 3); i--;) {
      const x = pick([r.x, r.x + r.w - 1]), y = irnd(r.y, r.y + r.h - 1);
      if (L.at(x, y) === OPEN && !near(x, y)) L.crates.push({ x: (x + rnd(.3, .7)) * CELL, z: (y + rnd(.3, .7)) * CELL });
    }
  }
}

function populate(L, T, d) {
  const foes = THEMES[T].foes, rooms = L.rooms.filter(r => r !== L.startRoom);
  const spot = r => { for (let t = 0; t < 40; t++) { const x = rnd(r.x + .4, r.x + r.w - .4), y = rnd(r.y + .4, r.y + r.h - .4); if (L.at(Math.floor(x), Math.floor(y)) === OPEN) return { x: x * CELL, z: y * CELL }; } return mid(r); };
  const boss = pick(rooms);
  rooms.forEach((r, i) => {
    let budget = r.w * r.h / 7.5 + Math.min(3, d * .3);
    while (budget > 0) {
      const type = weighted(d === 1 ? { strap: 5, rat: 4, doom: .8 } : foes);
      if (type === 'rat') { const p = spot(r); for (let k = 0; k < 4; k++) L.spawns.push({ type, x: p.x + rnd(-.8, .8), z: p.z + rnd(-.8, .8) }); budget -= 1.8; }
      else { L.spawns.push({ type, ...spot(r) }); budget -= type === 'heavy' ? 2 : 1; }
    }
    if (r === boss) L.spawns.push({ type: weighted({ ...foes, rat: 0, gas: 0 }), ...spot(r), elite: pick(Object.keys(ELITE)), bounty: pick(BOUNTIES) });
    else if (Math.random() < .2 + d * .015) L.spawns.push({ type: weighted({ ...foes, rat: 0, gas: 0 }), ...spot(r), elite: pick(Object.keys(ELITE)) });
    if (Math.random() < .3 || i === 0) { const p = spot(r); L.chests.push(p); }
  });
}

/** The street above ground. Hand-made. */
export function makeHub() {
  const L = new Level(20, 17, 'hub');
  L.carve(3, 5, 14, 8);
  L.rooms.push({ x: 3, y: 5, w: 14, h: 8 });
  L.start = { x: 20, z: 19.4 }; L.hub = true;
  L.exit = { x: 28.5, z: 13.4, open: true, stairs: true };
  L.npcs = [{ id: 'dot', name: 'Dot', x: 13.2, z: 12.6 }, { id: 'manny', name: 'Manny', x: 21, z: 12.4 }];
  const block = (x, y) => { L.g[y * L.W + x] = PROP; };
  block(5, 9); block(6, 9); L.props.push({ kind: 'taxi', x: 12, z: 19, rot: Math.PI / 2 });
  block(14, 11); block(15, 11); L.props.push({ kind: 'van', x: 30, z: 23, rot: Math.PI / 2 });
  L.props.push({ kind: 'hydrant', x: 24.4, z: 20.6, rot: 0 }, { kind: 'dumpster', x: 7.6, z: 11.2, rot: 0 }, { kind: 'bench2', x: 17.2, z: 11, rot: 0 });
  block(3, 5);
  L.lamps.push({ x: 8.5, z: 16, y: 3.6, street: 1 }, { x: 24.4, z: 16, y: 3.6, street: 1 });
  return L;
}

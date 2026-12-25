// Everything you see in the world, built in code: people, monsters, furniture, walls and floors.
import * as T from '../lib/three.module.min.js';
import { CELL, WALL, OPEN, PROP } from './level.js';
import { THEMES } from './data.js';

/* ---------- Shape helpers ---------- */

const Q = new T.Quaternion(), E = new T.Euler(), M = new T.Matrix4(), C = new T.Color();
const base = {
  box: new T.BoxGeometry(1, 1, 1), ball: new T.SphereGeometry(.5, 12, 9), cyl: new T.CylinderGeometry(.5, .5, 1, 12),
  cone: new T.ConeGeometry(.5, 1, 10), cap: new T.CapsuleGeometry(.5, 1, 4, 10), taper: new T.CylinderGeometry(.36, .5, 1, 10),
  ring: new T.TorusGeometry(.5, .09, 6, 18), dome: new T.SphereGeometry(.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2),
};
/**
 * Joins many coloured shapes into one mesh, so a whole character is only a few draws.
 * Each part: [shape, colour, x, y, z, width, height, depth, rotX, rotY, rotZ, glows].
 */
function join(parts) {
  const out = { lit: null, glow: null };
  for (const g of ['lit', 'glow']) {
    const ps = parts.filter(p => !!p[11] === (g === 'glow')); if (!ps.length) continue;
    let n = 0; const src = ps.map(p => { const s = base[p[0]]; const q = s.flat || (s.flat = s.toNonIndexed()); n += q.attributes.position.count; return q; });
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
    let o = 0;
    ps.forEach((p, i) => {
      const [, c, x = 0, y = 0, z = 0, w = 1, h = 1, d = 1, rx = 0, ry = 0, rz = 0] = p;
      M.compose(new T.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), new T.Vector3(w, h, d));
      const geo = src[i].clone().applyMatrix4(M), k = geo.attributes.position.count;
      pos.set(geo.attributes.position.array, o * 3); nor.set(geo.attributes.normal.array, o * 3);
      C.set(c); for (let j = 0; j < k; j++) { col[(o + j) * 3] = C.r; col[(o + j) * 3 + 1] = C.g; col[(o + j) * 3 + 2] = C.b; }
      o += k; geo.dispose();
    });
    const b = new T.BufferGeometry();
    b.setAttribute('position', new T.BufferAttribute(pos, 3)); b.setAttribute('normal', new T.BufferAttribute(nor, 3)); b.setAttribute('color', new T.BufferAttribute(col, 3));
    b.keep = true; out[g] = b;
  }
  return out;
}
const glowMat = new T.MeshBasicMaterial({ vertexColors: true });
const cache = new Map();
const shape = (key, make) => { if (!cache.has(key)) cache.set(key, join(make())); return cache.get(key); };
function meshOf(j, mat) {
  const m = j.lit ? new T.Mesh(j.lit, mat) : new T.Group();
  if (j.lit) { m.castShadow = true; m.receiveShadow = false; }
  if (j.glow) m.add(new T.Mesh(j.glow, glowMat));
  return m;
}
const litMat = () => new T.MeshLambertMaterial({ vertexColors: true });

/* ---------- People ---------- */

// Each look lists colours, plus extra parts for the body, head and right hand.
const LOOKS = {
  bouncer: {
    skin: 0xb97a55, top: 0x23262d, pants: 0x1a1c22, shoe: 0x0c0c0e, wide: 1.28,
    body: [['box', 0xe9e6df, 0, .2, .21, .2, .42, .06], ['box', 0xffc21a, -.17, .32, .23, .1, .07, .05], ['cyl', 0x3a3f49, 0, -.17, 0, .6, .09, .42], ['box', 0xffc21a, 0, .22, -.23, .4, .1, .03]],
    head: [['ball', 0x3a2418, 0, -.1, .06, .42, .28, .4], ['box', 0x111111, 0, .05, .2, .36, .08, .06], ['ball', 0xb97a55, 0, .08, 0, .46, .4, .46]],
    weapon: [['cyl', 0x6b4a2c, 0, .1, 0, .07, .4, .07], ['taper', 0xc48a4a, 0, .62, 0, .2, .8, .2, Math.PI], ['cyl', 0x8d949c, 0, .8, 0, .19, .05, .19], ['cyl', 0x8d949c, 0, .66, 0, .185, .05, .185]],
  },
  courier: {
    skin: 0xe0ac86, top: 0xd8342c, pants: 0x2b3140, shoe: 0xf4f1ea, wide: .95,
    body: [['box', 0x1f8f7a, 0, .16, -.3, .56, .56, .32], ['box', 0xf6f2e4, 0, .22, -.47, .38, .1, .02], ['box', 0xf6f2e4, 0, .02, .19, .5, .06, .1], ['box', 0x1c1c20, -.02, .14, .2, .08, .56, .06, 0, 0, .6]],
    head: [['dome', 0xffc21a, 0, .06, -.02, .58, .5, .64], ['box', 0x26262a, 0, .13, 0, .1, .4, .5], ['box', 0x9fe8ff, 0, .02, .2, .36, .11, .1, 0, 0, 0, 1], ['box', 0x222222, 0, -.13, .19, .3, .12, .08]],
    weapon: [['box', 0xffc21a, 0, .12, .06, .13, .22, .3], ['box', 0x2a2d33, 0, .2, .3, .1, .13, .34], ['cyl', 0x9aa1a8, 0, .2, .5, .06, .12, .06, Math.PI / 2], ['box', 0x2a2d33, 0, -.04, 0, .09, .2, .1], ['cyl', 0x2a2d33, 0, .02, .2, .18, .07, .18]],
  },
  spark: {
    skin: 0x8a5a3c, top: 0xff7a1f, pants: 0x27406b, shoe: 0x33261c, wide: 1,
    body: [['box', 0xe8ff5a, -.13, .18, .2, .06, .56, .05, 0, 0, 0, 1], ['box', 0xe8ff5a, .13, .18, .2, .06, .56, .05, 0, 0, 0, 1], ['box', 0xe8ff5a, 0, .1, -.205, .5, .07, .04, 0, 0, 0, 1], ['cyl', 0x5a3d24, 0, -.17, 0, .6, .12, .44], ['box', 0x5a3d24, .27, -.2, .06, .12, .2, .2], ['box', 0x2d3138, 0, .2, -.27, .34, .4, .14], ['box', 0x6fe0ff, 0, .28, -.35, .2, .07, .02, 0, 0, 0, 1]],
    head: [['dome', 0xf4f1ea, 0, .07, 0, .58, .48, .6], ['cyl', 0xf4f1ea, 0, .08, .05, .62, .04, .68], ['ball', 0xfff3b0, 0, .22, .27, .14, .12, .08, 0, 0, 0, 1], ['ball', 0x1c120c, 0, -.02, -.13, .5, .4, .34]],
    weapon: [['cyl', 0x24272d, 0, .12, 0, .1, .42, .1], ['cyl', 0x4a505a, 0, .5, 0, .08, .4, .08], ['ring', 0x6fe0ff, 0, .52, 0, .26, .26, .26, Math.PI / 2, 0, 0, 1], ['ring', 0x6fe0ff, 0, .64, 0, .2, .2, .2, Math.PI / 2, 0, 0, 1], ['ball', 0xe4fbff, 0, .78, 0, .17, .17, .17, 0, 0, 0, 1]],
  },
  strap: {
    skin: 0x8fa08a, top: 0x4a5a6b, pants: 0x33363c, shoe: 0x1a1a1a, wide: .95, claws: 1,
    body: [['box', 0xd8d4c4, 0, .22, .19, .16, .36, .06], ['box', 0x7d1f24, 0, .16, .22, .07, .36, .03], ['ball', 0x5c1216, .14, .02, .2, .22, .24, .08]],
    head: [['ball', 0x2b2a26, 0, .08, -.06, .48, .42, .44], ['ball', 0xffe27a, -.09, .03, .2, .08, .08, .06, 0, 0, 0, 1], ['ball', 0xffe27a, .09, .03, .2, .08, .08, .06, 0, 0, 0, 1], ['box', 0x2a0a0c, 0, -.12, .2, .18, .09, .05]],
  },
  doom: {
    skin: 0x9b8f86, top: 0x5b3a63, pants: 0x4b2f52, shoe: 0x15121a, wide: 1, robe: 0x4a2d52,
    body: [['box', 0xe7d9b0, 0, .1, .24, .44, .5, .04], ['box', 0xb3202a, 0, .2, .27, .34, .06, .02], ['box', 0xb3202a, 0, .08, .27, .28, .06, .02], ['box', 0xb3202a, 0, -.04, .27, .32, .06, .02]],
    head: [['cone', 0x5b3a63, 0, .16, -.05, .6, .62, .6, -.15], ['ball', 0xff6bd0, -.09, .02, .19, .09, .09, .08, 0, 0, 0, 1], ['ball', 0xff6bd0, .09, .02, .19, .09, .09, .08, 0, 0, 0, 1], ['ball', 0xc9c2b8, 0, -.17, .13, .3, .4, .2]],
    weapon: [['cyl', 0x5b4632, 0, .3, 0, .07, 1.5, .07], ['ball', 0xff6bd0, 0, 1.12, 0, .26, .26, .26, 0, 0, 0, 1], ['ring', 0xb08a3a, 0, 1.12, 0, .42, .42, .42]],
  },
  heavy: {
    skin: 0xa4705c, top: 0x7a4a2c, pants: 0x3c3a36, shoe: 0x1b1916, wide: 1.55, claws: 1,
    body: [['box', 0xd98a2b, 0, .1, .22, .7, .12, .08], ['box', 0x8c1f2a, -.1, .22, -.38, .66, .62, .34], ['box', 0xd9c08a, -.1, .22, -.56, .5, .06, .02], ['box', 0x2f5d73, .16, .66, -.34, .5, .3, .3], ['ball', 0xa4705c, 0, .02, .16, .72, .56, .5]],
    head: [['box', 0x3a2015, 0, .18, 0, .5, .14, .5], ['ball', 0xff4a2a, -.1, .03, .2, .09, .07, .06, 0, 0, 0, 1], ['ball', 0xff4a2a, .1, .03, .2, .09, .07, .06, 0, 0, 0, 1], ['box', 0xe8e0c8, -.09, -.12, .22, .05, .13, .05], ['box', 0xe8e0c8, .09, -.12, .22, .05, .13, .05]],
  },
  manq: {
    skin: 0xf3ece6, top: 0xff5fb8, pants: 0xf3ece6, shoe: 0xf3ece6, wide: .82, claws: 1,
    body: [['cyl', 0x9aa0a8, 0, -.2, 0, .44, .03, .34], ['box', 0xfff06a, .2, .2, .22, .14, .2, .02], ['box', 0x9a8f88, -.12, .3, .2, .02, .3, .04, 0, 0, .5]],
    head: [['ball', 0xf3ece6, 0, .04, 0, .42, .54, .44], ['box', 0x29211f, 0, .04, .21, .03, .4, .04, 0, 0, .25], ['box', 0xff2e63, .02, .06, .215, .22, .035, .04, 0, 0, .1, 1]],
  },
  gas: {
    skin: 0x6e6a5a, top: 0x5a5d38, pants: 0x3a3a2a, shoe: 0x17160f, wide: .95, claws: 1,
    body: [['cyl', 0xd2342a, -.17, .2, -.28, .28, .66, .28], ['cyl', 0xd2342a, .17, .2, -.28, .28, .66, .28], ['cyl', 0xffd447, 0, .24, -.28, .64, .07, .34], ['ball', 0xffa23a, 0, .14, .2, .28, .28, .16, 0, 0, 0, 1]],
    head: [['ball', 0x2f3126, 0, .03, 0, .5, .52, .5], ['cyl', 0x15150f, 0, -.12, .24, .2, .16, .2, Math.PI / 2], ['ball', 0xb6ff5a, -.11, .07, .19, .15, .15, .1, 0, 0, 0, 1], ['ball', 0xb6ff5a, .11, .07, .19, .15, .15, .1, 0, 0, 0, 1]],
  },
  suit: {
    skin: 0xa3222a, top: 0x15171d, pants: 0x15171d, shoe: 0x050506, wide: 1.05, claws: 1,
    body: [['box', 0xf2efe8, 0, .22, .2, .2, .38, .05], ['box', 0xffc21a, 0, .16, .235, .07, .36, .03], ['box', 0x2a2e38, -.13, .2, .21, .07, .42, .06, 0, 0, -.2], ['box', 0x2a2e38, .13, .2, .21, .07, .42, .06, 0, 0, .2]],
    head: [['cone', 0x2a1210, -.17, .27, .03, .13, .36, .13, .3, 0, .5], ['cone', 0x2a1210, .17, .27, .03, .13, .36, .13, .3, 0, -.5], ['ball', 0xffe05a, -.09, .04, .2, .1, .06, .06, 0, 0, .3, 1], ['ball', 0xffe05a, .09, .04, .2, .1, .06, .06, 0, 0, -.3, 1], ['box', 0x0e0a0a, 0, .16, -.05, .46, .12, .4]],
  },
  conductor: {
    skin: 0x7f8f86, top: 0x1d3550, pants: 0x14263b, shoe: 0x0b0d10, wide: 1.35, robe: 0x18304a,
    body: [['box', 0xffc21a, -.12, .24, .22, .05, .05, .05, 0, 0, 0, 1], ['box', 0xffc21a, -.12, .1, .22, .05, .05, .05, 0, 0, 0, 1], ['box', 0xffc21a, .12, .24, .22, .05, .05, .05, 0, 0, 0, 1], ['box', 0xffc21a, .12, .1, .22, .05, .05, .05, 0, 0, 0, 1], ['box', 0xc9a03a, -.4, .4, 0, .24, .07, .3], ['box', 0xc9a03a, .4, .4, 0, .24, .07, .3]],
    head: [['cyl', 0x1d3550, 0, .22, 0, .6, .2, .6], ['cyl', 0x0b0d10, 0, .13, .1, .62, .05, .68], ['box', 0xffc21a, 0, .22, .3, .16, .1, .04, 0, 0, 0, 1], ['ball', 0xaaffdd, -.1, .02, .2, .12, .1, .08, 0, 0, 0, 1], ['ball', 0xaaffdd, .1, .02, .2, .12, .1, .08, 0, 0, 0, 1], ['box', 0xd8d4c4, 0, -.12, .2, .26, .07, .06]],
    weapon: [['cyl', 0x3a3f47, 0, .3, 0, .08, 1.3, .08], ['box', 0x9aa3ad, 0, .92, .16, .1, .12, .5], ['ball', 0xaaffdd, 0, .98, 0, .24, .24, .24, 0, 0, 0, 1]],
  },
  manager: {
    skin: 0xf3ece6, top: 0x8f1f5c, pants: 0x3a1029, shoe: 0x120510, wide: 1.25, claws: 1,
    body: [['box', 0xf4f1ea, 0, .22, .2, .22, .4, .05], ['box', 0xff5fb8, 0, .3, .24, .2, .1, .04, 0, 0, 0, 1], ['box', 0xfff06a, -.2, .22, .23, .16, .1, .02, 0, 0, 0, 1], ['cap', 0xf3ece6, -.5, .34, -.16, .14, .5, .14, 0, 0, 1], ['cap', 0xf3ece6, .5, .34, -.16, .14, .5, .14, 0, 0, -1], ['cap', 0xf3ece6, -.5, .02, -.16, .14, .5, .14, 0, 0, 2], ['cap', 0xf3ece6, .5, .02, -.16, .14, .5, .14, 0, 0, -2]],
    head: [['ball', 0xf3ece6, 0, .04, 0, .44, .58, .46], ['ball', 0xffd86a, 0, .2, -.08, .56, .46, .5], ['box', 0xff2e63, 0, .06, .22, .26, .05, .05, 0, 0, 0, 1], ['box', 0xff2e63, 0, -.12, .21, .2, .05, .05, 0, 0, 0, 1]],
  },
  landlord: {
    skin: 0xb3161c, top: 0x101015, pants: 0x101015, shoe: 0x050505, wide: 1.5, claws: 1,
    body: [['box', 0xf2efe8, 0, .22, .2, .24, .4, .05], ['box', 0xff3b1f, 0, .14, .235, .09, .42, .04, 0, 0, 0, 1], ['ball', 0x5a3b22, -.38, .4, -.02, .5, .3, .56], ['ball', 0x5a3b22, .38, .4, -.02, .5, .3, .56], ['box', 0x5a3b22, 0, -.06, -.26, .72, .9, .12], ['cyl', 0xffc21a, .14, .02, .24, .13, .03, .13, Math.PI / 2, 0, 0, 1]],
    head: [['cone', 0x1c0b08, -.26, .34, -.02, .18, .62, .18, -.2, 0, .75], ['cone', 0x1c0b08, .26, .34, -.02, .18, .62, .18, -.2, 0, -.75], ['ball', 0xffe05a, -.1, .04, .21, .13, .07, .06, 0, 0, .35, 1], ['ball', 0xffe05a, .1, .04, .21, .13, .07, .06, 0, 0, -.35, 1], ['box', 0x14090a, 0, -.2, .14, .16, .22, .12], ['cyl', 0xe8d2a0, .14, -.1, .3, .05, .24, .05, Math.PI / 2], ['ball', 0xff7a2a, .14, -.1, .43, .07, .07, .07, 0, 0, 0, 1]],
    weapon: [['cyl', 0x18100c, 0, .3, 0, .08, 1.5, .08], ['ring', 0xffc21a, 0, 1.12, 0, .36, .36, .36, 0, 0, 0, 1], ['box', 0xffc21a, .12, .92, 0, .16, .06, .05, 0, 0, 0, 1], ['box', 0xffc21a, .12, .8, 0, .12, .06, .05, 0, 0, 0, 1]],
  },
  dot: {
    skin: 0xd9a07c, top: 0x3fb8a5, pants: 0x3fb8a5, shoe: 0xf4f1ea, wide: .92, robe: 0x3fb8a5,
    body: [['box', 0xf4f1ea, 0, .04, .22, .34, .62, .05], ['box', 0xf4f1ea, 0, .42, .1, .4, .06, .24]],
    head: [['ball', 0xc2452d, 0, .1, -.07, .54, .5, .46], ['ball', 0xc2452d, 0, .36, -.06, .26, .22, .26], ['box', 0xf4f1ea, 0, .27, .1, .3, .08, .1]],
    weapon: [['cyl', 0x22262c, 0, .02, .1, .2, .24, .2], ['cyl', 0xff9a3c, 0, .16, .1, .2, .05, .2, 0, 0, 0, 1]],
  },
  manny: {
    skin: 0xa8734c, top: 0x39506b, pants: 0x39506b, shoe: 0x20180f, wide: 1.22,
    body: [['box', 0x9c3b2c, 0, .34, 0, .62, .14, .4], ['box', 0xf0c36a, .16, .16, .22, .12, .1, .03]],
    head: [['dome', 0x9c3b2c, 0, .08, 0, .52, .4, .52], ['box', 0x9c3b2c, 0, .1, .28, .34, .04, .2], ['box', 0x201512, 0, -.1, .2, .28, .09, .07]],
    weapon: [['box', 0xaab2ba, 0, .3, 0, .08, .6, .05], ['ring', 0xaab2ba, 0, .64, 0, .24, .24, .3]],
  },
};
const SIZE = { heavy: 1.42, conductor: 1.75, manager: 1.8, landlord: 2.15, doom: 1.08, manq: 1.05 };

/** A character with a body, two arms and two legs that can be posed. */
export function person(kind) {
  const L = LOOKS[kind], w = L.wide, mat = litMat(), root = new T.Group(), hip = new T.Group();
  const body = meshOf(shape(kind + 'b', () => [
    ['cap', L.top, 0, .14, 0, .5 * w, .34, .38 * Math.sqrt(w)], ['cyl', L.pants, 0, -.2, 0, .44 * w, .16, .34 * Math.sqrt(w)],
    ['ball', L.skin, 0, .74, .02, .44, .48, .44], ['cyl', L.skin, 0, .5, 0, .16, .14, .16],
    ...(L.robe ? [['taper', L.robe, 0, -.42, 0, .8 * w, .7, .7 * w]] : []),
    ...L.body, ...L.head.map(p => { const q = [...p]; q[3] += .72; return q; }),
  ]), mat);
  const arm = s => {
    const m = meshOf(shape(kind + 'a', () => [
      ['cap', L.top, 0, -.16, 0, .17 * Math.sqrt(w), .2, .18 * Math.sqrt(w)], ['cap', L.claws ? L.skin : L.top, 0, -.38, .03, .13 * Math.sqrt(w), .16, .14 * Math.sqrt(w)], ['ball', L.skin, 0, -.54, .05, .17 * Math.sqrt(w), .18, .17 * Math.sqrt(w)],
      ...(L.claws ? [['cone', 0x1a1412, -.04, -.66, .08, .05, .16, .05, Math.PI], ['cone', 0x1a1412, .04, -.66, .08, .05, .16, .05, Math.PI]] : []),
    ]), mat);
    m.position.set(s * (.27 * w + .06), .38, 0); body.add(m); return m;
  };
  const leg = s => {
    const m = meshOf(shape(kind + 'l', () => [['cap', L.pants, 0, -.32, 0, .2 * Math.sqrt(w), .34, .22 * Math.sqrt(w)], ['box', L.shoe, 0, -.69, .06, .19 * Math.sqrt(w), .13, .34]]), mat);
    m.position.set(s * .13 * w, -.2, 0); hip.add(m); return m;
  };
  const r = { root, hip, body, mat, kind, aL: arm(1), aR: arm(-1), lL: leg(1), lR: leg(-1), size: SIZE[kind] || 1.05, seed: Math.random() * 9 };
  if (L.weapon) { r.gun = kind === 'courier'; const wm = meshOf(shape(kind + 'w', () => L.weapon), mat); wm.position.set(0, -.54, .06); wm.rotation.x = r.gun ? Math.PI / 2 : 1.15; r.aR.add(wm); r.weapon = wm; }
  hip.position.y = .96; hip.add(body); root.add(hip); root.scale.setScalar(r.size);
  r.zombie = ['strap', 'manq', 'gas'].includes(kind);
  return r;
}
/** Poses a character. walk 0..1 is how fast it moves, atk 0..1 is how far through a swing it is. */
export function pose(r, t, walk, atk, opt = {}) {
  if (r.custom) return r.custom(t, walk, atk);
  const s = Math.sin(t * 10 + r.seed), a = walk * .75;
  r.lL.rotation.x = s * a; r.lR.rotation.x = -s * a;
  r.hip.position.y = .96 + Math.abs(Math.cos(t * 10 + r.seed)) * .06 * walk + Math.sin(t * 2 + r.seed) * .012;
  r.hip.rotation.set(walk * .12, 0, 0);
  if (r.zombie) { r.aL.rotation.x = -1.25 + s * .12; r.aR.rotation.x = -1.05 - s * .15; r.body.rotation.z = Math.sin(t * 3 + r.seed) * .08; }
  else { r.aL.rotation.x = -s * a * .8 - .1; r.aR.rotation.x = r.gun ? -1.45 : s * a * .5 - .5; }
  r.aL.rotation.z = .12; r.aR.rotation.z = -.12; r.body.rotation.y = 0;
  if (atk > 0) {
    if (r.gun) { r.aR.rotation.x = -1.45 - (1 - atk) * .35; r.body.rotation.y = .1; }
    else {
      const w = atk < .4 ? atk / .4 : 1 - (atk - .4) / .6, k = atk < .4 ? -w : 1;
      r.aR.rotation.x = atk < .4 ? -.6 - 2.1 * w : -2.7 + 2.6 * Math.min(1, (atk - .4) / .25);
      r.body.rotation.y = k * .55 * w; if (r.zombie || opt.both) r.aL.rotation.x = r.aR.rotation.x;
    }
  }
  if (opt.spin) { r.body.rotation.y = t * 22; r.aR.rotation.set(-.4, 0, -1.4); r.aL.rotation.set(-.4, 0, 1.4); }
  if (opt.cheer) { r.aL.rotation.x = r.aR.rotation.x = -2.9; }
  if (opt.roll > 0) { r.hip.rotation.x = opt.roll * Math.PI * 2; r.hip.position.y = .62; r.lL.rotation.x = r.lR.rotation.x = -1.4; }
}

function rat() {
  const mat = litMat(), root = new T.Group();
  const b = meshOf(shape('rat', () => [['ball', 0x4d4038, 0, .28, -.05, .44, .4, .8], ['ball', 0x5c4c42, 0, .32, .4, .3, .28, .42], ['cone', 0x8a6a60, 0, .28, .62, .14, .2, .14, Math.PI / 2], ['ball', 0x8a6a60, -.13, .48, .32, .16, .18, .06], ['ball', 0x8a6a60, .13, .48, .32, .16, .18, .06],
    ['ball', 0xff3524, -.08, .38, .55, .08, .08, .08, 0, 0, 0, 1], ['ball', 0xff3524, .08, .38, .55, .08, .08, .08, 0, 0, 0, 1], ['cone', 0x8a6a60, 0, .24, -.75, .09, .8, .09, -Math.PI / 2 - .15]]), mat);
  root.add(b); root.scale.setScalar(1.1);
  const r = { root, body: b, mat, seed: Math.random() * 9 };
  r.custom = (t, walk, atk) => { b.position.y = Math.abs(Math.sin(t * 16 + r.seed)) * .14 * walk; b.rotation.y = Math.sin(t * 16 + r.seed) * .16 * walk; b.rotation.x = atk > 0 ? -Math.sin(atk * Math.PI) * .7 : 0; b.position.z = atk > .4 ? .3 : 0; };
  return r;
}
function drone() {
  const mat = litMat(), root = new T.Group();
  const b = meshOf(shape('drone', () => [['ball', 0x22252c, 0, 0, 0, .74, .62, .74], ['ring', 0x6d747e, 0, 0, 0, 1.15, 1.15, .9, Math.PI / 2], ['ball', 0xf6efe6, 0, 0, .2, .5, .46, .4], ['ball', 0xff2a1a, 0, 0, .34, .28, .28, .2, 0, 0, 0, 1], ['ball', 0x100404, 0, 0, .43, .1, .2, .08],
    ['box', 0x9a1f1f, .2, -.4, 0, .05, .4, .05], ['box', 0x9a1f1f, -.14, -.44, .08, .05, .5, .05], ['box', 0x9a1f1f, 0, -.42, -.16, .05, .36, .05], ['box', 0x3a3f47, .62, .04, 0, .3, .05, .22], ['box', 0x3a3f47, -.62, .04, 0, .3, .05, .22]]), mat);
  root.add(b);
  const r = { root, body: b, mat, seed: Math.random() * 9 };
  r.custom = (t, walk, atk) => { b.position.y = 1.35 + Math.sin(t * 3 + r.seed) * .14; b.rotation.x = walk * .25; b.scale.setScalar(1 + (atk > 0 ? Math.sin(atk * Math.PI) * .25 : 0)); };
  return r;
}
export const creature = k => k === 'rat' ? rat() : k === 'drone' ? drone() : person(k);

/* ---------- Furniture ---------- */

const PROPS = {
  pillar: () => [['box', 0x8d9a92, 0, 1.1, 0, .9, 2.2, .9], ['box', 0x1f6b57, 0, 1.55, 0, .94, .34, .94], ['box', 0x5b655f, 0, .1, 0, 1.15, .2, 1.15], ['box', 0x5b655f, 0, 2.2, 0, 1.1, .16, 1.1]],
  pillar2: () => [['box', 0x2b2224, 0, 1.2, 0, 1, 2.4, 1], ['box', 0xc79a3a, 0, .12, 0, 1.25, .24, 1.25], ['box', 0xc79a3a, 0, 2.4, 0, 1.25, .2, 1.25], ['box', 0xff4a22, 0, 1.2, .51, .1, 1.7, .02, 0, 0, 0, 1], ['box', 0xff4a22, 0, 1.2, -.51, .1, 1.7, .02, 0, 0, 0, 1]],
  bench: () => [['box', 0xa9682f, 0, .45, 0, 1.6, .1, .5], ['box', 0xa9682f, 0, .8, -.24, 1.6, .3, .08, -.15], ['box', 0x33383d, -.6, .22, 0, .1, .45, .45], ['box', 0x33383d, .6, .22, 0, .1, .45, .45], ['box', 0xe8e2d0, .3, .52, .05, .4, .02, .3, 0, .4]],
  vending: () => [['box', 0x8f1d24, 0, 1, 0, 1.15, 2, .6], ['box', 0xbdf5ff, -.14, 1.15, .31, .72, 1.3, .02, 0, 0, 0, 1], ['box', 0xff6a3d, -.32, 1.45, .325, .14, .22, .02], ['box', 0x2f7a4a, -.1, 1.45, .325, .14, .22, .02], ['box', 0x2a4d8f, .1, 1.45, .325, .14, .22, .02], ['box', 0xffc21a, -.32, 1, .325, .14, .22, .02], ['box', 0x8f1d24, .1, 1, .325, .14, .22, .02], ['box', 0x16181c, 0, .32, .31, .8, .22, .02], ['box', 0xffc21a, .42, 1.2, .32, .12, .3, .03, 0, 0, 0, 1]],
  gate: () => [['box', 0x9aa3ab, -.6, .55, 0, .2, 1.1, .8], ['box', 0x9aa3ab, .6, .55, 0, .2, 1.1, .8], ['cyl', 0xc9d0d6, 0, .8, .05, .07, 1, .07, 0, 0, Math.PI / 2], ['cyl', 0xc9d0d6, 0, .55, .2, .07, 1, .07, 0, 0, Math.PI / 2], ['box', 0x5affa0, .6, 1.12, .2, .14, .03, .14, 0, 0, 0, 1], ['box', 0xff3a2a, -.6, 1.12, .2, .14, .03, .14, 0, 0, 0, 1]],
  map: () => [['box', 0x2a2f34, 0, 1.3, -.2, 1.5, 1.1, .08], ['box', 0xefeadb, 0, 1.3, -.15, 1.36, .96, .02], ['box', 0xd8342c, -.1, 1.3, -.13, 1.1, .07, .02, 0, 0, .3], ['box', 0x2a6fd8, .1, 1.3, -.128, 1, .07, .02, 0, 0, -.5], ['box', 0xffc21a, 0, 1.45, -.126, 1.1, .07, .02]],
  planter: () => [['cyl', 0xd8cfc4, 0, .3, 0, 1.3, .6, 1.3], ['cyl', 0x3a2a20, 0, .6, 0, 1.15, .04, 1.15], ['cyl', 0x6b4a34, 0, 1, 0, .12, .9, .12], ['ball', 0x3f6b46, 0, 1.6, 0, 1.1, .8, 1.1], ['ball', 0x4f8356, .3, 1.35, .3, .6, .5, .6], ['ball', 0x35593b, -.35, 1.4, -.1, .6, .5, .6]],
  kiosk: () => [['box', 0xf0ebe4, 0, .5, 0, 1.4, 1, 1.4], ['box', 0x23b5a8, 0, 1.03, 0, 1.55, .08, 1.55], ['box', 0x8d8790, -.6, 1.6, -.6, .07, 1.1, .07], ['box', 0x8d8790, .6, 1.6, -.6, .07, 1.1, .07], ['box', 0xff5fb8, 0, 2.05, -.6, 1.4, .34, .08, 0, 0, 0, 1], ['box', 0xffe27a, -.3, 1.16, .2, .3, .2, .3], ['box', 0xff8a5c, .2, 1.14, .1, .26, .16, .4]],
  rack: () => [['cyl', 0xb9bec6, 0, 1.2, 0, .05, 1.5, .05, 0, 0, Math.PI / 2], ['cyl', 0xb9bec6, -.7, .6, 0, .05, 1.2, .05], ['cyl', 0xb9bec6, .7, .6, 0, .05, 1.2, .05], ...[0xff5fb8, 0x3fc6d8, 0xffd447, 0xefe8e0, 0x7c5cff, 0xff8a5c].map((c, i) => ['box', c, -.5 + i * .2, .85, 0, .13, .66, .42])],
  dummy: () => [['cyl', 0x9aa0a8, 0, .04, 0, .6, .08, .6], ['cyl', 0xf3ece6, -.1, .5, 0, .15, .9, .15], ['cyl', 0xf3ece6, .1, .5, 0, .15, .9, .15], ['cap', 0x3fc6d8, 0, 1.2, 0, .44, .36, .32], ['ball', 0xf3ece6, 0, 1.78, 0, .3, .38, .32], ['cap', 0xf3ece6, .32, 1.2, 0, .11, .34, .11, 0, 0, .5]],
  shutter: () => [['box', 0x77707e, 0, 1.05, -.16, 1.8, 2.1, .1], ...[0, 1, 2, 3, 4, 5, 6].map(i => ['box', 0x918a99, 0, .2 + i * .28, -.1, 1.7, .05, .04]), ['box', 0x35e0d0, 0, 2.05, -.05, 1.2, .16, .05, 0, 0, 0, 1]],
  desk: () => [['box', 0x5a3a26, 0, .72, 0, 1.6, .1, .9], ['box', 0x3a251a, -.6, .36, 0, .35, .7, .8], ['box', 0x3a251a, .6, .36, 0, .35, .7, .8], ['box', 0x15171b, 0, 1.12, -.1, .7, .46, .06], ['box', 0xff5a3a, 0, 1.12, -.06, .62, .38, .02, 0, 0, 0, 1], ['box', 0xefe9dc, .5, .78, .2, .3, .02, .4, 0, .3], ['cyl', 0xd8d2c4, -.5, .84, .2, .13, .16, .13]],
  server: () => [['box', 0x14161b, 0, 1.05, 0, 1.1, 2.1, .7], ...[0, 1, 2, 3, 4, 5].map(i => ['box', 0x262a32, 0, .3 + i * .31, .36, .96, .24, .02]), ...[0, 1, 2, 3, 4, 5].map(i => ['box', i % 3 ? 0xff4a22 : 0xffc21a, -.3 + (i * 37 % 5) * .12, .3 + i * .31, .38, .3 - (i % 3) * .08, .05, .02, 0, 0, 0, 1])],
  painting: () => [['box', 0xc79a3a, 0, 1.4, -.22, 1.3, 1.1, .08], ['box', 0x2a0c0c, 0, 1.4, -.17, 1.12, .92, .02], ['ball', 0xa3222a, 0, 1.36, -.16, .36, .46, .04], ['box', 0x101015, 0, 1.05, -.155, .6, .24, .02], ['ball', 0xffe05a, -.07, 1.42, -.13, .06, .04, .02, 0, 0, 0, 1], ['ball', 0xffe05a, .07, 1.42, -.13, .06, .04, .02, 0, 0, 0, 1]],
  taxi: () => car(0xffc21a, true), van: () => car(0x53616e, false),
  hydrant: () => [['cyl', 0xd8342c, 0, .3, 0, .3, .6, .3], ['dome', 0xd8342c, 0, .6, 0, .34, .3, .34], ['cyl', 0xe8e2d0, 0, .42, 0, .14, .5, .14, 0, 0, Math.PI / 2]],
  dumpster: () => [['box', 0x2f6a4f, 0, .6, 0, 2, 1.1, 1.1], ['box', 0x23503b, 0, 1.18, 0, 2.1, .1, 1.2, .06], ['ball', 0x1b1b1f, .8, 1.35, .1, .7, .5, .6]],
  bench2: () => [['box', 0x7a4a2c, 0, .45, 0, 1.6, .1, .5], ['box', 0x33383d, -.6, .22, 0, .1, .45, .45], ['box', 0x33383d, .6, .22, 0, .1, .45, .45]],
  crate: () => [['cyl', 0x59616a, 0, .42, 0, .62, .84, .62], ['cyl', 0x3c434b, 0, .88, 0, .7, .1, .7], ['box', 0x2a2f35, 0, .93, .1, .3, .05, .2], ['ball', 0x1b1b1f, .16, .98, -.1, .36, .28, .32]],
  chest: () => [['box', 0x3a4048, 0, .4, 0, 1.1, .8, .8], ['box', 0x5b636d, 0, .4, .41, .9, .6, .03], ['ring', 0xffc21a, 0, .42, .44, .32, .32, .3], ['box', 0xffc21a, 0, .84, 0, 1.14, .06, .84, 0, 0, 0, 1]],
};
const car = (c, taxi) => {
  const p = [['box', c, 0, .55, 0, 1.7, .5, 3.8], ['box', c, 0, .98, -.2, 1.5, .5, 1.9], ['box', 0x16202a, 0, .98, -.2, 1.54, .34, 1.7], ['box', 0x16202a, 0, .98, -.2, 1.36, .34, 1.94], ['box', 0x22262b, 0, .36, 1.9, 1.7, .2, .1],
    ['box', 0xfff1c4, -.6, .6, 1.91, .34, .16, .04, 0, 0, 0, 1], ['box', 0xfff1c4, .6, .6, 1.91, .34, .16, .04, 0, 0, 0, 1], ['box', 0xff2a1a, -.6, .6, -1.91, .34, .14, .04, 0, 0, 0, 1], ['box', 0xff2a1a, .6, .6, -1.91, .34, .14, .04, 0, 0, 0, 1]];
  for (const x of [-.8, .8]) for (const z of [-1.2, 1.2]) p.push(['cyl', 0x111214, x, .32, z, .64, .24, .64, 0, 0, Math.PI / 2], ['cyl', 0x8d949c, x * 1.03, .32, z, .3, .24, .3, 0, 0, Math.PI / 2]);
  if (taxi) { p.push(['box', 0xfff6d8, 0, 1.33, -.2, .7, .2, .26, 0, 0, 0, 1]); for (let i = -6; i <= 6; i++) p.push(['box', i % 2 ? 0x111214 : 0xf4f1ea, .855, .62, i * .24, .02, .12, .24], ['box', i % 2 ? 0x111214 : 0xf4f1ea, -.855, .62, i * .24, .02, .12, .24]); }
  return p;
};
const propMat = litMat();
export const prop = kind => meshOf(shape('p' + kind, PROPS[kind]), propMat);

/* ---------- Surfaces ---------- */

function tex(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
const speck = (g, s, n, cols, r = 2) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.globalAlpha = Math.random() * .35; g.beginPath(); g.arc(Math.random() * s, Math.random() * s, Math.random() * r + .4, 0, 7); g.fill(); } g.globalAlpha = 1; };
const stains = (g, s, n, col) => { for (let i = 0; i < n; i++) { const x = s * (.2 + Math.random() * .6), y = s * (.2 + Math.random() * .6), r = s * (.06 + Math.random() * .12), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, 'transparent'); g.fillStyle = q; g.fillRect(0, 0, s, s); } };
const crack = (g, s, col, w) => { g.strokeStyle = col; g.lineWidth = w; let x = s * (.2 + Math.random() * .6), y = s * (.2 + Math.random() * .6), a = Math.random() * 6; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 9; i++) { a += (Math.random() - .5) * 1.5; x += Math.cos(a) * s * .05; y += Math.sin(a) * s * .05; g.lineTo(x, y); } g.stroke(); };

// One floor image covers 4 by 4 squares. One wall image covers one square.
const FLOORS = {
  subway: () => tex(1024, (g, s) => { const n = 16, k = s / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = 92 + Math.random() * 22; g.fillStyle = `rgb(${v},${v + 7},${v + 3})`; g.fillRect(i * k, j * k, k, k); g.strokeStyle = 'rgba(20,26,24,.65)'; g.lineWidth = 3; g.strokeRect(i * k, j * k, k, k); } stains(g, s, 6, 'rgba(18,22,18,.55)'); speck(g, s, 900, ['#1c211e', '#c5cfc8']); crack(g, s, 'rgba(12,16,14,.8)', 3); crack(g, s, 'rgba(12,16,14,.8)', 2); }),
  mall: () => tex(1024, (g, s) => { const n = 8, k = s / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const d = (i + j) % 2, v = Math.random() * 12; g.fillStyle = d ? `rgb(${176 + v},${148 + v},${158 + v})` : `rgb(${84 + v},${66 + v},${96 + v})`; g.fillRect(i * k, j * k, k, k); if (!(i % 2) && !(j % 2)) { g.fillStyle = '#2f8f8c'; g.save(); g.translate(i * k, j * k); g.rotate(Math.PI / 4); g.fillRect(-16, -16, 32, 32); g.restore(); } } stains(g, s, 5, 'rgba(40,10,34,.5)'); speck(g, s, 700, ['#33203a', '#fff']); }),
  tower: () => tex(1024, (g, s) => { const n = 4, k = s / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = 52 + Math.random() * 12; g.fillStyle = `rgb(${v + 8},${v - 6},${v - 6})`; g.fillRect(i * k, j * k, k, k); g.strokeStyle = '#a07a30'; g.lineWidth = 5; g.strokeRect(i * k, j * k, k, k); } for (let i = 0; i < 14; i++) crack(g, s, 'rgba(210,180,170,.16)', 3); for (let i = 0; i < 3; i++) { g.shadowColor = '#ff3a10'; g.shadowBlur = 26; crack(g, s, '#ff6a2a', 6); g.shadowBlur = 0; } speck(g, s, 300, ['#000']); }),
  hub: () => tex(1024, (g, s) => { g.fillStyle = '#3e454e'; g.fillRect(0, 0, s, s); speck(g, s, 5000, ['#1d2126', '#6d7680', '#2a2f36'], 2.4); stains(g, s, 6, 'rgba(12,16,22,.7)'); crack(g, s, 'rgba(14,16,20,.9)', 4); crack(g, s, 'rgba(14,16,20,.9)', 3); }),
};
const WALLS = {
  subway: () => tex(256, (g, s) => { for (let j = 0; j < 12; j++) for (let i = -1; i < 7; i++) { const band = j === 3 || j === 4, v = Math.random() * 24; g.fillStyle = band ? `rgb(${24 + v},${104 + v},${84 + v})` : `rgb(${186 + v},${198 + v},${186 + v})`; g.fillRect((i + (j % 2) / 2) * s / 6 + 1.5, j * s / 12 + 1.5, s / 6 - 3, s / 12 - 3); } g.globalCompositeOperation = 'multiply'; const q = g.createLinearGradient(0, 0, 0, s); q.addColorStop(0, '#fff'); q.addColorStop(.6, '#cfd3c4'); q.addColorStop(1, '#5e6456'); g.fillStyle = q; g.fillRect(0, 0, s, s); }),
  mall: () => tex(256, (g, s) => { g.fillStyle = '#8a6f96'; g.fillRect(0, 0, s, s); g.fillStyle = '#d98fb8'; g.fillRect(0, s * .3, s, s * .07); g.fillStyle = '#3fb5b0'; g.fillRect(0, s * .4, s, s * .035); g.fillStyle = '#56415f'; g.fillRect(0, s * .84, s, s * .16); g.strokeStyle = 'rgba(40,20,50,.5)'; g.lineWidth = 3; g.strokeRect(0, 0, s, s); speck(g, s, 200, ['#2c1a33']); stains(g, s, 2, 'rgba(30,8,30,.4)'); }),
  tower: () => tex(256, (g, s) => { g.fillStyle = '#4a3436'; g.fillRect(0, 0, s, s); g.fillStyle = '#5c4244'; g.fillRect(s * .1, s * .14, s * .8, s * .56); g.strokeStyle = '#b48a3a'; g.lineWidth = 5; g.strokeRect(s * .1, s * .14, s * .8, s * .56); g.fillStyle = '#2a1c1e'; g.fillRect(0, s * .86, s, s * .14); g.fillStyle = '#ff5a2a'; g.fillRect(0, s * .82, s, s * .03); for (let i = 0; i < 4; i++) crack(g, s, 'rgba(230,200,190,.14)', 2); }),
  hub: () => tex(256, (g, s) => { for (let j = 0; j < 14; j++) for (let i = -1; i < 7; i++) { const v = Math.random() * 26; g.fillStyle = `rgb(${92 + v},${54 + v * .7},${46 + v * .6})`; g.fillRect((i + (j % 2) / 2) * s / 6 + 1.5, j * s / 14 + 1.5, s / 6 - 3, s / 14 - 3); } }),
};
const surf = {};
const surface = (k, set) => surf[k + (set === FLOORS)] ||= set[k]();

export const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.25, 'rgba(255,255,255,.45)'); q.addColorStop(.6, 'rgba(255,255,255,.1)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
export function glow(color, size, op = .8) {
  const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color, blending: T.AdditiveBlending, transparent: true, opacity: op, depthWrite: false })); s.scale.setScalar(size); return s;
}
export function sign(text, color, w, h, font = '700 92px "Barlow Condensed"') {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const g = c.getContext('2d');
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = color; g.shadowBlur = 30;
  const k = Math.min(1, 440 / g.measureText(text).width); g.translate(256, c.height / 2); g.scale(k, k);
  g.fillStyle = color; for (let i = 0; i < 3; i++) g.fillText(text, 0, 4); g.shadowBlur = 0; g.fillStyle = '#fff'; g.globalAlpha = .75; g.fillText(text, 0, 4);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
}

/** Turns a floor plan into walls, floors and furniture. */
export function buildLevel(L) {
  const root = new T.Group(), hub = L.theme === 'hub', th = THEMES[L.theme];
  const pos = [], uv = [], col = [], idx = [], nor = [];
  const dark = (x, y) => { let n = 0; for (const [i, j] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) if (L.at(x + i, y + j) === WALL) n++; return 1 - n * .2; };
  const tall = [], low = [];
  for (let y = 0; y < L.H; y++) for (let x = 0; x < L.W; x++) {
    const v = L.at(x, y);
    if (v !== WALL) {
      const o = pos.length / 3;
      for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { pos.push((x + i) * CELL, 0, (y + j) * CELL); nor.push(0, 1, 0); uv.push((x + i) / 4, -(y + j) / 4); const k = dark(x + i, y + j); col.push(k, k, k); }
      idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); continue;
    }
    let edge = false; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (L.at(x + i, y + j) !== WALL) edge = true;
    if (!edge) continue;
    // Walls you would look over from behind are kept low, so nobody hides behind them.
    const north = [L.at(x - 1, y - 1), L.at(x, y - 1), L.at(x + 1, y - 1)].some(v => v !== WALL);
    (north ? low : tall).push([x, y]);
  }
  const fg = new T.BufferGeometry();
  fg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); fg.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); fg.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); fg.setAttribute('color', new T.Float32BufferAttribute(col, 3)); fg.setIndex(idx);
  const floor = new T.Mesh(fg, new T.MeshLambertMaterial({ map: surface(L.theme, FLOORS), vertexColors: true })); floor.receiveShadow = true; root.add(floor);
  const side = new T.MeshLambertMaterial({ map: surface(L.theme, WALLS) }), top = new T.MeshLambertMaterial({ color: { subway: 0x18201d, mall: 0x231829, tower: 0x1d1012, hub: 0x12161b }[L.theme] });
  const mats = [side, side, top, top, side, side], O = new T.Object3D();
  for (const [list, h] of [[tall, hub ? 5 : 2.3], [low, hub ? .5 : .75]]) {
    if (!list.length) continue;
    const g = new T.BoxGeometry(CELL, h, CELL), u = g.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setY(i, u.getY(i) * h / 2.3);
    const m = new T.InstancedMesh(g, mats, list.length);
    list.forEach(([x, y], i) => { O.position.set((x + .5) * CELL, h / 2, (y + .5) * CELL); O.updateMatrix(); m.setMatrixAt(i, O.matrix); });
    m.castShadow = h > 1; m.receiveShadow = true; root.add(m);
  }
  for (const p of L.props) { const m = prop(p.kind); m.position.set(p.x, 0, p.z); m.rotation.y = p.rot; root.add(m); }
  for (const l of L.lamps) {
    if (l.street) {
      const j = meshOf(shape('street', () => [['cyl', 0x2a2f36, 0, 1.9, -.2, .12, 3.8, .12], ['box', 0x2a2f36, 0, 3.8, .2, .1, .1, 1], ['box', 0xffd9a0, 0, 3.72, .6, .26, .06, .4, 0, 0, 0, 1], ['cyl', 0x1c2026, 0, .15, -.2, .34, .3, .34]]), propMat); j.position.set(l.x, 0, l.z); root.add(j);
      const s = glow(th.lamp, 3.4, .75); s.position.set(l.x, 3.7, l.z + .6); root.add(s); l.glow = s;
      const pool = new T.Mesh(new T.PlaneGeometry(9, 9), new T.MeshBasicMaterial({ map: glowTex, color: th.lamp, blending: T.AdditiveBlending, transparent: true, opacity: .16, depthWrite: false })); pool.rotation.x = -Math.PI / 2; pool.position.set(l.x, .03, l.z + 1); root.add(pool);
      l.z += 1; continue;
    }
    const j = new T.Mesh(new T.BoxGeometry(1.1, .12, .1), new T.MeshBasicMaterial({ color: new T.Color(th.lamp).lerp(new T.Color(0xffffff), .5) })); j.position.set(l.x, l.y, l.z); root.add(j);
    const s = glow(th.lamp, 2.6, .55); s.position.set(l.x, l.y, l.z + .2); root.add(s); l.glow = s; l.flicker = Math.random() < .3;
  }
  if (hub) hubExtras(L, root); else root.add(L.exitMesh = exitStairs(th.lamp));
  if (!hub) L.exitMesh.position.set(L.exit.x, 0, L.exit.z);
  return root;
}
function exitStairs(color) {
  const g = new T.Group();
  const hole = new T.Mesh(new T.CircleGeometry(1.15, 28), new T.MeshBasicMaterial({ color: 0x020203 })); hole.rotation.x = -Math.PI / 2; hole.position.y = .02; g.add(hole);
  const ring = new T.Mesh(new T.RingGeometry(1.12, 1.32, 36), new T.MeshBasicMaterial({ color: 0xff3b1f })); ring.rotation.x = -Math.PI / 2; ring.position.y = .03; g.add(ring);
  for (let i = 0; i < 4; i++) { const s = new T.Mesh(new T.BoxGeometry(1.5 - i * .1, .02, .24), new T.MeshBasicMaterial({ color: [0x4a1a12, 0x33120d, 0x1f0b08, 0x100504][i] })); s.position.set(0, .03, .5 - i * .32); g.add(s); }
  const s = glow(0xff3b1f, 4.4, .5); s.position.y = .5; g.add(s); g.ring = ring; g.halo = s; return g;
}
function hubExtras(L, root) {
  const add = (m, x, y, z) => { m.position.set(x, y, z); root.add(m); return m; };
  const front = 10.03;
  // Lucky's diner, with the only lights still on.
  const diner = meshOf(shape('diner', () => [['box', 0xf3ead6, 0, 1.35, 0, 7.4, 2.7, .3], ['box', 0xc22a2a, 0, 2.5, .35, 7.6, .5, .9, .25], ['box', 0xffe2a0, -1.9, 1.35, .16, 2.9, 1.3, .04, 0, 0, 0, 1], ['box', 0xffe2a0, 1.5, 1.35, .16, 1.9, 1.3, .04, 0, 0, 0, 1], ['box', 0x5a2a20, -1.9, 1, .2, .5, .6, .04], ['box', 0x5a2a20, -1, .95, .2, .5, .5, .04], ['ball', 0x5a2a20, -1.9, 1.42, .2, .34, .36, .05], ['box', 0x8f1d24, 3, 1.05, .17, .9, 2.1, .05], ['box', 0xffe2a0, 3, 1.4, .2, .6, .9, .02, 0, 0, 0, 1], ['box', 0xc22a2a, 0, .3, .17, 7.4, .12, .05]]), propMat);
  add(diner, 12.4, 0, front);
  const s1 = add(sign("LUCKY'S", '#ff4d5e', 4.4, 1.5, '700 150px "Barlow Condensed"'), 11.4, 3.7, front + .1); s1.name = 'neon';
  add(sign('OPEN 24 HOURS', '#58f0d8', 2.6, .5), 14.8, 3.35, front + .1);
  add(glow(0xff4d5e, 6, .35), 11.4, 3.6, front + .5);
  // Manny's garage.
  add(meshOf(shape('garage', () => [['box', 0x59636e, 0, 1.4, 0, 4.4, 2.8, .2], ['box', 0x15100c, 0, 1.2, .1, 3.6, 2.3, .1], ['box', 0xffb45a, 0, 2.1, .16, 1.6, .08, .06, 0, 0, 0, 1], ['box', 0x8f3a2a, -1.1, .5, .5, 1, 1, .7], ['box', 0xb9bec6, 1, .85, .5, 1.5, .1, .7], ['box', 0x4a5058, 1, .42, .5, 1.3, .8, .5], ['box', 0xffc21a, .6, 1, .5, .3, .2, .2]]), propMat), 21, 0, front);
  add(sign("MANNY'S FIX-IT", '#ffc21a', 3.6, .8), 21, 3.25, front + .1);
  // The subway entrance, glowing red.
  add(meshOf(shape('entry', () => [['box', 0x1f6b57, -1.3, .5, -.2, .14, 1, 2.6], ['box', 0x1f6b57, 1.3, .5, -.2, .14, 1, 2.6], ['box', 0x1f6b57, 0, .5, -1.5, 2.7, 1, .14], ['box', 0x030303, 0, .02, -.2, 2.5, .03, 2.5], ['box', 0x5c1a12, 0, .04, .8, 2.4, .02, .36], ['box', 0x44130d, 0, .045, .3, 2.4, .02, .32], ['box', 0x2c0c09, 0, .05, -.16, 2.4, .02, .3], ['cyl', 0x1f6b57, -1.3, 1.2, 1.1, .1, 2.4, .1], ['cyl', 0x1f6b57, 1.3, 1.2, 1.1, .1, 2.4, .1], ['ball', 0xff3b1f, -1.3, 2.5, 1.1, .46, .46, .46, 0, 0, 0, 1], ['ball', 0xff3b1f, 1.3, 2.5, 1.1, .46, .46, .46, 0, 0, 0, 1], ['box', 0x101418, 0, 2.1, 1.1, 2.6, .5, .1]]), propMat), 28.5, 0, 12.2);
  const s = add(sign('13 ST', '#ff6a4a', 2.3, .46), 28.5, 2.1, 13.37);
  add(glow(0xff3b1f, 6.5, .55), 28.5, .8, 12.4);
  L.lamps.push({ x: 28.5, z: 12.6, y: 1.4, color: 0xff3b1f, k: 1.3 }, { x: 11.6, z: 12.4, y: 2.4, color: 0xffb070, k: 1.2 }, { x: 21, z: 12.4, y: 2.2, color: 0xffa040, k: .8 });
  // Road markings and a pavement.
  const paint = (x, z, w, d, c, y = .012) => { const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshLambertMaterial({ color: c })); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; add(m, x, y, z); };
  paint(20, 12.9, 28, 5.8, 0x7c838a, .01); paint(20, 15.9, 28, .24, 0xb4b9bd, .014);
  for (let x = 7; x < 34; x += 3) paint(x, 21, 1.6, .16, 0xffc21a);
  for (let x = 17.4; x < 23; x += 1) paint(x, 18.4, .55, 4, 0xd8dadb);
  for (let x = 6; x < 34; x += 2) paint(x, 12.9, .05, 5.8, 0x4c5258, .013);
  // Lit windows up the buildings.
  for (let x = 7; x < 34; x += 1.6) if (Math.random() < .45 && Math.abs(x - 12.4) > 4.4) { const m = new T.Mesh(new T.PlaneGeometry(.7, .8), new T.MeshBasicMaterial({ color: Math.random() < .3 ? 0xffc77a : 0x25303c })); add(m, x, 4.2, front - .01); }
}

export { T };

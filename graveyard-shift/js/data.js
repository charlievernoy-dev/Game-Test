// Everything about the game's rules that is only numbers and words: heroes, skills, gear, monsters, floors.

export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const irnd = (a, b) => Math.floor(rnd(a, b + 1));
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// How tough things are at a given depth. Depth 1 to 9 is the first shift, 10 to 18 is Overtime 1, and so on.
export const scale = d => 1 + 0.34 * (d - 1) + 0.045 * (d - 1) * (d - 1);
const ot = d => Math.floor((d - 1) / 9);
export const foeHp = d => scale(d) * (1 + .07 * (d - 1)) * Math.pow(1.5, ot(d));
export const foeDmg = d => dmgScale(d) * Math.pow(1.45, ot(d));
export const dmgScale = d => 1 + 0.21 * (d - 1) + 0.016 * (d - 1) * (d - 1);
export const xpFor = lv => Math.round(55 * Math.pow(lv, 1.55) + 25);

/* ---------- Heroes ---------- */

export const CLASSES = {
  bouncer: {
    name: 'Bouncer', kind: 'melee', hp: 120, hpLv: 14, range: 2.5, rate: 1.55, speed: 5.1,
    blurb: 'Gets in close, hits hard and shrugs it off.',
    weapons: ['Ball Bat', 'Crowbar', 'Fire Axe', 'Tire Iron', 'Sledge', 'Parking Sign'],
    skills: [
      { id: 'slam', name: 'Curb Stomp', cd: 5, lv: 1, icon: 'slam', text: r => `Slam the ground for ${pct(2.1, r)} damage and stun everything close.` },
      { id: 'whirl', name: 'Clear the Room', cd: 9, lv: 3, icon: 'whirl', text: r => `Spin for 2.4 seconds, hitting everything around you for ${pct(.62, r)} damage four times a second.` },
      { id: 'shout', name: 'Last Call', cd: 18, lv: 6, icon: 'shout', text: r => `Heal ${Math.round(14 + r * 4)}% and deal ${30 + r * 10}% more damage for 6 seconds. You also take 30% less.` },
    ],
    passives: [
      { id: 'hp', name: 'Thick Skin', text: r => `${r * 8}% more health`, per: 8 },
      { id: 'dmg', name: 'Heavy Hands', text: r => `${r * 7}% more damage`, per: 7 },
      { id: 'onkill', name: 'Adrenaline', text: r => `Each kill heals ${r}% of your health`, per: 1 },
    ],
  },
  courier: {
    name: 'Courier', kind: 'gun', hp: 95, hpLv: 11, range: 8, rate: 2.1, speed: 5.6,
    blurb: 'Fast feet and a nail gun. Keep your distance.',
    weapons: ['Nail Gun', 'Rivet Gun', 'Staple Cannon', 'Flare Pistol', 'Bolt Driver', 'Paint Marker'],
    skills: [
      { id: 'fan', name: 'Bulk Mail', cd: 4.5, lv: 1, icon: 'fan', text: r => `Fire a spread of 7 nails, each for ${pct(.95, r)} damage.` },
      { id: 'molotov', name: 'Hot Delivery', cd: 8, lv: 3, icon: 'fire', text: r => `Throw a firebomb. The ground burns for 4 seconds at ${pct(1.3, r)} damage a second.` },
      { id: 'rush', name: 'Rush Hour', cd: 18, lv: 6, icon: 'rush', text: r => `Attack ${40 + r * 12}% faster and move 25% faster for 6 seconds.` },
    ],
    passives: [
      { id: 'aspd', name: 'Quick Hands', text: r => `${r * 5}% faster attacks`, per: 5 },
      { id: 'crit', name: 'Sharp Eye', text: r => `${r * 3}% more critical hits`, per: 3 },
      { id: 'dodge', name: 'Light Feet', text: r => `${r * 3}% faster, and dodge is ready ${r * 9}% sooner`, per: 3 },
    ],
  },
  spark: {
    name: 'Electrician', kind: 'zap', hp: 100, hpLv: 11, range: 6.4, rate: 1.5, speed: 5.2,
    blurb: 'Bends the grid. Lightning jumps between targets.',
    weapons: ['Stun Baton', 'Jumper Cables', 'Tesla Coil', 'Arc Welder', 'Live Wire', 'Car Battery'],
    skills: [
      { id: 'chain', name: 'Short Circuit', cd: 4.5, lv: 1, icon: 'bolt', text: r => `Lightning jumps through 8 enemies for ${pct(1.45, r)} damage each.` },
      { id: 'coil', name: 'Downed Line', cd: 9, lv: 3, icon: 'coil', text: r => `Plant a live wire for 6 seconds. It shocks two enemies at a time for ${pct(.7, r)} damage.` },
      { id: 'nova', name: 'Blackout', cd: 16, lv: 6, icon: 'nova', text: r => `Blow the breakers: ${pct(2.6, r)} damage to everything nearby, and a 1.6 second stun.` },
    ],
    passives: [
      { id: 'skill', name: 'High Voltage', text: r => `${r * 9}% more skill damage`, per: 9 },
      { id: 'armp', name: 'Rubber Soles', text: r => `${r * 12}% more armor`, per: 12 },
      { id: 'cdr', name: 'Overclock', text: r => `Skills are ready ${r * 5}% sooner`, per: 5 },
    ],
  },
};
export const rankMul = r => 1 + 0.2 * (r - 1);
function pct(base, r) { return Math.round(base * rankMul(Math.max(1, r)) * 100) + '%'; }
export const MAX_RANK = 5;

/* ---------- Gear ---------- */

export const SLOTS = ['weapon', 'head', 'body', 'hands', 'feet', 'charm'];
export const SLOT_NAMES = { weapon: 'Weapon', head: 'Headgear', body: 'Jacket', hands: 'Gloves', feet: 'Shoes', charm: 'Charm' };
const BASES = {
  head: ['Beanie', 'Ball Cap', 'Welding Mask', 'Bike Helmet', 'Headphones'],
  body: ['Hoodie', 'Denim Jacket', 'Riot Vest', 'Leather Coat', 'Hi-Vis Parka'],
  hands: ['Work Gloves', 'Boxing Wraps', 'Driving Gloves', 'Rubber Gloves'],
  feet: ['High-Tops', 'Steel Toes', 'Running Shoes', 'Rain Boots'],
  charm: ['Subway Token', 'House Key', 'Dead Phone', 'Lottery Ticket', 'Class Ring'],
};
const ARMOR = { head: 5, body: 9, hands: 4, feet: 4 };
export const RARITY = [
  { name: 'Worn', color: '#c4c9cf', mul: 1 },
  { name: 'Modded', color: '#62b4ff', mul: 1.12 },
  { name: 'Prime', color: '#ffd447', mul: 1.26 },
  { name: 'Cursed', color: '#ff6a3d', mul: 1.45 },
];
// key: [low, high, grows with depth, wording]
export const AFFIX = {
  dmg: [5, 11, 0, v => `+${v}% damage`],
  hp: [9, 16, 1, v => `+${v} health`],
  crit: [2, 5, 0, v => `+${v}% critical chance`],
  critd: [12, 26, 0, v => `+${v}% critical damage`],
  aspd: [4, 8, 0, v => `+${v}% attack speed`],
  mspd: [3, 6, 0, v => `+${v}% move speed`],
  leech: [1, 2, 1, v => `+${v} health per hit`],
  arm: [4, 7, 1, v => `+${v} armor`],
  cdr: [4, 8, 0, v => `Skills ready ${v}% sooner`],
  cash: [12, 28, 0, v => `+${v}% cash found`],
  skill: [6, 14, 0, v => `+${v}% skill damage`],
};
const POOL = {
  weapon: ['dmg', 'crit', 'critd', 'aspd', 'leech', 'skill'],
  head: ['hp', 'crit', 'cdr', 'arm', 'skill'],
  body: ['hp', 'arm', 'dmg', 'cash', 'hp'],
  hands: ['aspd', 'crit', 'critd', 'dmg', 'leech'],
  feet: ['mspd', 'hp', 'arm', 'cdr'],
  charm: ['dmg', 'critd', 'cash', 'leech', 'skill', 'cdr', 'hp'],
};
const PRE = {
  dmg: 'Mean', hp: 'Stubborn', crit: 'Precise', critd: 'Vicious', aspd: 'Jittery', mspd: 'Hurried',
  leech: 'Thirsty', arm: 'Reinforced', cdr: 'Caffeinated', cash: 'Greedy', skill: 'Charged',
};
const OF = ['of the Night Bus', 'of Unpaid Rent', 'of the Third Rail', 'of Bad Coffee', 'of 3:13', 'of the Lost and Found', 'of Broken Glass', 'of the Back Alley', 'of the Last Train', 'of Small Print'];
export const POWERS = {
  explode: 'Enemies you kill explode for 90% damage.',
  pierce: 'Your nails pass through everything they hit.',
  arc: 'One attack in four arcs lightning through 3 enemies.',
  cashheal: 'Picking up cash heals you.',
  laststand: 'Below 35% health, you take half damage.',
  firedodge: 'Dodging leaves a trail of fire.',
  icedodge: 'Dodging stuns everything you pass.',
  reset: 'Kills have a 12% chance to make every skill ready.',
  twin: 'Every third attack strikes twice.',
  thorns: 'Anything that hits you takes 150% of your damage.',
};
const LEGEND = [
  { slot: 'weapon', cls: 'bouncer', name: 'Closing Time', pow: 'explode' },
  { slot: 'weapon', cls: 'courier', name: 'Return to Sender', pow: 'pierce' },
  { slot: 'weapon', cls: 'spark', name: 'The Third Rail', pow: 'arc' },
  { slot: 'weapon', name: 'Final Notice', pow: 'twin' },
  { slot: 'head', name: 'Employee of the Month', pow: 'reset' },
  { slot: 'body', name: 'Red-Eye Jacket', pow: 'laststand' },
  { slot: 'body', name: 'Barbed Wire Blazer', pow: 'thorns' },
  { slot: 'hands', name: 'Sticky Fingers', pow: 'cashheal' },
  { slot: 'hands', name: 'Double Shift', pow: 'twin' },
  { slot: 'feet', name: 'Burnt Rubber', pow: 'firedodge' },
  { slot: 'feet', name: 'Caution: Wet Floor', pow: 'icedodge' },
  { slot: 'charm', name: 'Lucky Token', pow: 'explode' },
  { slot: 'charm', name: 'Dead Battery', pow: 'arc' },
];

let uid = Date.now() % 1e9;
export function rollRarity(luck = 1) {
  const r = Math.random();
  if (r < 0.013 * luck) return 3;
  if (r < 0.013 * luck + 0.1 * luck) return 2;
  if (r < 0.013 * luck + 0.1 * luck + 0.36 * Math.sqrt(luck)) return 1;
  return 0;
}
export function rollItem(cls, lv, { luck = 1, rar, slot } = {}) {
  rar = rar ?? rollRarity(luck);
  slot = slot ?? (Math.random() < .28 ? 'weapon' : pick(SLOTS.slice(1)));
  const it = { id: ++uid, slot, rar, lv, up: 0, aff: [] };
  let base = slot === 'weapon' ? pick(CLASSES[cls].weapons) : pick(BASES[slot]);
  const q = rnd(.92, 1.08) * RARITY[rar].mul;
  if (slot === 'weapon') it.dmg = +(9.5 * Math.pow(scale(lv), .92) * q).toFixed(1);
  else if (ARMOR[slot]) it.arm = Math.max(1, Math.round(ARMOR[slot] * Math.pow(scale(lv), .8) * q));
  const n = [slot === 'charm' ? 1 : 0, irnd(1, 2), irnd(3, 4), 4][rar];
  const pool = [...new Set(POOL[slot])];
  for (let i = 0; i < n && pool.length; i++) {
    const k = pool.splice(irnd(0, pool.length - 1), 1)[0], a = AFFIX[k];
    const grow = a[2] ? Math.pow(scale(lv), .85) : 1 + Math.min(.5, lv * .025);
    it.aff.push([k, Math.max(1, Math.round(rnd(a[0], a[1]) * grow * (rar === 3 ? 1.15 : 1)))]);
  }
  if (rar === 3) {
    const l = pick(LEGEND.filter(l => l.slot === slot && (!l.cls || l.cls === cls)));
    it.pow = l.pow; it.name = l.name; it.base = base;
  } else if (rar === 2) it.name = `${base} ${pick(OF)}`;
  else if (rar === 1) it.name = `${PRE[it.aff[0][0]]} ${base}`;
  else it.name = base;
  return it;
}
export const upMul = it => 1 + .08 * it.up;
export const itemValue = it => Math.round((6 + it.lv * 5) * [1, 2.2, 5, 14][it.rar] * (1 + it.up * .3));
export const itemPrice = it => itemValue(it) * 5;
export const upCost = it => Math.round((20 + it.lv * 14) * (1 + it.up) * [1, 1.2, 1.6, 2.2][it.rar]);
export const MAX_UP = 8;

export function itemLines(it) {
  const out = [];
  if (it.dmg) out.push(`${Math.round(it.dmg * upMul(it) * .85)} to ${Math.round(it.dmg * upMul(it) * 1.15)} damage`);
  if (it.arm) out.push(`${Math.round(it.arm * upMul(it))} armor`);
  for (const [k, v] of it.aff) out.push(AFFIX[k][3](v));
  return out;
}

/** All of a hero's numbers, worked out from level, skills and gear. */
export function statsOf(h, gear = h.gear) {
  const c = CLASSES[h.cls], a = {}, pow = {};
  for (const k in AFFIX) a[k] = 0;
  let wd = 5, arm = 0;
  for (const s of SLOTS) {
    const it = gear[s]; if (!it) continue;
    if (it.dmg) wd = it.dmg * upMul(it);
    if (it.arm) arm += it.arm * upMul(it);
    for (const [k, v] of it.aff) a[k] += v;
    if (it.pow) pow[it.pow] = 1;
  }
  const p = {}; c.passives.forEach((x, i) => p[x.id] = h.pas[i] * x.per);
  const P = k => p[k] || 0;
  return {
    pow,
    hp: Math.round((c.hp + c.hpLv * (h.lv - 1) + a.hp) * (1 + P('hp') / 100)),
    dmg: wd * (1 + .035 * (h.lv - 1)) * (1 + (a.dmg + P('dmg')) / 100),
    arm: Math.round((arm + a.arm) * (1 + P('armp') / 100)),
    crit: Math.min(75, 5 + a.crit + P('crit')), critd: 60 + a.critd,
    rate: c.rate * (1 + (a.aspd + P('aspd')) / 100),
    speed: c.speed * (1 + Math.min(40, a.mspd + P('dodge')) / 100),
    leech: a.leech, cash: a.cash, skill: 1 + (a.skill + P('skill')) / 100,
    cdr: 1 - Math.min(55, a.cdr + P('cdr')) / 100,
    dodge: 1 - Math.min(5, P('dodge') / 3) * .09, onkill: P('onkill'),
  };
}
export const armorCut = (arm, d) => arm / (arm + 45 * dmgScale(d));
export function powerOf(h, gear, d = 1) {
  const s = statsOf(h, gear);
  const dps = s.dmg * s.rate * (1 + s.crit / 100 * s.critd / 100) * (.6 + .4 * s.skill / s.cdr);
  const ehp = (s.hp + s.leech * 25) / (1 - armorCut(s.arm, d));
  return Math.round(Math.sqrt(dps * ehp) * (1 + Object.keys(s.pow).length * .12) * (s.speed / 5) ** .5);
}

/* ---------- Monsters ---------- */

export const FOES = {
  strap: { name: 'Straphanger', hp: 24, dmg: 8, speed: 2.4, reach: 1.5, wind: .5, rest: .9, r: .42, xp: 6 },
  rat: { name: 'Tunnel Rat', hp: 11, dmg: 4.5, speed: 4.4, reach: 1.15, wind: .28, rest: .7, r: .34, xp: 3 },
  doom: { name: 'Doomsayer', hp: 19, dmg: 8, speed: 2.1, reach: 7.5, wind: .7, rest: 1.7, r: .42, xp: 8, shot: 1 },
  heavy: { name: 'Baggage Handler', hp: 78, dmg: 17, speed: 1.8, reach: 2, wind: .95, rest: 1.3, r: .7, xp: 18, slam: 2.1 },
  manq: { name: 'Mannequin', hp: 27, dmg: 9, speed: 6, reach: 1.5, wind: .32, rest: .8, r: .4, xp: 8, jerk: 1 },
  gas: { name: 'Gas Can', hp: 15, dmg: 18, speed: 3.7, reach: 1.4, wind: .65, rest: 9, r: .42, xp: 7, boom: 2.4 },
  drone: { name: 'Security Eye', hp: 21, dmg: 7, speed: 2.8, reach: 7, wind: .6, rest: 1.9, r: .42, xp: 9, shot: 3, fly: 1 },
  suit: { name: 'Broker', hp: 38, dmg: 12, speed: 3.3, reach: 1.7, wind: .42, rest: .8, r: .45, xp: 12 },
  conductor: { name: 'The Conductor', sub: 'Stand clear of the closing doors', hp: 480, dmg: 15, speed: 2.7, reach: 2.4, wind: .6, rest: 1, r: .95, xp: 160, boss: 1 },
  manager: { name: 'The Floor Manager', sub: 'Everything must go', hp: 560, dmg: 14, speed: 2.9, reach: 2.4, wind: .55, rest: 1, r: .95, xp: 320, boss: 1 },
  landlord: { name: 'The Landlord', sub: 'Rent is due', hp: 760, dmg: 15, speed: 2.8, reach: 2.8, wind: .6, rest: .9, r: 1.15, xp: 700, boss: 1 },
};
export const BOUNTIES = ['Big Lou', 'Exact Change', 'No Refunds', 'Tall Paul', 'Mrs. Overdue', 'The Regular', 'Sharp Elbows', 'Double Parked', 'Reply All', 'Quiet Carl', 'Final Offer', 'Nice Guy Nick'];
export const ELITE = {
  quick: { name: 'Quick', color: 0x62ffd0 },
  burning: { name: 'Burning', color: 0xff7a2a },
  tough: { name: 'Tough', color: 0xffd447 },
  volatile: { name: 'Volatile', color: 0xd86bff },
};

/* ---------- Places ---------- */

export const THEMES = {
  hub: { name: 'Mercy Street', fog: 0x0c1218, amb: 0x8fb0d8, ambI: 1.15, dir: 0xa8c4ff, dirI: .85, lamp: 0xffa64d },
  subway: { name: '13th Street Station', fog: 0x070b0b, amb: 0x9fc4b8, ambI: .95, dir: 0xd6fff0, dirI: .75, lamp: 0xc8ffe2, foes: { strap: 5, rat: 4, doom: 2, heavy: 1 }, boss: 'conductor' },
  mall: { name: 'Harrow Galleria', fog: 0x0d0812, amb: 0xc09fd0, ambI: .9, dir: 0xffd9f2, dirI: .75, lamp: 0xff5fb8, foes: { manq: 5, strap: 2, gas: 3, doom: 2, heavy: 1.4 }, boss: 'manager' },
  tower: { name: 'The Exchange', fog: 0x100505, amb: 0xc99a8c, ambI: .85, dir: 0xffd2b8, dirI: .75, lamp: 0xff4a22, foes: { suit: 5, drone: 3, gas: 1.5, heavy: 2, rat: 2 }, boss: 'landlord' },
};
const FLOORS = [
  ['subway', 'Mezzanine'], ['subway', 'Lower Platform'], ['subway', 'End of the Line'],
  ['mall', 'Food Court'], ['mall', 'Level Two'], ['mall', 'Closing Time'],
  ['tower', 'Lobby'], ['tower', 'Trading Floor'], ['tower', 'Corner Office'],
];
export function floorInfo(d) {
  const i = (d - 1) % 9, ot = Math.floor((d - 1) / 9), [theme, name] = FLOORS[i];
  return { d, theme, name, place: THEMES[theme].name, boss: i % 3 === 2 ? THEMES[theme].boss : null, ot, n: i + 1 };
}

/* ---------- What people say ---------- */

export const DOT = [
  'Clock stopped at 3:13. So did the coffee machine. Those things came up out of the subway right after. Need anything before you go down?',
  'You put the Conductor down? Trains still aren\'t running. There\'s a way through to the old Galleria now.',
  'The mall too? Then it\'s the Exchange next. Whoever owns that building owns all of this.',
  'The Landlord\'s gone and the clock still says 3:13. I think somebody just moved into the vacancy. Overtime pays better, at least.',
];
export const MANNY = [
  'Bring me cash and I\'ll make that thing hit harder. Don\'t ask what\'s in the solder.',
  'Heard you made it to the Galleria. Mannequins only look slow. Upgrade your jacket.',
  'The Exchange, huh. Get your weapon up a few levels before you ride that elevator.',
  'Overtime rates. Same solder. Still don\'t ask.',
];

export function newHero(cls) {
  const h = { cls, lv: 1, xp: 0, pts: 0, cash: 30, deep: 1, kills: 0, drinks: 3, act: [1, 0, 0], pas: [0, 0, 0], bag: [], gear: {}, won: 0, time: 0 };
  h.gear.weapon = rollItem(cls, 1, { rar: 0, slot: 'weapon' });
  h.gear.body = rollItem(cls, 1, { rar: 0, slot: 'body' });
  return h;
}
export const BAG = 25;

// Everything drawn on top of the world: health, buttons, bag, skills, shop and saving.
import { G, titleScene, toHub, toFloor, refresh, equip, save } from './game.js';
import { OPEN, CELL } from './level.js';
import * as D from './data.js';
import { sfx, setSound, wake } from './audio.js';

const $ = id => document.getElementById(id), KEY = 'graveyard-shift';
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const P = d => svg(`<path d="${d}"/>`);
const ICON = {
  slam: P('M12 2v9m-4-4 4 4 4-4M3 20c3-4 6-5 9-5s6 1 9 5M7 21l1-2m4 2v-3m5 3-1-2'), whirl: P('M12 12a3 3 0 1 0-3-3M12 5a7 7 0 1 0 7 7M12 2a10 10 0 0 1 10 10M12 22A10 10 0 0 1 2 12'),
  shout: P('M3 10v4l4 0 6 5V5L7 10H3ZM17 8a5 5 0 0 1 0 8M20 5a9 9 0 0 1 0 14'), fan: P('M12 21V3m0 0L9.500 6M12 3l2.500 3M12 21 4 6m0 0-.5 3.500M4 6l3.500 1M12 21l8-15m0 0-3.500 1M20 6l.5 3.500'),
  fire: P('M12 2c1 5 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 2-5 1-9Z'), rush: P('M13 5l7 7-7 7M5 5l7 7-7 7'), bolt: P('M13 2 4 14h7l-1 8 9-12h-7l1-8Z'),
  coil: P('M8 22h8M12 22V9M8 18h8M9 14h6M12 5a2 2 0 1 0 .01 0M5 3l2 2M19 3l-2 2M4 8h3M20 8h-3'), nova: P('M12 9a3 3 0 1 0 .01 0M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2'),
  dodge: P('M4 17c2-6 6-9 12-9M12 4l5 4-4 5M3 21h9M16 21h1M20 21h1'), drink: P('M7 6h10l-1 15H8L7 6ZM8 6l1-3h6l1 3M12 10l-2 4h4l-2 4'),
  melee: P('M4 20l3-3M6 14l4 4M8 15 18 4l2 2L9 16'), gun: P('M3 7h14v4h4M3 7v5h7l-1 7H5l1-7M17 7v5h-7M12 12v3H9'), zap: P('M5 21l5-7M9 11l4 4 5-8-4-1-5 5ZM19 2l-1 3 3-1-1 3'),
  head: P('M4 15a8 8 0 0 1 16 0v2H4v-2ZM2 17h20M12 7V4'), body: P('M8 3 3 6l1 6h3v9h10v-9h3l1-6-5-3-4 4-4-4ZM12 7v14'), hands: P('M7 21v-6L4 11l2-1 2 2V4h2v6V3h2v7V4h2v7l1-5h2l-1 9-2 3v3H7Z'),
  feet: P('M3 6h6l2 5 8 3c2 1 2 2 2 5H3V6ZM3 16h18M10 11l2-1M12 13l2-1'), charm: P('M12 9a6 6 0 1 0 .01 0M12 12l1 2h2l-1.500 1.500.500 2L12 16.500 10 17.500l.500-2L9 14h2l1-2ZM9 9 6 2M15 9l3-7'),
};
const icon = it => ICON[it.slot === 'weapon' ? D.CLASSES[G.hero.cls].kind : it.slot];
const col = it => D.RARITY[it.rar].color;
const tile = (it, extra = '', cls = '') => `<button class="it ${cls}" style="--c:${col(it)}" data-id="${it.id}" aria-label="${esc(it.name)}">${icon(it)}${it.up ? `<u>+${it.up}</u>` : ''}${extra}</button>`;
const depth = () => Math.max(1, G.L?.depth || G.hero.deep);
const gain = it => { const h = G.hero, a = D.powerOf(h, h.gear, depth()), b = D.powerOf(h, { ...h.gear, [it.slot]: it }, depth()); return Math.round((b / a - 1) * 100); };

/* ---------- Saving ---------- */

let mem = null, chosen = 'bouncer';
const fresh = () => ({ v: 1, heroes: {}, last: 'bouncer', set: { sound: true, music: true, auto: false, skip: true } });
function read() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }
function valid(s) { return s && s.v === 1 && s.heroes && typeof s.heroes === 'object' && Object.entries(s.heroes).every(([k, h]) => D.CLASSES[k] && h && h.cls === k && h.lv >= 1 && Array.isArray(h.bag) && Array.isArray(h.act) && h.gear); }
export function store() { if (G.hero) { G.save.heroes[G.hero.cls] = G.hero; G.save.last = G.hero.cls; } try { localStorage.setItem(KEY, JSON.stringify(G.save)); } catch { mem = 1; } }
function applySettings() { const s = G.save.set; setSound(s.sound, s.music); G.auto = s.auto; G.skipWorn = s.skip; }
const toCode = () => 'GS1-' + btoa(unescape(encodeURIComponent(JSON.stringify(G.save))));
function fromCode(t) { try { const s = JSON.parse(decodeURIComponent(escape(atob(t.trim().replace(/^GS1-/, '').replace(/\s/g, ''))))); return valid(s) ? s : null; } catch { return null; } }

/* ---------- Title ---------- */

function showTitle() {
  G.hero = null; $('hud').hidden = true; $('sheet').hidden = true; $('title').hidden = false; G.paused = false; choose(G.save.last);
}
function choose(c) {
  chosen = c; const h = G.save.heroes[c];
  $('picks').innerHTML = Object.entries(D.CLASSES).map(([k, v]) => `<button data-c="${k}" class="${k === c ? 'on' : ''}" aria-pressed="${k === c}">${v.name}<small>${G.save.heroes[k] ? `Level ${+G.save.heroes[k].lv}` : 'New'}</small></button>`).join('');
  $('blurb').textContent = D.CLASSES[c].blurb; $('start').textContent = h ? 'Keep going' : 'Clock in'; titleScene(c);
}
function begin() {
  wake(); sfx('stairs'); const isNew = !G.save.heroes[chosen]; G.hero = G.save.heroes[chosen] || D.newHero(chosen); $('title').hidden = true; $('hud').hidden = false; keys(); toHub(); quest();
  if (isNew) { toast('Drag anywhere to move', 'You attack by yourself when something is close', '#fff', null, 9); setTimeout(() => G.hero && toast('Take the red subway stairs', 'Up the street, on the right', '#ff6a4a', null, 9), 2500); }
}

/* ---------- While playing ---------- */

export function banner(a, b) { const e = $('banner'); e.children[0].textContent = a; e.children[1].textContent = b || ''; e.className = ''; void e.offsetWidth; e.className = 'on'; }
export function toast(a, b, color, tap, secs = 3.6, label = 'Open') {
  const e = document.createElement('div'); e.className = 'toast'; e.innerHTML = `<div><b style="color:${color}">${esc(a)}</b><span>${esc(b)}</span></div>`;
  if (tap) { const g = document.createElement('button'); g.textContent = label; g.onclick = () => { e.remove(); tap(); }; e.append(g); }
  const box = $('toasts'); box.append(e); while (box.children.length > 3) box.firstChild.remove(); setTimeout(() => e.remove(), secs * 1000);
}
export function found(it, better) {
  if (better) toast(it.name, `${D.SLOT_NAMES[it.slot]}, ${gain(it)}% stronger`, col(it), () => { if (G.hero?.bag.includes(it)) { equip(it); sfx('item'); badge(); } }, 6, 'Wear');
  else if (it.rar > 1) toast(it.name, D.RARITY[it.rar].name + ' ' + D.SLOT_NAMES[it.slot].toLowerCase(), col(it)); badge();
}
export function badge() { const n = G.hero.bag.filter(i => gain(i) > 0).length; $('new').hidden = !n; $('new').textContent = n; }
export function hurt() { const e = $('hurt'); e.style.transition = 'none'; e.style.opacity = .8; void e.offsetWidth; e.style.transition = 'opacity .45s'; e.style.opacity = 0; }
export function near(n) { const b = $('act'); b.hidden = !n; if (n) b.textContent = n.label; }
export function quest() { const L = G.L; if (!L || !G.hero) return; $('quest').textContent = L.hub ? '' : L.info.boss ? (L.exit.open ? 'The way down is open' : `Put down ${D.FOES[L.info.boss].name.replace('The', 'the')}`) : L.bounty ? `Bounty: ${L.bounty}` : 'Find the way down'; }
function keys() {
  const C = D.CLASSES[G.hero.cls]; C.skills.forEach((s, i) => { $('k' + i).innerHTML = ICON[s.icon] + '<i></i>'; $('k' + i).setAttribute('aria-label', s.name); });
  $('kd').innerHTML = ICON.dodge; $('kh').innerHTML = ICON.drink + '<i></i>';
}
const setT = (e, v) => { if (e.textContent !== v) e.textContent = v; };
let tick = 0;
export function hud() {
  const p = G.p, S = G.S, h = G.hero; if (!h || !S) return;
  $('hp').firstChild.style.transform = `scaleX(${D.clamp(p.hp / S.hp, 0, 1)})`; setT($('hp').lastChild, `${Math.ceil(p.hp)} / ${S.hp}`); $('hp').classList.toggle('low', p.hp < S.hp * .3);
  $('xp').firstChild.style.transform = `scaleX(${h.xp / D.xpFor(h.lv)})`; setT($('lv'), String(h.lv)); setT($('cash'), '$' + h.cash);
  $('pts').hidden = !h.pts; setT($('pts'), String(h.pts));
  for (let i = 0; i < 3; i++) { const e = $('k' + i), c = p.cd[i], m = p['max' + i] || 1; e.style.setProperty('--cd', c > 0 ? c / m * 360 + 'deg' : '0deg'); e.classList.toggle('ready', c <= 0 && h.act[i] > 0 && !G.L.hub); e.classList.toggle('off', !h.act[i]); setT(e.lastChild, c > 0 ? String(Math.ceil(c)) : ''); }
  $('kd').style.setProperty('--cd', p.dodgeCd > 0 ? p.dodgeCd / p.maxD * 360 + 'deg' : '0deg'); setT($('kh').lastChild, String(h.drinks)); $('kh').classList.toggle('off', !h.drinks);
  const b = G.boss; $('bossbar').hidden = !b; if (b) { setT($('bossbar').firstChild ?.nextSibling ?? $('bossbar').children[0], ''); setT($('bossbar').children[0], b.name); $('bossbar').querySelector('i').style.transform = `scaleX(${Math.max(0, b.hp / b.max)})`; }
  if (tick++ % 8 === 0) drawMap();
}
function drawMap() {
  const c = $('map'), g = c.getContext('2d'), L = G.L, p = G.p, s = 9, px = p.x / CELL, py = p.z / CELL; c.hidden = !!L.hub; if (L.hub) return;
  g.clearRect(0, 0, 200, 200); g.save(); g.beginPath(); g.arc(100, 100, 98, 0, 7); g.clip(); g.translate(100 - px * s, 100 - py * s);
  for (let y = Math.max(0, Math.floor(py - 12)); y < Math.min(L.H, py + 12); y++) for (let x = Math.max(0, Math.floor(px - 12)); x < Math.min(L.W, px + 12); x++) if (L.seen[y * L.W + x]) { g.fillStyle = L.at(x, y) === OPEN ? 'rgba(214,220,224,.5)' : 'rgba(120,128,134,.5)'; g.fillRect(x * s, y * s, s + .5, s + .5); }
  const dot = (x, z, col, r) => { g.fillStyle = col; g.beginPath(); g.arc(x / CELL * s, z / CELL * s, r, 0, 7); g.fill(); }, seen = (x, z) => L.seen[Math.floor(z / CELL) * L.W + Math.floor(x / CELL)];
  for (const q of G.chests) if (!q.done && seen(q.x, q.z)) dot(q.x, q.z, '#ffc21a', 5); for (const d of G.drops) if (d.item) dot(d.x, d.z, col(d.item), 4);
  for (const f of G.foes) if (f.awake) dot(f.x, f.z, f.elite || f.boss ? '#ffd447' : '#ff4a3a', f.elite || f.boss ? 6 : 3.5);
  if (L.exit.open && seen(L.exit.x, L.exit.z)) { dot(L.exit.x, L.exit.z, '#fff', 8); dot(L.exit.x, L.exit.z, '#e5362b', 6); } g.restore();
  g.save(); g.translate(100, 100); g.rotate(Math.PI - p.a); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 8); g.lineTo(0, 4); g.lineTo(-7, 8); g.fill(); g.restore();
}

/* ---------- Full screens ---------- */

let tab = null, sel = null, shop = [];
const sheet = html => { G.paused = true; stick(null); const s = $('sheet'), old = s.querySelector('.scroll')?.scrollTop || 0; s.className = ''; s.hidden = false; s.innerHTML = html; const n = s.querySelector('.scroll'); if (n) n.scrollTop = old; };
export function close() { $('sheet').hidden = true; $('sheet').innerHTML = ''; G.paused = false; tab = sel = null; badge(); save(); }
export function open(t) { if (!G.hero || G.p.dead) return; if (t !== tab) { sel = null; $('sheet').innerHTML = ''; } tab = t; ({ gear, skills, more, dot, manny, subway, codes }[t])(); }
const tabs = on => `<div class="top">${[['gear', 'Gear'], ['skills', 'Skills'], ['more', 'More']].map(([k, n]) => `<button data-tab="${k}" class="${k === on ? 'on' : ''}">${n}${k === 'skills' && G.hero.pts ? ` (${G.hero.pts})` : ''}</button>`).join('')}<button class="x" data-do="close">Close</button></div>`;
const head = n => `<div class="top"><button class="on">${n}</button><span style="color:#8df097;font-weight:700;font-size:20px;margin-left:8px">$${G.hero.cash}</span><button class="x" data-do="close">Close</button></div>`;

function statGrid() { const s = G.S; return `<div class="stats">${[['Damage', Math.round(s.dmg)], ['Attacks a second', s.rate.toFixed(1)], ['Critical', Math.round(s.crit) + '%'], ['Health', s.hp], ['Armor', s.arm], ['Blocked', Math.round(D.armorCut(s.arm, depth()) * 100) + '%'], ['Speed', s.speed.toFixed(1)], ['Cash', '$' + G.hero.cash]].map(([a, b]) => `<div><b>${b}</b>${a}</div>`).join('')}</div>`; }
const lines = it => D.itemLines(it).map(l => `<p>${l}</p>`).join('') + (it.pow ? `<p class="pow">${D.POWERS[it.pow]}</p>` : '');
function gear() {
  const h = G.hero; let card = '';
  const it = sel && [...h.bag, ...Object.values(h.gear)].find(i => i?.id === sel);
  if (it) {
    const on = h.gear[it.slot] === it, cur = h.gear[it.slot], g = on ? 0 : gain(it);
    card = `<div class="card" style="--c:${col(it)}"><h3>${esc(it.name)}${it.up ? ` +${it.up}` : ''}</h3><small>${D.RARITY[it.rar].name} ${D.SLOT_NAMES[it.slot].toLowerCase()}, level ${it.lv}${on ? ', wearing now' : `, <b class="${g >= 0 ? 'up' : 'down'}">${g >= 0 ? '+' : ''}${g}% overall</b>`}</small>
      <div class="cmp"><div>${lines(it)}</div>${on || !cur ? '' : `<div style="color:var(--dim)"><p><b style="color:${col(cur)}">${esc(cur.name)}</b></p>${lines(cur)}</div>`}</div>
      <div class="btns">${on ? '' : '<button class="btn y" data-do="equip">Wear</button>'}${on ? '' : `<button class="btn" data-do="scrap">Scrap for $${D.itemValue(it)}</button>`}<button class="btn" data-do="desel">Done</button></div></div>`;
  }
  const junk = h.bag.filter(i => gain(i) <= 0 && i.rar < 3);
  sheet(tabs('gear') + `<div class="scroll">${statGrid()}<div class="worn">${D.SLOTS.map(s => h.gear[s] ? tile(h.gear[s], `<span>${esc(h.gear[s].name)}</span>`, h.gear[s].id === sel ? 'sel' : '') : `<div class="it"><span style="grid-column:1/3;color:var(--dim)">No ${D.SLOT_NAMES[s].toLowerCase()}</span></div>`).join('')}</div>
    <div class="row"><h2>Bag ${h.bag.length}/${D.BAG}</h2>${junk.length ? `<button class="btn" data-do="junk">Scrap ${junk.length} weaker for $${junk.reduce((a, i) => a + D.itemValue(i), 0)}</button>` : ''}</div>
    <div class="bag">${h.bag.map(i => tile(i, gain(i) > 0 ? '<em>▲</em>' : '', i.id === sel ? 'sel' : '')).join('')}${'<div class="it"></div>'.repeat(D.BAG - h.bag.length)}</div></div>` + card);
}
function skills() {
  const h = G.hero, C = D.CLASSES[h.cls], pips = n => `<div class="pips">${[0, 1, 2, 3, 4].map(i => `<i class="${i < n ? 'f' : ''}"></i>`).join('')}</div>`;
  const btn = (k, i, r, lock) => r >= D.MAX_RANK ? '<b class="up">Max</b>' : lock ? `<small style="color:var(--dim)">Level ${lock}</small>` : `<button class="btn y" data-do="${k}" data-i="${i}" ${h.pts ? '' : 'disabled'}>${r ? 'Raise' : 'Learn'}</button>`;
  sheet(tabs('skills') + `<div class="scroll"><p>${h.pts ? `<b style="color:var(--taxi)">You have ${h.pts} skill point${h.pts > 1 ? 's' : ''} to spend.</b>` : 'You earn a skill point every level.'}</p><h2>Skills</h2>${C.skills.map((s, i) => `<div class="line"><div class="it" style="--c:var(--taxi)">${ICON[s.icon]}</div><div><b>${s.name}</b><p>${s.text(Math.max(1, h.act[i]))} Ready every ${+(s.cd * G.S.cdr).toFixed(1)} seconds.</p>${pips(h.act[i])}</div>${btn('act', i, h.act[i], h.lv < s.lv ? s.lv : 0)}</div>`).join('')}
    <h2>Always on</h2>${C.passives.map((s, i) => `<div class="line"><div class="it" style="--c:#c4c9cf">${ICON.nova}</div><div><b>${s.name}</b><p>${s.text(Math.max(1, h.pas[i]))}${h.pas[i] && h.pas[i] < 5 ? `. Next: ${s.text(h.pas[i] + 1)}` : ''}</p>${pips(h.pas[i])}</div>${btn('pas', i, h.pas[i], 0)}</div>`).join('')}</div>`);
}
const sw = (k, n, t) => `<button class="set ${G.save.set[k] ? 'on' : ''}" data-set="${k}" role="switch" aria-checked="${!!G.save.set[k]}"><span><b>${n}</b><small>${t}</small></span><span class="sw"></span></button>`;
function more() {
  const h = G.hero;
  sheet(tabs('more') + `<div class="scroll">${G.L.hub ? '' : '<button class="big" data-do="home" style="margin-bottom:12px">Call a cab back to Mercy Street</button>'}
    ${sw('auto', 'Use skills for me', 'Good for playing with one thumb. You move, dodge and drink.')}${sw('skip', 'Scrap worn gear', 'Turns weak grey items straight into cash.')}${sw('sound', 'Sound', 'Hits, loot and everything else.')}${sw('music', 'Music', 'The hum under the city.')}
    <h2>This shift</h2><div class="stats"><div><b>${h.kills}</b>Kills</div><div><b>${h.deep}</b>Deepest floor</div><div><b>${Math.floor(h.time / 60)}m</b>Underground</div><div><b>${h.won}</b>Shifts done</div></div>
    <button class="big alt" data-do="codes">Back up or move this save</button><button class="big alt" data-do="quit">Save and change hero</button></div>`);
}
function codes() {
  sheet(`<div class="top"><button class="on">Move a save</button><button class="x" data-do="${G.hero ? 'close' : 'shut'}">Close</button></div><div class="scroll"><h2>Copy out</h2><p>This code holds every hero. Keep it in Notes.</p><textarea id="outc" readonly>${toCode()}</textarea><button class="big" data-do="copy">Copy code</button><h2>Bring in</h2><p id="cmsg">Pasting a code replaces the heroes on this phone.</p><textarea id="inc" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Paste a code"></textarea><button class="big alt" data-do="paste">Replace with this code</button></div>`);
}
const story = () => { const d = G.hero.deep; return d > 9 ? 3 : d > 6 ? 2 : d > 3 ? 1 : 0; };
export function stock() { const d = G.hero.deep; shop = Array.from({ length: 6 }, (_, i) => D.rollItem(G.hero.cls, d, { luck: 1.8, rar: i < 2 ? 1 : undefined, slot: i === 0 ? 'weapon' : undefined })); G.p.hp = G.S.hp; }
function dot() {
  const h = G.hero;
  sheet(head('Dot') + `<div class="scroll"><p class="say">${D.DOT[story()]}</p><div class="line"><div class="it" style="--c:#7dff6a">${ICON.drink}</div><div><b>Energy drink</b><p>Heals half your health. You carry ${h.drinks} of 5.</p></div><button class="btn y" data-do="buydrink" ${h.drinks >= 5 || h.cash < drinkCost() ? 'disabled' : ''}>$${drinkCost()}</button></div>
  ${shop.map((it, i) => { const g = gain(it); return `<div class="line"><div class="it" style="--c:${col(it)}">${icon(it)}</div><div><b style="color:${col(it)}">${esc(it.name)}</b><p>${D.itemLines(it).join(', ')}. ${it.pow ? D.POWERS[it.pow] : ''} <span class="${g >= 0 ? 'up' : 'down'}">${g >= 0 ? '+' : ''}${g}%</span></p></div><button class="btn y" data-do="buy" data-i="${i}" ${h.cash < D.itemPrice(it) || h.bag.length >= D.BAG ? 'disabled' : ''}>$${D.itemPrice(it)}</button></div>`; }).join('')}<p style="color:var(--dim);margin-top:10px">New stock every time you come back up.</p></div>`);
}
const drinkCost = () => 8 + G.hero.deep * 4;
function manny() {
  const h = G.hero;
  sheet(head('Manny') + `<div class="scroll"><p class="say">${D.MANNY[story()]}</p>${D.SLOTS.filter(s => h.gear[s] && s !== 'charm').map(s => { const it = h.gear[s], c = D.upCost(it); return `<div class="line"><div class="it" style="--c:${col(it)}">${icon(it)}</div><div><b style="color:${col(it)}">${esc(it.name)}${it.up ? ` +${it.up}` : ''}</b><p>${D.itemLines(it)[0]}. ${it.up < D.MAX_UP ? '8% more for each upgrade.' : ''}</p></div>${it.up >= D.MAX_UP ? '<b class="up">Max</b>' : `<button class="btn y" data-do="upgrade" data-slot="${s}" ${h.cash < c ? 'disabled' : ''}>$${c}</button>`}</div>`; }).join('')}</div>`);
}
let tier = null;
function subway() {
  const h = G.hero, top = Math.floor((h.deep - 1) / 9); tier = tier === null || tier > top ? top : tier; const list = []; for (let d = Math.min(h.deep, tier * 9 + 9); d > tier * 9; d--) list.push(D.floorInfo(d));
  sheet(head('Where to?') + `<div class="scroll">${top ? `<div class="row"><button class="btn" data-do="tier" data-i="-1" ${tier ? '' : 'disabled'}>Earlier</button><b>${tier ? `Overtime ${tier}` : 'First shift'}</b><button class="btn" data-do="tier" data-i="1" ${tier < top ? '' : 'disabled'}>Later</button></div>` : ''}<div class="floors">${list.map((f, i) => `<button data-do="go" data-i="${f.d}" class="${f.d === h.deep ? 'on' : ''}"><span>${f.name}<br><small>${f.place}</small></span><small>${f.boss ? 'Boss' : `Floor ${f.n}`}</small></button>`).join('')}</div></div>`);
}
export function died() {
  if (!G.hero) return; const h = G.hero, lost = Math.round(h.cash * .1); h.cash -= lost; tab = 'dead'; save();
  sheet(`<div class="center"><h2>Clocked out</h2><p>You dropped ${lost ? `$${lost}` : 'nothing'} on the way back up. Your gear and level are safe.</p><button class="big" data-do="retry">Try this floor again</button><button class="big alt" data-do="home">Back to Mercy Street</button></div>`);
}
export function ending(first) {
  if (!G.hero || G.p.dead) return; tab = 'end';
  sheet(`<div class="center"><h2>Rent is paid</h2><p>${first ? 'The Landlord is gone. Upstairs, the clock still says 3:13, and something new is moving in below. Overtime is open: same city, tougher monsters, better loot.' : 'Another landlord down. The next Overtime shift is open.'}</p><button class="big" data-do="close">Grab the loot</button></div>`);
}

/* ---------- Taps ---------- */

const DO = {
  close, desel() { sel = null; gear(); }, equip() { equip(G.hero.bag.find(i => i.id === sel)); sfx('item'); sel = null; gear(); },
  scrap() { const h = G.hero, i = h.bag.findIndex(i => i.id === sel); if (i < 0) return; h.cash += D.itemValue(h.bag[i]); h.bag.splice(i, 1); sfx('cash'); sel = null; gear(); },
  junk() { const h = G.hero; for (const it of h.bag.filter(i => gain(i) <= 0 && i.rar < 3)) { h.cash += D.itemValue(it); h.bag.splice(h.bag.indexOf(it), 1); } sel = null; sfx('cash'); gear(); },
  act(e) { spend(G.hero.act, e.dataset.i); }, pas(e) { spend(G.hero.pas, e.dataset.i); },
  home() { close(); toHub(); quest(); }, retry() { const d = G.L.depth; close(); toFloor(d); quest(); }, quit() { close(); store(); showTitle(); }, codes() { open('codes'); },
  shut() { $('sheet').hidden = true; $('sheet').innerHTML = ''; G.paused = false; },
  copy() { const t = $('outc'); t.select(); const ok = () => toastIn('Copied. Paste it into Notes.'); if (navigator.clipboard) navigator.clipboard.writeText(t.value).then(ok, () => toastIn('Hold the code above, then tap Copy.')); else toastIn('Hold the code above, then tap Copy.'); },
  paste() { const s = fromCode($('inc').value); if (!s) { toastIn('That code didn\'t work. Check that you copied all of it.'); sfx('no'); return; } s.set = { ...fresh().set, ...s.set }; G.hero = null; G.save = s; if (!D.CLASSES[s.last]) s.last = 'bouncer'; store(); applySettings(); DO.shut(); tab = null; showTitle(); },
  buydrink() { const h = G.hero, c = drinkCost(); if (h.cash < c || h.drinks >= 5) return; h.cash -= c; h.drinks++; sfx('drink'); dot(); },
  buy(e) { const h = G.hero, i = +e.dataset.i, it = shop[i], c = D.itemPrice(it); if (h.cash < c || h.bag.length >= D.BAG) return; h.cash -= c; shop.splice(i, 1); h.bag.push(it); if (gain(it) > 0) equip(it); sfx('item'); dot(); },
  upgrade(e) { const h = G.hero, it = h.gear[e.dataset.slot], c = D.upCost(it); if (h.cash < c) return; h.cash -= c; it.up++; refresh(); sfx('prime'); manny(); },
  go(e) { const d = +e.dataset.i; close(); toFloor(d); quest(); }, tier(e) { tier += +e.dataset.i; subway(); },
};
function spend(list, i) { const h = G.hero; if (!h.pts || list[i] >= D.MAX_RANK) return; h.pts--; list[i]++; refresh(); sfx('level'); skills(); }
const toastIn = t => { const m = $('cmsg'); m.textContent = t; m.style.color = '#ffc21a'; m.scrollIntoView({ block: 'center' }); };
export function useNear() { const n = G.near; if (!n || G.paused) return; sfx('ui'); if (n.id === 'next') { const d = G.L.depth; if (d % 9 === 0) { toHub(); quest(); } else { toFloor(d + 1); quest(); } } else open(n.id); }

/* ---------- Thumbs and keys ---------- */

let pid = null, ox = 0, oy = 0;
function stick(e) {
  const pad = $('pad'); if (!e) { pid = null; G.input.x = G.input.z = 0; pad.classList.remove('on'); return; }
  let dx = e.clientX - ox, dy = e.clientY - oy; const d = Math.hypot(dx, dy), m = 46;
  if (d > m * 1.6) { ox += dx * (1 - m * 1.6 / d); oy += dy * (1 - m * 1.6 / d); dx = e.clientX - ox; dy = e.clientY - oy; }
  const q = Math.hypot(dx, dy), k = q > m ? m / q : 1; pad.style.left = ox + 'px'; pad.style.top = oy + 'px'; pad.firstChild.style.transform = `translate(${dx * k}px,${dy * k}px)`; G.input.x = dx * k / m; G.input.z = dy * k / m;
}
export function init() {
  const s = read(); G.save = valid(s) ? { ...fresh(), ...s, set: { ...fresh().set, ...s.set } } : fresh(); if (!D.CLASSES[G.save.last]) G.save.last = 'bouncer'; applySettings();
  const v = $('view');
  v.addEventListener('pointerdown', e => { wake(); if (G.mode !== 'play' || G.paused || pid !== null) return; e.preventDefault(); pid = e.pointerId; try { v.setPointerCapture(pid); } catch {} ox = e.clientX; oy = e.clientY; $('pad').classList.add('on'); stick(e); });
  v.addEventListener('pointermove', e => { if (e.pointerId === pid) stick(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) v.addEventListener(n, e => { if (e.pointerId === pid) stick(null); });
  const press = (id, f) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); wake(); if (!G.paused && G.mode === 'play') f(); });
  for (let i = 0; i < 3; i++) press('k' + i, () => { if (!G.hero.act[i]) { const s = D.CLASSES[G.hero.cls].skills[i]; toast(s.name, G.hero.lv < s.lv ? `Unlocks at level ${s.lv}` : 'Spend a skill point to learn it', '#fff', G.hero.lv < s.lv ? null : () => open('skills')); sfx('no'); return; } G.input.skill[i] = true; });
  press('kd', () => G.input.dodge = true); press('kh', () => G.input.drink = true);
  $('menu').onclick = () => { sfx('ui'); open('gear'); }; $('badge').onclick = () => { sfx('ui'); open('skills'); }; $('act').onclick = useNear; $('start').onclick = begin; $('code').onclick = codes;
  $('picks').onclick = e => { const b = e.target.closest('button'); if (b) { wake(); sfx('ui'); choose(b.dataset.c); } };
  $('sheet').onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; wake(); const d = b.dataset; if (d.do) DO[d.do](b); else if (d.tab) { sfx('ui'); open(d.tab); } else if (d.set) { G.save.set[d.set] = !G.save.set[d.set]; applySettings(); sfx('ui'); store(); more(); } else if (d.id) { sel = +d.id === sel ? null : +d.id; sfx('ui'); gear(); } };
  const held = {}, mv = () => { G.input.x = (held.d || held.arrowright ? 1 : 0) - (held.a || held.arrowleft ? 1 : 0); G.input.z = (held.s || held.arrowdown ? 1 : 0) - (held.w || held.arrowup ? 1 : 0); };
  addEventListener('keydown', e => { if (e.target.tagName === 'TEXTAREA' || e.repeat) return; const k = e.key.toLowerCase(); if (G.mode !== 'play') return; if (k === 'escape' || k === 'i') { if (G.paused) { if (tab !== 'dead') close(); } else open('gear'); return; } if (G.paused) return; if (k === ' ') { e.preventDefault(); G.input.dodge = true; } else if (k === 'q') G.input.drink = true; else if (k === 'e') useNear(); else if ('123'.includes(k)) G.input.skill[k - 1] = true; else { held[k] = 1; mv(); } });
  addEventListener('keyup', e => { const k = e.key.toLowerCase(); if (held[k]) { held[k] = 0; mv(); } });
  for (const n of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(n, e => { if (e.target.tagName !== 'TEXTAREA') e.preventDefault(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { stick(null); if (G.hero) store(); } });
  G.ui = { toast, banner, found, hurt, near, quest, hud, died, ending, stock, store, open };
  showTitle();
}
export { toCode, fromCode, begin, choose };

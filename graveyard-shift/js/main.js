import { G, initView, frame, tick, step, draw, toHub, toFloor, useSkill, resize } from './game.js';
import * as ui from './ui.js';
import * as D from './data.js';
import { sleep, wake } from './audio.js';

const load = document.getElementById('load');
try {
  await Promise.race([Promise.all(['400 40px "Pirata One"', '700 20px "Barlow Condensed"', '500 20px "Barlow Condensed"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
  initView(document.getElementById('view'), document.getElementById('over'));
  ui.init(); load.remove(); requestAnimationFrame(frame);
} catch (e) {
  console.error(e); load.textContent = 'This phone could not start the 3D view. Close other tabs and reload.';
}
document.addEventListener('visibilitychange', () => document.hidden ? sleep() : wake());
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !window.claude && self === top)
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => { if (!localStorage.getItem('graveyard-shift-offline')) { localStorage.setItem('graveyard-shift-offline', '1'); G.ui?.banner('Ready offline', 'You can play without a connection'); } }).catch(() => {});

// Used by automatic play tests.
window.shift = { G, D, ui, step, draw, tick, toHub, toFloor, useSkill, resize };

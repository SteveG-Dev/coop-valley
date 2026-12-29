// Things to get better at and be proud of: goals and levels with a choice of perks, the Egg Dash,
// fishing, the giant pumpkin and the garden shop. game.js passes in what it needs to share (C).
import * as THREE from './three.module.min.js';

const $ = id => document.getElementById(id), TAU = Math.PI * 2;
const pick = a => a[Math.floor(Math.random() * a.length)];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

/* ---------- perks: one of three on every level, kept for good ---------- */
export const PERKS = [
  { id: 'feet',   name: 'Quick feet',    text: 'Run 5% faster',                 max: 6 },
  { id: 'hands',  name: 'Strong arms',   text: 'Carry 2 more',                  max: 8 },
  { id: 'hens',   name: 'Happy hens',    text: 'Hens lay 10% faster',           max: 10 },
  { id: 'price',  name: 'Good haggler',  text: 'Earn 5% more on every sale',    max: 20 },
  { id: 'crew',   name: 'Team spirit',   text: 'Farmhands work 10% faster',     max: 8 },
  { id: 'luck',   name: 'Lucky charm',   text: 'Surprises pay 15% more',        max: 10 },
  { id: 'night',  name: 'Night shift',   text: 'Farmhands work 1 hour longer while you are away', max: 6 },
  { id: 'magnet', name: 'Coin magnet',   text: 'Coins jump to you from further', max: 4 },
];
/* ---------- fish: the rarer ones need a well-timed catch ---------- */
export const FISH = [
  { id: 'minnow', name: 'Minnow',        c: ['#9fc4d8', '#6f9ab5'], cm: [6, 14],   v: 6,   w: 30 },
  { id: 'perch',  name: 'Perch',         c: ['#b7c65a', '#7d8f33'], cm: [15, 32],  v: 9,   w: 24 },
  { id: 'carp',   name: 'Carp',          c: ['#d99a4e', '#a86a28'], cm: [25, 60],  v: 13,  w: 18 },
  { id: 'trout',  name: 'Rainbow trout', c: ['#f0a0a8', '#6fb0c8'], cm: [28, 70],  v: 18,  w: 12 },
  { id: 'cat',    name: 'Catfish',       c: ['#7a6a86', '#4c4058'], cm: [40, 110], v: 26,  w: 8 },
  { id: 'koi',    name: 'Koi',           c: ['#ffffff', '#f0602c'], cm: [30, 80],  v: 34,  w: 5 },
  { id: 'moon',   name: 'Moonfish',      c: ['#cfd8ff', '#7f8cf0'], cm: [35, 90],  v: 55,  w: 2.2 },
  { id: 'gold',   name: 'Old Goldie',    c: ['#ffe27a', '#e0a010'], cm: [90, 160], v: 120, w: .8 },
];
/* ---------- the garden shop ---------- */
export const DECOR = [
  { id: 'flowers', name: 'Flower beds',   cost: 80 },
  { id: 'lamps',   name: 'Path lamps',    cost: 160 },
  { id: 'crow',    name: 'Scarecrow',     cost: 280 },
  { id: 'arch',    name: 'Welcome arch',  cost: 450 },
  { id: 'fountain', name: 'Fountain',     cost: 800 },
  { id: 'lights',  name: 'Market lights', cost: 1300 },
  { id: 'statue',  name: 'Golden hen',    cost: 2200 },
  { id: 'mill',    name: 'Windmill',      cost: 3600 },
];
export const MEDALS = [['bronze', 100, 1], ['silver', 220, 1.5], ['gold', 380, 2.5], ['diamond', 700, 4]];
export const DASH_SECS = 45, DASH_AT = [2, 12.6], POND = [23, 8.6], JETTY = [18.2, 8.6], PUMP_AT = [-7.6, 6.4];

export function repairExtras(s){
  const n = (v, d = 0, max = 1e12) => Number.isFinite(v) && v >= 0 ? Math.min(max, v) : d, obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  s.lv = Math.max(1, Math.floor(n(s.lv, 1, 999))); s.xp = Math.floor(n(s.xp, 0, 99)); s.picks = Math.floor(n(s.picks, 0, 50));
  const p = obj(s.perks); s.perks = {}; for (const k of PERKS) s.perks[k.id] = Math.floor(n(p[k.id], 0, k.max));
  const st = obj(s.st); s.st = {}; for (const k in st) if (Number.isFinite(st[k])) s.st[k] = st[k];
  s.goals = Array.isArray(s.goals) ? s.goals.filter(g => g && typeof g.k === 'string' && GOALS[g.k] && g.n > 0 && Number.isFinite(g.from)).slice(0, 3) : [];
  const w = obj(s.swaps); s.swaps = { day: typeof w.day === 'string' ? w.day : '', n: Math.floor(n(w.n, 0, 3)) };
  const d = obj(s.dash); s.dash = { best: Math.floor(n(d.best)), day: typeof d.day === 'string' ? d.day : '', paid: Math.floor(n(d.paid, 0, 4)) };
  const f = obj(s.fish); s.fish = {}; for (const k of FISH) if (Array.isArray(f[k.id])) s.fish[k.id] = [Math.floor(n(f[k.id][0])), Math.floor(n(f[k.id][1]))];
  const u = obj(s.pump); s.pump = { kg: n(u.kg, 0, 99999), days: Math.floor(n(u.days)), last: typeof u.last === 'string' ? u.last : '', best: n(u.best, 0, 99999), won: Math.floor(n(u.won)) };
  s.decor = Array.isArray(s.decor) ? DECOR.filter(k => s.decor.includes(k.id)).map(k => k.id) : [];
}
/* ---------- goals: what is counted, how it reads, how much, and when it makes sense ---------- */
const GOALS = {
  egg:    { t: n => `Sell ${n} eggs`,               n: L => 14 + 8 * L, ok: () => 1 },
  cake:   { t: n => `Sell ${n} cakes`,              n: L => 4 + 2 * L,  ok: C => C.built('bakery') },
  juice:  { t: n => `Sell ${n} bottles of juice`,   n: L => 4 + 2 * L,  ok: C => C.built('press') },
  apple:  { t: n => `Pick ${n} apples`,             n: L => 10 + 3 * L, ok: C => C.built('orchard') },
  milk:   { t: n => `Sell ${n} bottles of milk`,    n: L => 8 + 3 * L,  ok: C => C.built('meadow') },
  earn:   { t: n => `Earn ${C2.fmt(n)} coins`,      n: L => C2.treat() * (5 + Math.min(8, L)), ok: () => 1 },
  caught: { t: n => n > 1 ? `Catch ${n} golden hens` : 'Catch a golden hen', n: L => 1 + (L > 5), ok: C => C.built('basket1') },
  foxes:  { t: () => 'Chase off a fox',             n: () => 1,         ok: C => C.built('feed1') },
  gifts:  { t: () => 'Open a gift drop',            n: () => 1,         ok: C => C.built('feed1') },
  orders: { t: () => 'Finish a truck order',        n: () => 1,         ok: C => C.built('coop2') && C.ordersLeft() > 0 },
  built:  { t: () => 'Build something new',         n: () => 1,         ok: C => C.canBuild() },
  big:    { t: n => n > 1 ? `Make ${n} big sales (10 at once)` : 'Make a big sale (10 at once)', n: L => 1 + Math.min(4, L >> 1), ok: C => C.built('basket1') },
  dash:   { t: n => `Score ${n} in the Egg Dash`,   n: () => Math.max(80, Math.min(900, Math.ceil((C2.S().dash.best * .9) / 10) * 10)), ok: C => C.built('feed1'), max: 1 },
  fish:   { t: n => `Catch ${n} fish`,              n: L => 2 + Math.min(4, L >> 2), ok: C => C.built('pond') },
  perfect: { t: () => 'Make a perfect catch',       n: () => 1,         ok: C => C.built('pond') },
  sit:    { t: () => 'Sit with your dog',           n: () => 1,         ok: C => C.built('dog') },
};
let C2 = null;

export function createExtras(C){
  C2 = C; const { scene, W, part, bake, group, GEO, mat, Sound, near, clamp, player } = C, S = C.S;
  const perk = id => S().perks[id] || 0;
  const icon = (w, h, inner) => { const d = el('div'); d.innerHTML = `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${inner}</svg>`; return d.firstChild; };
  const busy = () => !!(dash || fish);

  /* ================= Goals and levels ================= */
  const need = () => Math.min(6, 2 + S().lv);
  const count = g => { const v = S().st[g.k] || 0; return GOALS[g.k].max ? (v >= g.n ? g.n : Math.min(v, g.n - 1)) : Math.max(0, Math.min(g.n, v - g.from)); };
  function newGoal(){
    const s = S(), have = s.goals.map(g => g.k), L = s.lv;
    const first = s.lv === 1 && !s.st.goals0 ? [['egg', 6], ['built', 1], ['earn', 30]].find(([k]) => !have.includes(k)) : null;
    const can = Object.keys(GOALS).filter(k => !have.includes(k) && k !== s.lastGoal && GOALS[k].ok(C)), k = first ? first[0] : pick(can.length ? can : ['egg']), G = GOALS[k];
    if (G.max) s.st[k] = 0;
    s.goals.push({ k, n: Math.round(first ? first[1] : G.n(L)), from: s.st[k] || 0 });
  }
  function bump(k, by = 1, best = false){
    const s = S(); s.st[k] = best ? Math.max(s.st[k] || 0, by) : (s.st[k] || 0) + by;
  }
  // three goals a day can be swapped for others
  const swapsLeft = () => { const s = S(); return 3 - (s.swaps && s.swaps.day === C.dayKey() ? s.swaps.n : 0); };
  function swapGoal(g){ const s = S(), i = s.goals.indexOf(g); if (i < 0 || swapsLeft() <= 0) return; s.swaps = { day: C.dayKey(), n: 4 - swapsLeft() }; s.goals.splice(i, 1); s.lastGoal = g.k; s.st.goals0 = 1; newGoal(); C.persist(); paintGoal(); openBook('goals'); }
  let goalT = 0;
  function stepGoals(dt){
    goalT -= dt; if (goalT > 0) return; goalT = .3; const s = S();
    while (s.goals.length < 3) newGoal();
    const i = s.goals.findIndex(g => count(g) >= g.n); if (i < 0) return;
    const g = s.goals[i]; s.lastGoal = g.k; s.st.goals0 = 1; s.st.goals = (s.st.goals || 0) + 1; s.goals.splice(i, 1); newGoal();
    const pay = Math.max(4, Math.round(C.treat() * .4)); C.addCoins(pay); C.floatText('GOAL! +' + C.fmt(pay), player.x, 3.7, player.z, 'built'); Sound.coin(12); C.cheer();
    if (++s.xp >= need()){ s.xp = 0; s.lv++; s.picks++; } C.persist(); paintGoal();
  }
  function paintGoal(){
    const s = S(), g = s.goals.slice().sort((a, b) => count(b) / b.n - count(a) / a.n)[0]; if (!g) return;
    const t = `${GOALS[g.k].t(g.n)}`, p = g.n > 1 ? `${C.fmt(count(g))}/${C.fmt(g.n)}` : ''; const q = $('quest'), key = s.lv + t + p + s.xp; if (q.dataset.k === key) return; q.dataset.k = key;
    q.querySelector('em').textContent = 'Level ' + s.lv; q.querySelector('b').textContent = t; q.querySelector('span').textContent = p;
  }
  // the level card: three perks to choose from
  function offerPerks(){
    const s = S(); const can = PERKS.filter(p => perk(p.id) < p.max), three = []; if (!can.length){ s.picks = 0; return; }
    while (three.length < Math.min(3, can.length)){ const p = pick(can); if (!three.includes(p)) three.push(p); }
    $('lvN').textContent = 'Level ' + (s.lv - s.picks + 1) + '!'; const at = performance.now();
    $('perks').replaceChildren(...three.map(p => { const b = el('button', 'perk'), have = perk(p.id); b.dataset.perk = p.id; b.append(perkIcon(p.id), el('b', '', p.name), el('span', '', p.text), el('i', '', have ? 'Have ' + have : 'New'));
      b.onclick = () => { if (performance.now() - at < 500 || !s.picks) return; s.perks[p.id] = have + 1; s.picks--; $('level').classList.remove('on'); Sound.init(); Sound.build(); C.cheer(); C.persist(); C.toast(`${p.name}: ${p.text.toLowerCase()}`); }; return b; }));
    $('level').classList.add('on'); Sound.build();
  }
  const PI = { feet: '<path d="M7 5h6l1 9 7 3v3H6z" fill="#3a8de0"/><path d="M2 9h3M1 13h4M2 17h3" stroke="#3a1f0c" stroke-width="1.8" stroke-linecap="round"/>', hands: '<path d="M3 11h18l-2.500 9h-13z" fill="#c98b4a"/><path d="M6 11c0-8 12-8 12 0" fill="none" stroke="#7a4a22" stroke-width="2"/>', hens: '<ellipse cx="12" cy="13" rx="7" ry="8.500" fill="#fff1d6" stroke="#c9a86a" stroke-width="1.500"/>', price: '<circle cx="12" cy="12" r="9" fill="#ffc327" stroke="#b07400" stroke-width="2"/><path d="M12 7v10M9 10l3-3 3 3" stroke="#7a5200" stroke-width="2" fill="none"/>', crew: '<circle cx="8" cy="8" r="3.500" fill="#e8453a"/><circle cx="16.500" cy="8" r="3.500" fill="#4fa055"/><path d="M2 20c0-8 12-8 12 0zM12 20c0-8 10-8 10 0z" fill="#3a1f0c" opacity=".75"/>', luck: '<g fill="#4fb04a"><circle cx="9" cy="8.500" r="4"/><circle cx="15.500" cy="8.500" r="4"/><circle cx="9" cy="15" r="4"/><circle cx="15.500" cy="15" r="4"/></g>', night: '<path d="M16 3a9 9 0 1 0 5 13A8 8 0 0 1 16 3z" fill="#7a6ad8"/>', magnet: '<path d="M5 3v9a7 7 0 0 0 14 0V3h-4v9a3 3 0 0 1-6 0V3z" fill="#e8453a"/><path d="M5 3h4v3H5zM15 3h4v3h-4z" fill="#dfe5ea"/>' };
  const perkIcon = id => icon(24, 24, PI[id]);

  /* ================= The Egg Dash: 45 seconds, chain your pick-ups, beat your best ================= */
  let dash = null, dashPad = null, standT = 0;
  const KINDS = [['white', 0xfff6e4, 1, 1], ['brown', 0xc98048, 3, 1.15], ['gold', 0xffcf3a, 10, 1.35]];
  function dashSign(){
    const g = group(DASH_AT[0], DASH_AT[1]); part(g, GEO.cyl, 0xe8453a, 0, .03, 0, 1.15, .05, 1.15); part(g, GEO.cyl, 0xffffff, 0, .05, 0, .85, .05, .85); part(g, GEO.cyl, 0xe8453a, 0, .07, 0, .5, .05, .5);
    part(g, GEO.box, 0x7a4a22, 1.35, .8, 0, .1, 1.6, .1); part(g, GEO.sph, 0xffcf3a, 1.35, 1.7, 0, .24, .24, .24); part(g, GEO.cyl, 0xffcf3a, 1.35, 1.52, 0, .28, .06, .28); bake(g);
    const l = el('div', 'pad order'); l.append(el('b', '', 'Egg Dash'), el('span', ''), el('i', 'plain', 'Stand here to start')); $('labels').appendChild(l); dashPad = { g, l };
  }
  function startDash(){
    for (const k of ['away', 'dashEnd', 'toast']) $(k).classList.remove('on'); if (fish) stopFish();
    dash = { t: DASH_SECS, ready: 3, score: 0, chain: 0, chainT: 0, eggs: [], n: 0 }; C.calm(); $('dash').classList.add('on'); Sound.bell(); standT = -1;
  }
  function spawnEgg(){
    const s = solidsNow(); let x = 0, z = 0;
    for (let k = 0; k < 24; k++){ const a = Math.random() * TAU, r = 2.6 + Math.random() * 6.4; x = clamp(player.x + Math.cos(a) * r, -18, C.eastX() - 1); z = clamp(player.z + Math.sin(a) * r, -5, 13.5); if (!s.some(b => Math.abs(x - b[0]) < b[2] + .5 && Math.abs(z - b[1]) < b[3] + .5) && !dash.eggs.some(e => Math.hypot(e.x - x, e.z - z) < 1.1)) break; }
    const q = Math.random(), K = KINDS[q < .09 ? 2 : q < .36 ? 1 : 0], m = new THREE.Mesh(GEO.sph, mat(K[1], .35, false)); m.castShadow = true; m.scale.set(.2 * K[3], .26 * K[3], .2 * K[3]); m.position.set(x, 0, z); scene.add(m);
    dash.eggs.push({ m, x, z, v: K[2], k: K[0], t: 0, life: K[0] === 'gold' ? 5 : 9 + Math.random() * 3 });
  }
  let solidsNow = () => C.solids();
  function stepDash(dt, me){
    const D = dash; if (D.ready > 0){ const a = Math.ceil(D.ready); D.ready -= dt; if (Math.ceil(D.ready) !== a) Sound.pick(D.ready <= 0 ? 16 : 4); if (D.ready <= 0) for (let k = 0; k < 9; k++) spawnEgg(); return; }
    D.t -= dt; D.chainT -= dt; if (D.chainT <= 0 && D.chain) D.chain = 0;
    for (const e of D.eggs){
      e.t += dt; e.life -= dt;
      if (Math.hypot(e.x - me[0], e.z - me[1]) < 1.05){
        e.gone = 1; D.n++; D.chain = Math.min(40, D.chain + 1); D.chainT = 1.05; const x = mult(D.chain), p = e.v * x; D.score += p; Sound.coin(Math.min(14, D.chain)); C.floatText('+' + p, e.x, 1.3, e.z, e.k === 'gold' ? 'built' : 'coin'); if (e.k === 'gold') C.buzz(25);
      } else if (e.life <= 0) e.gone = 1;
    }
    for (const e of D.eggs) if (e.gone) scene.remove(e.m); D.eggs = D.eggs.filter(e => !e.gone); while (D.eggs.length < 9) spawnEgg();
    if (D.t <= 0) endDash();
  }
  const mult = c => c >= 28 ? 5 : c >= 18 ? 4 : c >= 10 ? 3 : c >= 4 ? 2 : 1;
  function endDash(){
    const D = dash, s = S(); for (const e of D.eggs) scene.remove(e.m); dash = null; $('dash').classList.remove('on');
    const best = D.score > s.dash.best, was = s.dash.best; if (best) s.dash.best = D.score; bump('dash', D.score, true);
    const m = MEDALS.reduce((a, q, i) => D.score >= q[1] ? i + 1 : a, 0); if (s.dash.day !== C.dayKey()){ s.dash.day = C.dayKey(); s.dash.paid = 0; }
    // each medal pays once a day; after that you play for the record
    let pay = 0; for (let i = s.dash.paid; i < m; i++) pay += Math.round(C.treat() * MEDALS[i][2]); s.dash.paid = Math.max(s.dash.paid, m); if (pay) C.addCoins(pay);
    $('dsScore').textContent = D.score; $('dsBest').textContent = best ? (was ? `New best! You beat ${was}` : 'Your first score!') : `Your best is ${s.dash.best}`; $('dsBest').className = best ? 'win' : '';
    $('dsMedals').replaceChildren(...MEDALS.map((q, i) => { const d = el('div', i < m ? 'got' : ''); d.append(medal(q[0]), el('span', '', String(q[1]))); return d; }));
    const nx = MEDALS[m]; $('dsNote').textContent = (pay ? `+${C.fmt(pay)} coins. ` : '') + (nx ? `${nx[1] - D.score} more for ${nx[0]}.` : 'Top medal! Now beat your own best.');
    $('dashEnd').classList.add('on'); if (best || pay) Sound.build(); C.persist();
  }
  const medal = k => { const c = { bronze: ['#d08a52', '#9a5a2a'], silver: ['#dfe5ea', '#9aa6b0'], gold: ['#ffd84a', '#c98a00'], diamond: ['#9ff0ff', '#2f9fd0'] }[k]; return icon(24, 28, `<path d="M6 1h5l3 9H9zM18 1h-5l-3 9h5z" fill="#e8453a"/><circle cx="12" cy="18" r="8.500" fill="${c[0]}" stroke="${c[1]}" stroke-width="2"/><path d="M12 13l1.500 3.200 3.500.400-2.600 2.300.700 3.400-3.100-1.700-3.100 1.700.700-3.400L7 16.600l3.500-.400z" fill="${c[1]}"/>`); };
  $('dsAgain').onclick = () => { Sound.init(); startDash(); }; $('dsOk').onclick = () => $('dashEnd').classList.remove('on');

  /* ================= Fishing: wait for the bite, then stop the marker in the green ================= */
  let fish = null, still = 0, rod = null;
  function pondBuild(){
    const g = group(POND[0], POND[1]); const round = new THREE.CylinderGeometry(1, 1, 1, 44), P = (c, y, a, b) => { const m = new THREE.Mesh(round, mat(c, c === 0x4aa8d8 ? .15 : .9, false)); m.position.y = y; m.scale.set(a, .04, b); m.receiveShadow = true; g.add(m); return m; };
    P(0xd9c08a, .02, 4.7, 3.9); P(0x4aa8d8, .05, 4.2, 3.4); P(0x7cc8ea, .075, 2.6, 2);
    const d = new THREE.Group(); g.add(d); for (let k = 0; k < 6; k++) part(d, GEO.box, k % 2 ? 0xa8743f : 0x9a6632, -5.1 + k * .38, .2, 0, .34, .1, 1.5); for (const [x, z] of [[-5.1, .7], [-5.1, -.7], [-3.2, .7], [-3.2, -.7]]) part(d, GEO.cyl6, 0x6b4128, x, .25, z, .08, .6, .08);
    for (const [x, z, r] of [[1.6, 1.8, .42], [2.4, .9, .3], [.2, -2.2, .38], [-1.2, 2.3, .33]]) part(d, GEO.cyl, 0x4fa040, x, .11, z, r, .03, r); part(d, GEO.sph, 0xff9fc0, 1.7, .18, 1.75, .13, .1, .13);
    for (let k = 0; k < 9; k++){ const a = .7 + k * .22; part(d, GEO.cone5, 0x5c9a3a, Math.cos(a) * 4.3, .5, Math.sin(a) * 3.6, .07, 1, .07); part(d, GEO.cyl6, 0x7a4a22, Math.cos(a) * 4.3, 1.05, Math.sin(a) * 3.6, .06, .22, .06); }
    for (const [x, z, r] of [[-1.5, -3.6, .35], [2.6, -3.1, .45], [4.4, .4, .4]]) part(d, GEO.ico, 0x9aa0a6, x, .15, z, r, r * .7, r); bake(d);
    const shadow = [0, 1, 2].map(k => { const m = new THREE.Mesh(GEO.sph, new THREE.MeshBasicMaterial({ color: 0x1f5a80, transparent: true, opacity: .35 })); m.scale.set(.34, .02, .12); m.position.y = .105; g.add(m); return { m, a: k * 2.1, r: .5 + k * .16 }; });
    const bob = new THREE.Group(); part(bob, GEO.sph, 0xe8453a, 0, .06, 0, .13, .13, .13); part(bob, GEO.sph, 0xffffff, 0, 0, 0, .125, .1, .125); bob.visible = false; scene.add(bob);
    const line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3)), new THREE.LineBasicMaterial({ color: 0xffffff })); line.frustumCulled = false; line.visible = false; scene.add(line);
    const stick = new THREE.Mesh(GEO.cyl6, mat(0x8a5a2c)); stick.scale.set(.025, 1.9, .025); stick.visible = false; scene.add(stick);
    const l = el('div', 'pad order'); l.append(el('b', '', 'Fishing'), el('i', 'plain', 'Stand still on the jetty')); $('labels').appendChild(l); rod = { bob, line, stick, shadow, l }; W.pond = { g };
  }
  function cast(){ fish = { mode: 'wait', t: 1.1 + Math.random() * 2.2, x: POND[0] - 2 + Math.random() * 1.6, z: POND[1] - .9 + Math.random() * 1.8 }; Sound.pick(2); }
  function stopFish(){ fish = null; $('reel').classList.remove('on'); }
  function tap(){
    if (!fish || $('dashEnd').classList.contains('on')) return false;
    if (fish.mode === 'wait'){ C.floatText('Too early!', player.x, 2.6, player.z, 'full'); fish.t = 1.2 + Math.random() * 1.8; return true; }
    if (fish.mode === 'reel' && fish.t > .22){ const off = Math.abs(fish.at - fish.mid) / fish.half; land(off <= .3 ? 2 : off <= 1 ? 1 : 0); return true; }
    return true;
  }
  function land(q){
    if (!q){ C.floatText('It got away!', player.x, 2.6, player.z, 'full'); fish.mode = 'rest'; fish.t = .9; $('reel').classList.remove('on'); return; }
    const s = S(), w = FISH.map((f, i) => i > 3 ? f.w * (q === 2 ? 2.6 : 1) : f.w * (q === 2 ? .8 : 1)), tot = w.reduce((a, b) => a + b, 0); let r = Math.random() * tot, i = 0; while (i < FISH.length - 1 && (r -= w[i]) > 0) i++;
    const F = FISH[i], cm = Math.round(F.cm[0] + (F.cm[1] - F.cm[0]) * Math.min(1, Math.random() ** 1.7 + (q === 2 ? .22 : 0))), old = s.fish[F.id] || [0, 0], fresh = !old[0], record = cm > old[1];
    s.fish[F.id] = [old[0] + 1, Math.max(old[1], cm)]; const pay = Math.round(F.v * (.7 + .6 * (cm - F.cm[0]) / (F.cm[1] - F.cm[0])) * C.sellMult() * (q === 2 ? 1.5 : 1)); C.addCoins(pay); bump('fish'); if (q === 2) bump('perfect');
    C.floatText(`${F.name}, ${cm} cm`, player.x, 2.7, player.z, 'built'); C.floatText('+' + C.fmt(pay), player.x + 1, 1.7, player.z, 'coin big'); Sound.coin(q === 2 ? 12 : 6); C.buzz(30); C.cheer(); if (fresh || q === 2) Sound.build();
    C.toast(fresh ? `New for your album: ${F.name}!` : record ? `Your biggest ${F.name} yet: ${cm} cm!` : q === 2 ? 'Perfect catch!' : 'Nice catch!'); fish.mode = 'rest'; fish.t = 1.3; $('reel').classList.remove('on'); for (let k = 0; k < 5; k++) C.puff(fish.x, fish.z, .25); C.persist();
  }
  function stepFish(dt, me){
    if (!C.built('pond')) return; still = player.moving ? 0 : still + dt; const here = near(me, JETTY, 1.7);
    if (!here || player.moving){ if (fish) stopFish(); return; }
    if (!fish){ if (still > .45 && !W.fox) cast(); return; }
    player.face = 0; fish.t -= fish.mode === 'reel' ? -dt : dt;
    if (fish.mode === 'wait' && fish.t <= 0){ const ease = Math.min(.5, (S().st.fish || 0) * .015); Object.assign(fish, { mode: 'reel', t: 0, at: 0, dir: 1, half: .12 - ease * .06, mid: .3 + Math.random() * .4, sp: .85 + ease * .9 + Math.random() * .25 }); $('reel').classList.add('on'); Sound.bell(); C.buzz([15, 30, 15]);
      $('reel').querySelector('.ok').style.cssText = `left:${(fish.mid - fish.half) * 100}%;width:${fish.half * 200}%`; $('reel').querySelector('.best').style.cssText = `left:${(fish.mid - fish.half * .3) * 100}%;width:${fish.half * 60}%`; }
    else if (fish.mode === 'reel'){ fish.at += fish.dir * fish.sp * dt; if (fish.at > 1){ fish.at = 1; fish.dir = -1; } if (fish.at < 0){ fish.at = 0; fish.dir = 1; } if (fish.t > 6) land(0); }
    else if (fish.mode === 'rest' && fish.t <= 0) stopFish();
  }

  /* ================= The giant pumpkin: it grows a bit on every day you visit ================= */
  let pump = null;
  function pumpBuild(){
    const g = group(PUMP_AT[0], PUMP_AT[1]), bed = new THREE.Group(); g.add(bed); part(bed, GEO.cyl, 0x7a4e28, 0, .05, 0, 1.25, .1, 1.05); for (let k = 0; k < 7; k++){ const a = k / 7 * TAU; part(bed, GEO.ico, 0x4fa040, Math.cos(a) * 1.1, .16, Math.sin(a) * .9, .26, .1, .22); } bake(bed);
    const p = new THREE.Group(); for (let k = 0; k < 8; k++){ const a = k / 8 * TAU; part(p, GEO.sph, k % 2 ? 0xf08a24 : 0xe8791a, Math.cos(a) * .42, .55, Math.sin(a) * .42, .44, .56, .44); } part(p, GEO.cyl6, 0x5a7a2c, 0, 1.16, 0, .09, .28, .09, 0, 0, .25); bake(p); g.add(p);
    const l = el('div', 'pad order'); l.append(el('b', '', 'Giant pumpkin'), el('span', ''), el('i', 'plain', '')); $('labels').appendChild(l); pump = { g, p, l, size: 0, asked: 0 };
  }
  const pumpSize = kg => kg ? .32 + Math.min(1.75, Math.cbrt(kg) * .27) : .12;
  const pumpPay = kg => Math.round(C.treat() * (kg / 28) * (1 + kg / 500));
  function stepPump(dt, me){
    if (!pump){ if (C.built('coop2')) pumpBuild(); return; }
    const U = S().pump, here = near(me, PUMP_AT, 1.9);
    if (here && U.last !== C.dayKey()){ const grew = Math.round(16 + Math.random() * 12 + U.kg * .22); U.kg += grew; U.days++; U.last = C.dayKey(); C.floatText(`+${grew} kg`, PUMP_AT[0], 2.4, PUMP_AT[1], 'built'); C.toast(U.days === 1 ? 'Watered! It grows once on every day you visit' : `Watered! Your pumpkin weighs ${Math.round(U.kg)} kg`); Sound.build(); bump('water'); for (let k = 0; k < 8; k++) C.puff(PUMP_AT[0], PUMP_AT[1]); C.cheer(); pump.asked = 1; C.persist(); }
    else if (here && U.days >= 3 && !player.moving && !pump.asked){ pump.asked = 1; askHarvest(); }
    if (!here) pump.asked = 0;
  }
  function askHarvest(){
    const U = S().pump, kg = Math.round(U.kg); $('phKg').textContent = kg + ' kg'; $('phNote').textContent = (U.best ? (kg > U.best ? `That beats your record of ${Math.round(U.best)} kg!` : `Your record is ${Math.round(U.best)} kg.`) : 'Your first giant pumpkin!') + ` By tomorrow it could weigh about ${Math.round(kg * 1.22 + 22)} kg.`;
    $('phYes').textContent = `Harvest for ${C.fmt(pumpPay(U.kg))} coins`; $('pumpkin').classList.add('on');
    $('phYes').onclick = () => { $('pumpkin').classList.remove('on'); if (!U.days) return; const pay = pumpPay(U.kg), rec = kg > U.best; U.best = Math.max(U.best, kg); U.won++; U.kg = 0; U.days = 0; C.scatter(PUMP_AT[0], PUMP_AT[1], 14, Math.max(1, Math.round(pay / 14))); C.floatText(rec ? `RECORD! ${kg} kg` : `${kg} kg!`, PUMP_AT[0], 2.8, PUMP_AT[1], 'built'); Sound.init(); Sound.build(); C.cheer(); C.persist(); };
    $('phNo').onclick = () => $('pumpkin').classList.remove('on');
  }

  /* ================= The garden: decorations that stay, and customers who tip for them ================= */
  const spin = []; const solid = [];
  const BUILD = {
    flowers(){ for (const [x, z, n] of [[-3.7, 2.2, 5], [2, 1.9, 5], [-12.6, 2.1, 4], [10.2, 2.2, 4], [-16.6, 6, 5]]){ const g = group(x, z); part(g, GEO.box, 0x8a5a2e, 0, .09, 0, n * .34 + .2, .18, .5); for (let k = 0; k < n; k++) for (const j of [-.12, .12]){ const px = (k - (n - 1) / 2) * .34, c = [0xff6f91, 0xffd84d, 0xffffff, 0xb48cff][(k + (j > 0)) % 4]; part(g, GEO.cyl6, 0x4fa040, px, .27, j, .02, .24, .02); part(g, GEO.ico1, c, px, .42, j, .1, .08, .1); } bake(g); C.popIn(g); } },
    lamps(){ for (const [x, z] of [[-12.4, 5.9], [-3.4, 5.9], [1.7, -2.4], [-3.4, -7.4], [-8.9, 2.1]]){ const g = group(x, z); part(g, GEO.cyl6, 0x3f464f, 0, .95, 0, .06, 1.9, .06); part(g, GEO.cyl, 0x3f464f, 0, .08, 0, .2, .16, .2); part(g, GEO.cone, 0x3f464f, 0, 2.27, 0, .26, .2, .26); bake(g); const b = new THREE.Mesh(GEO.sph, new THREE.MeshBasicMaterial({ color: 0xffe9a0 })); b.position.y = 2.03; b.scale.setScalar(.17); g.add(b); C.popIn(g); } },
    crow(){ const g = group(13.6, -9.6); part(g, GEO.cyl6, 0x8a5a2c, 0, .9, 0, .07, 1.8, .07); part(g, GEO.cyl6, 0x8a5a2c, 0, 1.25, 0, .05, 1.7, .05, Math.PI / 2, 0, 0); part(g, GEO.sph, 0x4a7ac0, 0, 1.15, 0, .26, .36, .34); for (const s of [-1, 1]){ part(g, GEO.sph, 0x4a7ac0, 0, 1.25, s * .5, .13, .13, .3); part(g, GEO.cone5, 0xf0cd74, 0, 1.25, s * .92, .12, .24, .12, s * Math.PI / 2, 0, 0); } part(g, GEO.sph, 0xf0d9a0, 0, 1.75, 0, .25, .26, .25); part(g, GEO.cyl, 0xb0762e, 0, 1.92, 0, .4, .04, .4); part(g, GEO.cone, 0xb0762e, 0, 2.1, 0, .23, .4, .23); bake(g); C.popIn(g); },
    arch(){ const g = group(-19.5, 4); for (const s of [-1, 1]){ part(g, GEO.box, 0xffffff, 0, 1.2, s * 1.9, .2, 2.4, .2); part(g, GEO.sph, 0x4fa040, 0, .3, s * 1.9, .35, .3, .35); } part(g, GEO.box, 0xffffff, 0, 2.45, 0, .22, .2, 4.2); for (let k = 0; k < 11; k++) part(g, GEO.ico1, k % 2 ? 0xff8fb0 : 0x5cb04a, .02, 2.6 + Math.sin(k / 10 * Math.PI) * .35, -2 + k * .4, .24, .2, .24); bake(g); C.popIn(g); },
    fountain(){ const g = group(-10.5, -6.6); part(g, GEO.cyl, 0xcfd4d8, 0, .2, 0, 1.05, .4, 1.05); part(g, GEO.cyl, 0xcfd4d8, 0, .7, 0, .16, .8, .16); part(g, GEO.cyl, 0xdfe4e8, 0, 1.1, 0, .5, .1, .5); part(g, GEO.cyl, 0x5cc0ea, 0, .41, 0, .92, .03, .92); part(g, GEO.cyl, 0x5cc0ea, 0, 1.16, 0, .43, .03, .43); bake(g); const w = new THREE.InstancedMesh(GEO.ico, mat(0xc8efff, .2), 26); w.frustumCulled = false; g.add(w); const o = new THREE.Object3D(); spin.push(now => { for (let k = 0; k < 26; k++){ const t = (now * .9 + k / 26) % 1, a = k * 2.4, r = t * .85; o.position.set(Math.cos(a) * r, 1.25 + t * 1.5 - t * t * 2.3, Math.sin(a) * r); o.scale.setScalar(.055); o.updateMatrix(); w.setMatrixAt(k, o.matrix); } w.instanceMatrix.needsUpdate = true; }); solid.push([-10.5, -6.6, 1.05, 1.05]); C.popIn(g); },
    lights(){ const g = group(5, 1.7); for (const s of [-1, 1]) part(g, GEO.cyl6, 0x7a4a22, s * 3.3, 1.5, 0, .07, 3, .07); bake(g); const cs = [0xff6f6f, 0xffe066, 0x7fe08a, 0x6fc8ff, 0xd59bff], bs = []; for (let k = 0; k < 15; k++){ const t = k / 14, b = new THREE.Mesh(GEO.sph, new THREE.MeshBasicMaterial({ color: cs[k % 5] })); b.position.set(-3.3 + t * 6.6, 2.95 - Math.sin(t * Math.PI) * .7, 0); b.scale.setScalar(.12); g.add(b); bs.push(b); } spin.push(now => bs.forEach((b, k) => b.scale.setScalar(Math.sin(now * 3 + k * 1.3) > 0 ? .145 : .1))); C.popIn(g); },
    statue(){ const g = group(10.6, .4); part(g, GEO.box, 0xdfe4e8, 0, .3, 0, 1.1, .6, 1.1); part(g, GEO.box, 0xc4cad0, 0, .64, 0, .9, .08, .9); const q = (x, y, z, a, b, c) => part(g, GEO.sph, 0xffc62e, x, y, z, a, b, c, 0, 0, 0, { mat: gold }); const gold = new THREE.MeshStandardMaterial({ color: 0xffc62e, roughness: .28, metalness: .35 }); q(0, 1.05, 0, .42, .36, .33); q(.3, 1.45, 0, .21, .22, .2); q(-.4, 1.25, 0, .16, .26, .12); q(.34, 1.7, 0, .12, .09, .04); const b = part(g, GEO.cone5, 0xf5a10f, .53, 1.44, 0, .08, .2, .08, 0, 0, -Math.PI / 2); b.castShadow = true; solid.push([10.6, .4, .6, .6]); C.popIn(g); },
    mill(){ const g = group(-19.5, -8.5); part(g, GEO.cone, 0xf3efe6, 0, 2.2, 0, 1.5, 5.6, 1.5); part(g, GEO.cone, 0xc0563a, 0, 4.4, 0, .85, 1.3, .85); part(g, GEO.box, 0x6b3f1c, 0, .65, 1.2, .7, 1.3, .2, -.25, 0, 0); part(g, GEO.box, 0x7cc8ea, 0, 2.3, .82, .4, .4, .1, -.25, 0, 0); bake(g); const s = new THREE.Group(); s.position.set(0, 3.7, .85); for (let k = 0; k < 4; k++){ const a = k * Math.PI / 2; part(s, GEO.box, 0x8a5a2c, Math.cos(a) * 1.1, Math.sin(a) * 1.1, 0, 2.2, .08, .06, 0, 0, a); part(s, GEO.box, 0xfff6e2, Math.cos(a) * 1.35 - Math.sin(a) * .22, Math.sin(a) * 1.35 + Math.cos(a) * .22, 0, 1.6, .42, .03, 0, 0, a); } part(s, GEO.sph, 0x8a5a2c, 0, 0, .05, .16, .16, .12); bake(s); g.add(s); spin.push(now => { s.rotation.z = now * .7; }); solid.push([-19.5, -8.5, 1.35, 1.2]); C.popIn(g); },
  };
  function buyDecor(id){ const s = S(), D = DECOR.find(d => d.id === id); if (!D || s.decor.includes(id) || s.coins < D.cost) return false; s.coins -= D.cost; s.decor.push(id); BUILD[id](); bump('decor'); Sound.init(); Sound.build(); C.cheer(); C.persist(); return true; }
  // a customer walking away may leave a tip, more often the prettier the farm
  function tip(x, z){ const n = S().decor.length; if (n && Math.random() < .2 + n * .08){ C.scatter(x, z, 2 + (n > 3) + (n > 6), Math.max(1, Math.round(C.treat() * .07))); C.floatText('Lovely farm!', x, 2.5, z, 'heart small'); } }

  /* ================= The farm book: goals, album, garden ================= */
  const fishArt = (f, got) => icon(60, 34, `<path d="M40 17L56 6v22z" fill="${got ? f.c[1] : '#8d7f6a'}"/><ellipse cx="25" cy="17" rx="21" ry="12" fill="${got ? f.c[0] : '#a99b85'}"/><path d="M16 6c6-6 16-5 19 1z" fill="${got ? f.c[1] : '#8d7f6a'}"/><path d="M23 12c4 3 4 7 0 10" fill="none" stroke="${got ? f.c[1] : '#8d7f6a'}" stroke-width="2.500"/><circle cx="12" cy="14.500" r="3" fill="#fff"/><circle cx="11.500" cy="14.500" r="1.700" fill="#1b120a"/>`);
  const henArt = (c, got) => icon(40, 38, `<ellipse cx="18" cy="24" rx="14" ry="11" fill="${got ? c : '#a99b85'}"/><circle cx="29" cy="13" r="7.500" fill="${got ? c : '#a99b85'}"/><path d="M26 6c1-5 4-3 4 0 2-3 5-1 3 2z" fill="${got ? '#e8382c' : '#8d7f6a'}"/><path d="M36 12l4 2-4 2z" fill="${got ? '#f5a10f' : '#8d7f6a'}"/><circle cx="31" cy="12" r="1.500" fill="#1b120a"/>`);
  let tab = 'goals';
  function openBook(t){
    tab = t || tab; const s = S(), out = []; for (const b of $('tabs').children) b.classList.toggle('on', b.dataset.tab === tab);
    if (tab === 'goals'){
      const L = el('div', 'lvl'); L.append(el('b', '', 'Level ' + s.lv), el('span', '', `${s.xp} of ${need()} goals to level ${s.lv + 1}`)); const br = el('div', 'bar'), f = el('i'); f.style.width = 100 * s.xp / need() + '%'; br.append(f); L.append(br); out.push(L);
      for (const g of s.goals){ const d = el('div', 'goalrow'), b2 = el('div', 'bar'), f2 = el('i'); f2.style.width = 100 * count(g) / g.n + '%'; b2.append(f2); d.append(el('b', '', GOALS[g.k].t(g.n)), el('span', '', `${C.fmt(count(g))}/${C.fmt(g.n)}`), b2); if (swapsLeft() > 0){ const w = el('button', 'swap', 'Swap'); w.onclick = () => swapGoal(g); d.append(w); } out.push(d); }
      if (swapsLeft() > 0) out.push(el('p', 'tiny', `Not your thing? Swap up to ${swapsLeft()} more today.`));
      const have = PERKS.filter(p => perk(p.id)); if (have.length){ const r = el('div', 'perkrow'); for (const p of have){ const d = el('div'); d.append(perkIcon(p.id), el('span', '', `${p.name} ${perk(p.id)}`)); r.append(d); } out.push(r); }
    } else if (tab === 'album'){
      const r = el('div', 'recs'); for (const [a, v] of [['Egg Dash best', s.dash.best || '-'], ['Heaviest pumpkin', s.pump.best ? Math.round(s.pump.best) + ' kg' : '-'], ['Goals done', s.st.goals || 0]]){ const d = el('div'); d.append(el('b', '', String(v)), el('span', '', a)); r.append(d); } out.push(r);
      const n = FISH.filter(f => s.fish[f.id]).length; out.push(el('h3', '', `Fish ${n} of ${FISH.length}`)); const g = el('div', 'grid4'); for (const f of FISH){ const k = s.fish[f.id], d = el('div', k ? '' : 'no'); d.append(fishArt(f, k), el('b', '', k ? f.name : '?'), el('span', '', k ? `${k[1]} cm` : C.built('pond') ? 'Not yet' : '')); g.append(d); } out.push(g);
      out.push(el('h3', '', `Rare hens ${s.hatched} of ${C.BREEDS.length}`)); const h = el('div', 'grid4 hens'); C.BREEDS.forEach((b, i) => { const k = i < s.hatched, d = el('div', k ? '' : 'no'); d.append(henArt('#' + b[1].toString(16).padStart(6, '0'), k), el('b', '', k ? b[0].replace(' hen', '') : '?')); h.append(d); }); out.push(h);
    } else {
      out.push(el('p', '', s.decor.length ? `Customers tip more the prettier your farm is. ${s.decor.length} of ${DECOR.length} built.` : 'Make the farm yours. Customers leave tips for a pretty farm.'));
      const g = el('div', 'shop'); for (const D of DECOR){ const own = s.decor.includes(D.id), b = el('button', own ? 'own' : s.coins < D.cost ? 'poor' : ''); b.dataset.decor = D.id; b.append(el('b', '', D.name), el('span', own ? '' : 'cost', own ? 'Built' : C.fmt(D.cost))); b.onclick = () => { if (buyDecor(D.id)) openBook('garden'); }; g.append(b); } out.push(g);
    }
    $('bookBody').replaceChildren(...out); $('book').classList.add('on');
  }
  for (const b of $('tabs').children) b.onclick = () => openBook(b.dataset.tab);
  $('bookBtn').onclick = () => openBook(); $('quest').onclick = () => openBook('goals'); $('bookOk').onclick = () => $('book').classList.remove('on');

  /* ================= Every step, every frame ================= */
  function step(dt, me){
    stepGoals(dt); stepPump(dt, me); if (!dashPad && C.built('feed1')) dashSign();
    if (dash){ stepDash(dt, me); return; }
    stepFish(dt, me);
    if (dashPad){ if (near(me, DASH_AT, 1.1)){ if (standT >= 0 && !player.moving) standT += dt; if (standT > .7) startDash(); } else standT = 0; }
    if (S().picks && !fish && !document.querySelector('.screen.on')) offerPerks();
  }
  function draw(now, dt){
    paintGoal(); for (const f of spin) f(now); const me = [player.x, player.z];
    if (dashPad){ const s = S(); C.place(dashPad.l, DASH_AT[0], 0, DASH_AT[1] + 1.2, !dash); const t = s.dash.best ? 'Best ' + s.dash.best : '45 seconds'; const q = dashPad.l.children[1]; if (q.textContent !== t) q.textContent = t; }
    if (dash){
      const D = dash, big = D.ready > 0 ? String(Math.ceil(D.ready)) : String(Math.ceil(D.t)); $('dsT').textContent = big; $('dsS').textContent = D.score; const x = mult(D.chain); $('dsX').textContent = x > 1 ? 'x' + x : ''; $('dash').classList.toggle('low', D.ready <= 0 && D.t < 8); $('dash').querySelector('u').style.width = Math.max(0, D.chainT / 1.05) * 100 + '%';
      for (const e of D.eggs){ const b = Math.min(1, e.t * 5), out = e.life < 1.2 ? .55 + .45 * Math.abs(Math.sin(e.life * 14)) : 1; e.m.position.y = .32 + Math.abs(Math.sin(now * 4 + e.x)) * .14; e.m.rotation.y = now * 2; const k = KINDS.find(q => q[0] === e.k)[3] * b * out; e.m.scale.set(.2 * k, .26 * k, .2 * k); }
    }
    if (rod){
      C.place(rod.l, JETTY[0] - .4, 0, JETTY[1] + 1.1, !fish && !near(me, JETTY, 1.3)); for (const f of rod.shadow){ const a = now * .35 + f.a; f.m.position.x = Math.cos(a) * 3 * f.r; f.m.position.z = Math.sin(a) * 2.4 * f.r; f.m.rotation.y = -a - Math.PI / 2; }
      const on = !!fish; rod.bob.visible = rod.line.visible = rod.stick.visible = on;
      if (on){ const bite = fish.mode === 'reel', y = bite ? -.03 + Math.sin(now * 26) * .06 : .1 + Math.sin(now * 2.4) * .025; rod.bob.position.set(fish.x, y, fish.z); const tx = player.x + 1.35, ty = 1.75 - (bite ? .3 : 0); rod.stick.position.set(player.x + .78, (ty + 1) / 2 - .05, player.z); rod.stick.rotation.z = -Math.atan2(tx - player.x - .3, ty - .85); const a = rod.line.geometry.attributes.position; a.setXYZ(0, tx + .1, ty - .15, player.z); a.setXYZ(1, fish.x, y + .1, fish.z); a.needsUpdate = true; if (bite) $('reel').querySelector('.pin').style.left = fish.at * 100 + '%'; }
    }
    if (pump){ const U = S().pump, dry = U.last !== C.dayKey(); pump.size += (pumpSize(U.kg) - pump.size) * Math.min(1, dt * 3); pump.p.scale.setScalar(pump.size * (1 + Math.sin(now * 2.2) * .012)); pump.p.scale.y *= .92;
      const a = U.kg ? Math.round(U.kg) + ' kg' : 'Just planted', b = dry ? 'Water me!' : U.days >= 3 ? 'Ready when you are' : 'Grows on your next day'; const c = pump.l.children; if (c[1].textContent !== a) c[1].textContent = a; if (c[2].textContent !== b) c[2].textContent = b; C.place(pump.l, PUMP_AT[0], 0, PUMP_AT[1] + 1.1, dry || near(me, PUMP_AT, 5)); }
  }
  function boot(){ for (const id of S().decor) BUILD[id](); if (C.built('pond')) pondBuild(); while (S().goals.length < 3) newGoal(); paintGoal(); }
  return { step, draw, boot, bump, busy, perk, tip, tap, pondBuild, openBook, startDash, buyDecor, offerPerks, askHarvest, solids: solid, get dash(){ return dash; }, get fish(){ return fish; }, count, GOALS,
    tomorrow(){ const U = S().pump, o = []; if (C.built('coop2')) o.push(['Your pumpkin grows', U.kg ? `It weighs ${Math.round(U.kg)} kg now` : 'Water it today to start']); return o; } };
}

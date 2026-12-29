// Coop Valley: a farm you build up over days. Walk around, collect eggs and wheat, sell them, and pay for
// the next coop, helper or building by standing on its pad. Helpers take over the chores you've mastered,
// and the farm keeps earning a little while you're away.
import * as THREE from './three.module.min.js';

const Portal = window.Portal;
const $ = id => document.getElementById(id);
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const Q = location.search, DEBUG = /[?&]debug\b/.test(Q);
const dayKey = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const fmt = n => n < 1000 ? String(Math.floor(n)) : n < 1e6 ? (n / 1000).toFixed(n < 1e4 ? 1 : 0).replace(/\.0$/, '') + 'K' : (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';

/* ================= Items, stations and the build list ================= */
const ITEMS = {
  egg:   { value: 1,  color: 0xfff1d6, name: 'egg' },
  wheat: { value: 1,  color: 0xf2c14b, name: 'wheat' },
  cake:  { value: 12, color: 0xf6a5c0, name: 'cake' },
  apple: { value: 3,  color: 0xe03a2f, name: 'apple' },
  juice: { value: 18, color: 0xffa53a, name: 'juice' },
  milk:  { value: 5,  color: 0xffffff, name: 'milk' },
};
// every pad: where it is, what it costs, which pads must be built first, and what it builds
const PADS = [
  { id: 'basket1', name: 'Bigger basket',  sub: 'Carry 10',            cost: 10,   at: [3, -1.5],  req: [] },
  { id: 'coop2',   name: 'Coop',           sub: 'More eggs',            cost: 25,   at: [-6, -11],  req: ['basket1'] },
  { id: 'feed1',   name: 'Better feed',    sub: 'Hens lay faster',      cost: 45,   at: [-1.5, -6], req: ['coop2'] },
  { id: 'helper1', name: 'Farmhand',       sub: 'Sells your eggs',      cost: 70,   at: [3, 9],     req: ['coop2'] },
  { id: 'coop3',   name: 'Coop',           sub: 'More eggs',            cost: 110,  at: [-15, -2],  req: ['feed1', 'helper1'] },
  { id: 'boots1',  name: 'Running boots',  sub: 'Walk faster',          cost: 150,  at: [3, -5],    req: ['helper1'] },
  { id: 'gate2',   name: 'Wheat field',    sub: 'Opens the east field', cost: 240,  at: [12, -2],   req: ['coop3'] },
  { id: 'bakery',  name: 'Bakery',         sub: 'Eggs + wheat = cake',  cost: 300,  at: [20, -10.6],    req: ['gate2'] },
  { id: 'helper2', name: 'Baker\'s helper', sub: 'Brings wheat and eggs', cost: 480, at: [13, 12],   req: ['bakery'] },
  { id: 'basket2', name: 'Big basket',     sub: 'Carry 16',             cost: 560,  at: [7, -5],    req: ['bakery'] },
  { id: 'coop4',   name: 'Coop',           sub: 'More eggs',            cost: 700,  at: [-15, -11], req: ['helper2'] },
  { id: 'helper3', name: 'Cake seller',    sub: 'Sells your cakes',     cost: 900,  at: [11, 7],    req: ['helper2', 'basket2'] },
  { id: 'feed2',   name: 'Best feed',      sub: 'Hens lay faster',      cost: 1200, at: [-10.5, 4], req: ['coop4'] },
  { id: 'boots2',  name: 'Speed boots',    sub: 'Walk faster',          cost: 1500, at: [7, -1.5],  req: ['helper3'] },
  { id: 'field2',  name: 'Bigger field',   sub: 'More wheat',           cost: 1500, at: [27, -2],   req: ['helper3'] },
  // never runs out: each level costs more and adds 10% to every price
  { id: 'market',  name: 'Better market',  sub: '+10% on every sale',    get cost(){ return Math.round(400 * Math.pow(1.7, save.market || 0) / 10) * 10; }, at: [8.6, 5.2], req: ['bakery'], repeat: true },
  // areas with a day open by themselves, free, on that visit: day 1 is the visit after the first. The sign is up from early on
  { id: 'orchard', name: 'Apple orchard',  sub: 'New area, free',       cost: 0,    at: [-12, 6.6], req: ['coop2'], day: 1 },
  { id: 'press',   name: 'Juice press',    sub: '2 apples = juice',     cost: 180,  at: [-5, 10.5], req: ['orchard'] },
  { id: 'helper4', name: 'Apple picker',   sub: 'Fills the juice press', cost: 300, at: [-8, 13],   req: ['press'] },
  { id: 'helper5', name: 'Juice seller',   sub: 'Sells your juice',     cost: 800,  at: [-1, 8.6],  req: ['helper4'] },
  { id: 'meadow',  name: 'Cow meadow',     sub: 'New area, free',       cost: 0,    at: [6, -9],    req: ['orchard'], day: 2 },
  { id: 'cows2',   name: 'More cows',      sub: 'Twice the milk',       cost: 600,  at: [8.6, -8.6], req: ['meadow'] },
];
const padById = id => PADS.find(p => p.id === id);
const COOPS = { coop1: [-6, -2], coop2: [-6, -11], coop3: [-15, -2], coop4: [-15, -11] };
const TREES = [-19, -16, -13, -10].flatMap(x => [9, 12.5].map(z => [x, z])), PRESS = [-5, 11], BARN = [4, -12.5], NEST = [.9, -3.4], DOCK = [9, 11];
const APPLE_GROW = 7, JUICE_SECS = 2.4, PRESS_MAX = 24, JUICE_MAX = 20, MILK_MAX = 20;
// hens that hatch overnight: one new breed per day visited; each adds 5% to everything you sell
const BREEDS = [['Brown hen', 0xb8743c, 0x8a4f22], ['Ginger hen', 0xec9442, 0xc0661f], ['Speckled hen', 0xcfc7ba, 0x7e7870], ['Midnight hen', 0x3d3635, 0x5c524e], ['Blue hen', 0x8ea4c8, 0x5f7399], ['Rose hen', 0xf3a6bd, 0xd5708f], ['Golden hen', 0xffd24a, 0xe2a10f]];
const sellMult = () => (1 + .05 * save.hatched) * (1 + .1 * save.market);
const STALL = [5, 4], BAKERY = [20, -13];   // tall buildings stand at the back, so they never hide the player
const FIELD1 = { x0: 15.5, z0: -9, cols: 4, rows: 3 }, FIELD2 = { x0: 24.5, z0: -9, cols: 3, rows: 3 };
const LAY_EVERY = 5;                 // seconds per egg per hen, before feed
const COOP_MAX = 30, BAKE_SECS = 2.6, BAKE_IN_MAX = 20, CAKE_MAX = 24, WHEAT_GROW = 9;
const OFFLINE_CAP = 2 * 3600, OFFLINE_SHARE = .5;

/* ================= Save ================= */
const SAVE_KEY = 'coopvalley.v1';
const parse = s => { try { const v = JSON.parse(s); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch(e){ return {}; } };
let save = {}, saveLoaded = false;
function repair(){
  const n = (v, d = 0) => Number.isFinite(v) && v >= 0 ? v : d;
  save.coins = n(save.coins); save.earned = n(save.earned); save.sold = n(save.sold);
  save.built = Array.isArray(save.built) ? [...new Set(save.built)].filter(id => padById(id) && !padById(id).repeat) : [];
  save.seen = n(save.seen); save.tips = save.tips && typeof save.tips === 'object' && !Array.isArray(save.tips) ? save.tips : {};
  save.first = typeof save.first === 'string' ? save.first : dayKey();
  save.piles = save.piles && typeof save.piles === 'object' ? save.piles : {};
  // visits are counted by calendar day; older saves count as being on their first day
  save.last = /^\d{4}-\d\d-\d\d$/.test(save.last) ? save.last : save.seen ? dayKey(new Date(save.seen)) : dayKey();
  save.day = Number.isInteger(save.day) && save.day > 0 ? save.day : 1;
  save.market = Math.min(60, Math.floor(n(save.market)));
  save.egg = save.egg === true; save.hatched = Math.min(BREEDS.length, Math.floor(n(save.hatched))); save.frac = n(save.frac) < 1 ? n(save.frac) : 0;
  if (!save.orders || typeof save.orders !== 'object' || save.orders.day !== dayKey()) save.orders = { day: dayKey(), done: 0, got: 0, cur: null };
  if (save.orders.cur && !(ITEMS[save.orders.cur.kind] && save.orders.cur.n > 0)) save.orders.cur = null;
  save.orders.done = Math.min(3, Math.floor(n(save.orders.done))); save.orders.got = n(save.orders.got);
  save.muted = !!save.muted; save.sessions = n(save.sessions);
}
function persist(){ if (!saveLoaded) return; save.seen = Date.now(); Portal.writeSave(SAVE_KEY, JSON.stringify(save)); }
const built = id => save.built.includes(id);

/* ================= Renderer, scene, light ================= */
const canvas = $('gl');
let renderer = null;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch(e){}
if (!renderer){ $('nogl').classList.add('on'); throw new Error('no WebGL'); }
const touch = matchMedia('(pointer: coarse)').matches;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fd6f2);
scene.fog = new THREE.Fog(0x9fd6f2, 60, 140);
const camera = new THREE.PerspectiveCamera(38, 1, .5, 400);
scene.add(new THREE.HemisphereLight(0xeaf6ff, 0x6e8a3c, 1.35));
const sun = new THREE.DirectionalLight(0xfff1d8, 2.4);
sun.castShadow = true; sun.shadow.mapSize.set(touch ? 1024 : 2048, touch ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 120 });
sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
scene.add(sun, sun.target);

/* ================= Model kit ================= */
const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 10), cyl6: new THREE.CylinderGeometry(1, 1, 1, 6),
  cone: new THREE.ConeGeometry(1, 1, 8), cone5: new THREE.ConeGeometry(1, 1, 5), ico: new THREE.IcosahedronGeometry(1, 0), ico1: new THREE.IcosahedronGeometry(1, 1),
  sph: new THREE.SphereGeometry(1, 14, 10), prism: new THREE.CylinderGeometry(1, 1, 1, 3).rotateZ(-Math.PI / 2).rotateX(-Math.PI / 2),
  plane: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
};
const matCache = new Map();
const mat = (c, rough = .8, flat = true) => { const k = c + '/' + rough + flat; if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: rough, flatShading: flat })); return matCache.get(k); };
function part(g, geo, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, opt = {}){
  const m = new THREE.Mesh(geo, opt.mat || mat(color, opt.rough ?? .8)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz);
  m.castShadow = opt.cast !== false; m.receiveShadow = true; g.add(m); return m;
}
function group(x = 0, z = 0){ const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g); return g; }

// a chicken (about 0.5 m long); walk(t) animates it
function chicken(color = 0xfbf7ee, wing = 0xeee2cc){
  const g = new THREE.Group(), s = .055;
  part(g, GEO.ico1, color, 0, 6 * s + .1, 0, 7 * s, 6 * s, 5.6 * s);
  part(g, GEO.ico1, color, 5 * s, 11 * s + .1, 0, 3.8 * s, 3.8 * s, 3.8 * s);
  for (const [dx, dy, r] of [[3.6, 15, 1.7], [5.4, 15.6, 1.9], [7.1, 14.8, 1.5]]) part(g, GEO.ico, 0xe8382c, dx * s, dy * s + .1, 0, r * s, r * s, r * s);
  part(g, GEO.cone5, 0xf5a10f, 9.6 * s, 10.8 * s + .1, 0, 1.6 * s, 4 * s, 1.6 * s, 0, 0, -Math.PI / 2);
  for (const z of [-1, 1]) part(g, GEO.ico, 0x1b120a, 6.6 * s, 12 * s + .1, z * 2.9 * s, .9 * s, .9 * s, .9 * s, 0, 0, 0, { cast: false });
  part(g, GEO.cone5, wing, -7 * s, 9 * s + .1, 0, 3.4 * s, 7 * s, 3 * s, 0, 0, .9);
  const legs = [-1, 1].map(z => part(g, GEO.cyl6, 0xf5a10f, 0, .06, z * 1.8 * s, .035, .12, .035));
  g.userData.walk = t => { legs[0].rotation.z = Math.sin(t * 14) * .6; legs[1].rotation.z = -Math.sin(t * 14) * .6; g.children[0].position.y = 6 * s + .1 + Math.abs(Math.sin(t * 14)) * .03; };
  return g;
}
// a person; shirt and hat colours tell the player from the helpers
function person(shirt, pants, hat){
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const legs = [-1, 1].map(s => { const l = new THREE.Group(); l.position.set(0, .55, s * .13); part(l, GEO.box, pants, 0, -.27, 0, .17, .55, .17); body.add(l); return l; });
  part(body, GEO.box, shirt, 0, .85, 0, .34, .55, .5);
  part(body, GEO.box, pants, .01, .7, 0, .36, .22, .52);
  const arms = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(0, 1.08, s * .32); part(a, GEO.box, shirt, 0, -.22, 0, .14, .48, .14); part(a, GEO.sph, 0xf0c39a, 0, -.48, 0, .08, .08, .08); body.add(a); return a; });
  part(body, GEO.sph, 0xf0c39a, 0, 1.36, 0, .22, .24, .22);
  part(body, GEO.cyl, hat, 0, 1.53, 0, .38, .04, .38);
  part(body, GEO.cyl, hat, 0, 1.62, 0, .2, .2, .2);
  part(body, GEO.box, 0x1b120a, .2, 1.4, -.08, .02, .04, .04, 0, 0, 0, { cast: false }); part(body, GEO.box, 0x1b120a, .2, 1.4, .08, .02, .04, .04, 0, 0, 0, { cast: false });
  const stack = new THREE.Group(); stack.position.set(-.34, .72, 0); body.add(stack);
  g.userData = { body, legs, arms, stack };
  scene.add(g); return g;
}
function animatePerson(p, moving, t, carrying){
  const u = p.userData, sw = moving ? Math.sin(t * 11) * .7 : 0;
  u.legs[0].rotation.z = sw; u.legs[1].rotation.z = -sw;
  u.arms.forEach((a, i) => { a.rotation.z = carrying ? -1.0 : (i ? -sw : sw) * .8; a.rotation.x = carrying ? (i ? -.25 : .25) : 0; });
  u.body.position.y = moving ? Math.abs(Math.sin(t * 11)) * .06 : 0;
}
// items: one mesh per kind, cloned into stacks and trays
function itemMesh(kind){
  const g = new THREE.Group();
  if (kind === 'coin') part(g, GEO.cyl, 0xffc62e, 0, 0, 0, .16, .05, .16, Math.PI / 2, 0, 0, { rough: .3 });
  else if (kind === 'egg') part(g, GEO.sph, ITEMS.egg.color, 0, .1, 0, .09, .115, .09, 0, 0, 0, { rough: .45 });
  else if (kind === 'wheat'){ part(g, GEO.cyl6, 0xd9a93a, 0, .1, 0, .07, .26, .07, 0, 0, Math.PI / 2); part(g, GEO.cyl6, 0xc0392b, 0, .1, 0, .075, .04, .075, 0, 0, Math.PI / 2); }
  else if (kind === 'apple'){ part(g, GEO.ico1, ITEMS.apple.color, 0, .11, 0, .11, .1, .11, 0, 0, 0, { rough: .4 }); part(g, GEO.cone5, 0x4fa040, .03, .22, 0, .05, .08, .03, 0, 0, -.7); }
  else if (kind === 'juice'){ part(g, GEO.cyl, ITEMS.juice.color, 0, .12, 0, .1, .22, .1, 0, 0, 0, { rough: .25 }); part(g, GEO.cyl, 0xffffff, 0, .24, 0, .06, .04, .06); }
  else if (kind === 'milk'){ part(g, GEO.cyl, 0xffffff, 0, .11, 0, .09, .22, .09, 0, 0, 0, { rough: .3 }); part(g, GEO.cyl, 0x3a7bd5, 0, .24, 0, .055, .05, .055); }
  else { part(g, GEO.cyl, 0xfff3e2, 0, .07, 0, .15, .1, .15); part(g, GEO.cyl, ITEMS.cake.color, 0, .135, 0, .155, .035, .155); part(g, GEO.sph, 0xe8382c, 0, .17, 0, .035, .035, .035); }
  return g;
}
const ITEM_H = { egg: .2, wheat: .15, cake: .19, coin: .05, apple: .2, juice: .25, milk: .25 };

/* ================= The farm: ground, paths, fences, trees ================= */
let W_FENCE = null;          // the east fence comes down when the field is bought
{
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 220).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x86c45a, roughness: 1 }));
  ground.receiveShadow = true; scene.add(ground);
  const path = (x, z, w, d) => { const m = new THREE.Mesh(GEO.plane, mat(0xd7b37a, 1)); m.position.set(x, .01, z); m.scale.set(w, 1, d); m.receiveShadow = true; scene.add(m); };
  path(0, 4, 26, 3); path(-1.5, -6, 3, 20); path(-10.5, -6, 3, 20); path(14, 4, 12, 3); path(5, 1, 3, 6);
  // grass tufts and flowers, all in one instanced mesh each
  const tuft = new THREE.InstancedMesh(new THREE.ConeGeometry(.08, .3, 4), mat(0x5ea33a), 900), flower = new THREE.InstancedMesh(GEO.ico, mat(0xffffff), 160), o = new THREE.Object3D();
  let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 900; i++){ o.position.set(rnd() * 90 - 40, .12, rnd() * 70 - 40); o.rotation.set(0, rnd() * 6, (rnd() - .5) * .5); o.scale.setScalar(.6 + rnd()); o.updateMatrix(); tuft.setMatrixAt(i, o.matrix); }
  const fc = [0xffffff, 0xffd84d, 0xff8fb0, 0xb48cff], col = new THREE.Color();
  for (let i = 0; i < 160; i++){ o.position.set(rnd() * 90 - 40, .1, rnd() * 70 - 40); o.scale.setScalar(.07); o.updateMatrix(); flower.setMatrixAt(i, o.matrix); flower.setColorAt(i, col.set(fc[i % 4])); }
  scene.add(tuft, flower);
  // trees around the edge
  const trunk = new THREE.InstancedMesh(GEO.cyl6, mat(0x7a4a22), 90), crown = new THREE.InstancedMesh(GEO.ico, mat(0x3f8f37), 90);
  crown.castShadow = trunk.castShadow = true; let n = 0;
  const treeAt = (x, z, s) => { o.position.set(x, 1 * s, z); o.scale.set(.25 * s, 2 * s, .25 * s); o.rotation.set(0, 0, 0); o.updateMatrix(); trunk.setMatrixAt(n, o.matrix); o.position.set(x, 2.6 * s, z); o.scale.set(1.3 * s, 1.5 * s, 1.3 * s); o.rotation.set(rnd(), rnd() * 6, 0); o.updateMatrix(); crown.setMatrixAt(n, o.matrix); crown.setColorAt(n, col.set([0x3f8f37, 0x4fa040, 0x357a30][n % 3])); n++; };
  for (let i = 0; i < 90; i++){ const a = rnd() * TAU, d = 34 + rnd() * 18; const x = Math.cos(a) * d * 1.2 + 6, z = Math.sin(a) * d * .85 - 2; treeAt(x, z, .9 + rnd() * .8); }
  trunk.count = crown.count = n; scene.add(trunk, crown);
  // the fence around the east field, with a gate that opens when the field is bought
  const fence = group(); W_FENCE = fence; for (let z = -12; z <= 13; z += 1.2){ part(fence, GEO.box, 0xa8743f, 12, .45, z, .1, .9, .1); part(fence, GEO.box, 0xc58c4e, 12, .6, z + .6, .06, .1, 1.2); }
}

/* ================= World objects ================= */
const W = { coops: [], helpers: [], fly: [], loose: null, field: [], bakery: null, stall: null, pads: new Map() };
function coopBuild(id){
  const [x, z] = COOPS[id], g = group(x, z);
  // little red house, a fenced run, and the egg tray at the front
  part(g, GEO.box, 0xc2412f, -1.2, .8, 0, 2, 1.6, 2.4); part(g, GEO.prism, 0x7d2519, -1.2, 1.95, 0, 2.3, .8, 1.5);
  part(g, GEO.box, 0xf5ead6, -.19, .6, 0, .05, .9, .7); part(g, GEO.box, 0x3a2412, -.17, .45, 0, .04, .6, .45);
  for (let k = 0; k < 9; k++){ const a = k / 8; part(g, GEO.box, 0xe9dcc2, .2 + a * 2.6, .32, -1.4, .06, .64, .06); part(g, GEO.box, 0xe9dcc2, .2 + a * 2.6, .32, 1.4, .06, .64, .06); }
  for (let k = 0; k < 6; k++){ const a = k / 5; part(g, GEO.box, 0xe9dcc2, 2.8, .32, -1.4 + a * 2.8, .06, .64, .06); }
  part(g, GEO.box, 0xe9dcc2, 1.5, .55, -1.4, 2.6, .05, .05); part(g, GEO.box, 0xe9dcc2, 1.5, .55, 1.4, 2.6, .05, .05); part(g, GEO.box, 0xe9dcc2, 2.8, .55, 0, .05, .05, 2.8);
  const tray = new THREE.Group(); tray.position.set(1.2, 0, 2.5); g.add(tray);
  part(tray, GEO.box, 0x9a6232, 0, .12, 0, 1.6, .24, 1);
  const eggs = new THREE.Group(); eggs.position.y = .24; tray.add(eggs);
  const hens = [];
  const c = { id, x, z, g, eggs, hens, pile: Math.min(COOP_MAX, save.piles[id] || 0), t: 0, tray: [x + 1.2, z + 2.5], shown: -1 };
  W.coops.push(c); setHens(c); return c;
}
function hensPerCoop(){ return 3 + (built('feed1') ? 1 : 0) + (built('feed2') ? 1 : 0); }
function setHens(c){
  while (c.hens.length < hensPerCoop()){ const h = chicken(); h.position.set(.6 + Math.random() * 2, 0, -1 + Math.random() * 2); h.userData.tx = h.position.x; h.userData.tz = h.position.z; c.g.add(h); c.hens.push(h); }
}
function layRate(){ return 1 / LAY_EVERY * (1 + (built('feed1') ? .3 : 0) + (built('feed2') ? .4 : 0)); }
function showPile(group, n, kind, cols = 4, max = 20){
  const want = Math.min(n, max); if (group.userData.n === want && group.userData.kind === kind) return;
  group.userData.n = want; group.userData.kind = kind;
  while (group.children.length > want) group.remove(group.children[group.children.length - 1]);
  while (group.children.length < want){ const k = group.children.length, m = itemMesh(kind); const col = k % cols, row = Math.floor(k / cols) % 3, lay = Math.floor(k / (cols * 3));
    m.position.set((col - (cols - 1) / 2) * .3, lay * ITEM_H[kind], (row - 1) * .28); group.add(m); }
}
function stallBuild(){
  const [x, z] = STALL, g = group(x, z);
  part(g, GEO.box, 0x9a6232, 0, .5, -.6, 2.8, 1, 1); for (const s of [-1, 1]) part(g, GEO.box, 0x7a4a22, s * 1.3, 1.2, -.9, .12, 2.4, .12);
  for (let k = 0; k < 6; k++) part(g, GEO.box, k % 2 ? 0xffffff : 0xe0352b, -1.25 + k * .5, 2.4, -.5, .5, .08, 1.5, -.25, 0, 0);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.2, .5), new THREE.MeshBasicMaterial({ map: textTex('MARKET', 512, 116), transparent: true })); sign.position.set(0, 1.55, -.05); g.add(sign);
  const basket = new THREE.Group(); basket.position.set(0, 1, -.6); g.add(basket);
  W.stall = { x, z, g, basket, zone: [x, z + 1.4] };
}
function bakeryBuild(){
  const [x, z] = BAKERY, g = group(x, z);
  part(g, GEO.box, 0xf3e3c3, 0, 1.2, -1, 4, 2.4, 3); part(g, GEO.prism, 0xc0563a, 0, 2.9, -1, 4.4, 1, 1.9);
  part(g, GEO.box, 0x8f5a2c, 1.3, 3.3, -1.6, .5, 1.2, .5); part(g, GEO.box, 0x6b3f1c, 0, .75, .52, .9, 1.5, .05); part(g, GEO.box, 0xffd66b, -1.3, 1.4, .52, .7, .6, .04);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .55), new THREE.MeshBasicMaterial({ map: textTex('BAKERY', 512, 116, '#c0563a'), transparent: true })); sign.position.set(0, 2.05, .53); g.add(sign);
  const inEgg = new THREE.Group(), inWheat = new THREE.Group(), out = new THREE.Group();
  part(g, GEO.box, 0x9a6232, -2.6, .2, 1.4, 1.3, .4, 1); inEgg.position.set(-2.6, .4, 1.4); g.add(inEgg);
  part(g, GEO.box, 0x9a6232, -2.6, .2, -.6, 1.3, .4, 1); inWheat.position.set(-2.6, .4, -.6); g.add(inWheat);
  part(g, GEO.box, 0x9a6232, 2.7, .2, 1.4, 1.3, .4, 1); out.position.set(2.7, .4, 1.4); g.add(out);
  W.bakery = { x, z, g, inEgg, inWheat, out, eggs: save.piles.bEgg || 0, wheat: save.piles.bWheat || 0, cakes: save.piles.cakes || 0, t: 0,
    dropZone: [x - 2.6, z + .4], cakeZone: [x + 2.7, z + 1.4] };
}
function fieldBuild(F){
  for (let i = 0; i < F.cols; i++) for (let j = 0; j < F.rows; j++){
    const x = F.x0 + i * 2.2, z = F.z0 + j * 2.2, g = group(x, z);
    const soil = new THREE.Mesh(GEO.box, mat(0x8a5a2e, 1)); soil.scale.set(1.9, .12, 1.9); soil.position.y = .06; soil.receiveShadow = true; g.add(soil);
    const stalks = new THREE.Group(); g.add(stalks);
    for (let k = 0; k < 9; k++){ const s = new THREE.Mesh(GEO.cone5, mat(0xe9b949)); s.castShadow = true; s.position.set((k % 3 - 1) * .55 + (Math.random() - .5) * .2, .45, (Math.floor(k / 3) - 1) * .55 + (Math.random() - .5) * .2); s.scale.set(.14, .8, .14); stalks.add(s); }
    W.field.push({ x, z, g, stalks, grow: 1 });
  }
}
function orchardBuild(){
  W.trees = TREES.map(([x, z], i) => {
    const g = group(x, z); part(g, GEO.cyl6, 0x7a4a22, 0, .5, 0, .16, 1, .16);
    const crown = part(g, GEO.ico1, 0, 0, 1.35, 0, .95, .75, .95, 0, 0, 0, { mat: new THREE.MeshStandardMaterial({ color: [0x4fa040, 0x5cb04a][i % 2], roughness: .8, flatShading: true, transparent: true }) });
    const fruit = []; for (let k = 0; k < 3; k++){ const a = .45 + k * 1.12, m = itemMesh('apple');     /* on the side the camera sees */ m.position.set(Math.cos(a) * .85, 1.15, Math.sin(a) * .85); m.scale.setScalar(1.5); g.add(m); fruit.push(m); }
    return { x, z, g, crown, fruit, n: 3, t: 0 };
  });
}
function pressBuild(){
  const [x, z] = PRESS, g = group(x, z);
  part(g, GEO.cyl, 0xa8743f, 0, .6, 0, .8, 1.2, .8); for (const y of [.25, .95]) part(g, GEO.cyl, 0x4a4f57, 0, y, 0, .83, .08, .83);
  part(g, GEO.box, 0x7a4a22, 0, 1.75, 0, 1.7, .14, .2); for (const k of [-.8, .8]) part(g, GEO.box, 0x7a4a22, k, .9, 0, .14, 1.8, .2);
  const screw = part(g, GEO.cyl, 0x9aa3ad, 0, 1.5, 0, .12, .7, .12);
  const inA = new THREE.Group(), out = new THREE.Group();
  part(g, GEO.box, 0x9a6232, -1.7, .2, .2, 1.2, .4, 1); inA.position.set(-1.7, .4, .2); g.add(inA);
  part(g, GEO.box, 0x9a6232, 1.7, .2, .2, 1.2, .4, 1); out.position.set(1.7, .4, .2); g.add(out);
  W.press = { x, z, g, inA, out, screw, apples: Math.min(PRESS_MAX, +save.piles.pApple || 0), juice: Math.min(JUICE_MAX, +save.piles.juice || 0), t: 0, dropZone: [x - 1.7, z + .2], outZone: [x + 1.7, z + .2] };
}
function cow(brown){
  const g = new THREE.Group(), c = brown ? 0xa8693c : 0xfaf6ee, spot = brown ? 0xfaf6ee : 0x3a3230;
  part(g, GEO.box, c, 0, .72, 0, 1.1, .55, .55); part(g, GEO.box, spot, -.2, .8, .02, .35, .42, .57); part(g, GEO.box, spot, .3, .62, -.02, .25, .3, .57);
  part(g, GEO.box, c, .72, 1, 0, .4, .38, .36); part(g, GEO.box, 0xf0b6b0, .94, .92, 0, .1, .2, .32);
  for (const k of [-1, 1]){ part(g, GEO.box, 0x1b120a, .86, 1.08, k * .185, .05, .06, .02, 0, 0, 0, { cast: false }); part(g, GEO.cone5, 0xe9dcc2, .68, 1.24, k * .14, .04, .14, .04); }
  const legs = [[.4, .18], [.4, -.18], [-.4, .18], [-.4, -.18]].map(([x, z]) => part(g, GEO.box, c, x, .22, z, .14, .45, .14));
  g.userData.walk = t => legs.forEach((l, i) => { l.rotation.z = Math.sin(t * 6 + (i % 3 ? 3 : 0)) * .35; });
  return g;
}
function barnBuild(){
  const [x, z] = BARN, g = group(x, z);
  part(g, GEO.box, 0x4d7ea8, -1, 1, -.6, 2.8, 2, 2.6); part(g, GEO.prism, 0xf3efe6, -1, 2.4, -.6, 3.1, .8, 1.7); part(g, GEO.box, 0xf5ead6, -1, .75, .72, 1.1, 1.5, .05);
  for (let k = 0; k <= 8; k++) part(g, GEO.box, 0xe9dcc2, .8 + k * .6, .32, -1.8, .07, .64, .07);
  for (let k = 0; k <= 5; k++) part(g, GEO.box, 0xe9dcc2, 5.6, .32, -1.8 + k * .6, .07, .64, .07);
  part(g, GEO.box, 0xe9dcc2, 3.2, .55, -1.8, 4.8, .05, .05); part(g, GEO.box, 0xe9dcc2, 5.6, .55, -.3, .05, .05, 3);
  const tray = new THREE.Group(); tray.position.set(1.4, 0, 2.2); g.add(tray); part(tray, GEO.box, 0x9a6232, 0, .12, 0, 1.6, .24, 1);
  const out = new THREE.Group(); out.position.y = .24; tray.add(out);
  W.barn = { x, z, g, out, cows: [], pile: Math.min(MILK_MAX, +save.piles.milk || 0), t: 0, tray: [x + 1.4, z + 2.2] }; setCows();
}
function setCows(){
  const Bn = W.barn; if (!Bn) return;
  while (Bn.cows.length < (built('cows2') ? 4 : 2)){ const c = cow(Bn.cows.length % 2 === 1); c.position.set(1.6 + Math.random() * 3, 0, -1.2 + Math.random() * 1.6); c.userData.tx = c.position.x; c.userData.tz = c.position.z; Bn.g.add(c); Bn.cows.push(c); }
}
// the nest: today's egg sits in it and hatches on your next visit day
function nestSync(){
  const want = save.hatched < BREEDS.length && built('coop2');
  if (want && !save.egg) save.egg = true;
  if (want && !W.nest){
    const g = group(NEST[0], NEST[1]); part(g, GEO.cyl, 0xb98a4a, 0, .12, 0, .55, .24, .55); part(g, GEO.cyl, 0x8a5f2c, 0, .25, 0, .42, .04, .42);
    const egg = part(g, GEO.sph, 0xfff1d6, 0, .55, 0, .26, .34, .26); for (let k = 0; k < 5; k++) part(egg, GEO.ico, BREEDS[save.hatched][1], Math.cos(k * 2.4) * .8, (k - 2) * .3, Math.sin(k * 2.4) * .8, .22, .22, .22, 0, 0, 0, { cast: false });
    const label = document.createElement('div'); label.className = 'pad lock'; label.innerHTML = '<b>Mystery egg</b><i>Hatches tomorrow</i>'; $('labels').appendChild(label);
    W.nest = { g, egg, label };
  } else if (!want && W.nest){ scene.remove(W.nest.g); W.nest.label.remove(); W.nest = null; }
}
// hatched breeds live in the first coop's run
function breedHens(){ const c = W.coops[0]; c.breeds = c.breeds || 0; while (c.breeds < save.hatched){ const b = BREEDS[c.breeds++], hn = chicken(b[1], b[2]); hn.position.set(.6 + Math.random() * 2, 0, -1 + Math.random() * 2); hn.userData.tx = hn.position.x; hn.userData.tz = hn.position.z; c.g.add(hn); c.pets = c.pets || []; c.pets.push(hn); } }

/* ================= The delivery truck: three orders a day ================= */
const ORDERS_A_DAY = 3;
function truckBuild(){
  const g = group(DOCK[0], DOCK[1]);
  part(g, GEO.box, 0x2f8fe0, 1.1, .75, 0, 1, .9, 1.3); part(g, GEO.box, 0x9cc8ec, 1.35, .97, 0, .56, .38, 1.32); part(g, GEO.box, 0xc8823f, -.5, .5, 0, 2.1, .14, 1.4);
  for (const k of [-1, 1]) part(g, GEO.box, 0x93541f, -.5, .75, k * .68, 2.1, .4, .06); part(g, GEO.box, 0x93541f, -1.52, .75, 0, .06, .4, 1.4);
  for (const [x, z] of [[1, .62], [1, -.62], [-1, .62], [-1, -.62]]) part(g, GEO.cyl, 0x262321, x, .28, z, .28, .2, .28, Math.PI / 2, 0, 0);
  const bed = new THREE.Group(); bed.position.set(-.5, .57, 0); g.add(bed);
  const label = document.createElement('div'); label.className = 'pad order'; label.innerHTML = '<b></b><span></span><i></i>'; $('labels').appendChild(label);
  W.truck = { g, bed, label, x: DOCK[0], mode: 'here', wait: 0, zone: [DOCK[0], DOCK[1] - 1.7] };
}
function newOrder(){
  const O = save.orders, kinds = ['egg'];
  if (built('gate2')) kinds.push('wheat'); if (built('orchard')) kinds.push('apple'); if (W.bakery) kinds.push('cake'); if (W.barn) kinds.push('milk'); if (W.press) kinds.push('juice');
  // the first order of the day is always something quick, the last one the best thing the farm makes
  const kind = O.done === 0 ? 'egg' : O.done === 1 ? kinds[Math.floor(kinds.length / 2)] : kinds[kinds.length - 1];
  const amount = { egg: 8 + 3 * W.coops.length, wheat: 10, apple: 12, cake: 6, milk: 8, juice: 6 }[kind];
  O.cur = { kind, n: amount, got: 0, pay: Math.round(amount * ITEMS[kind].value * 2 + 10) }; persist();
}
function stepTruck(dt, me){
  const O = save.orders;
  if (!W.truck){ if (built('coop2')){ truckBuild(); if (O.done >= ORDERS_A_DAY){ W.truck.mode = 'done'; W.truck.x = 60; } popIn(W.truck.g); if (!save.tips.truck){ save.tips.truck = 1; toast('A truck is here for an order!'); } } return; }
  const K = W.truck;
  if (O.day !== dayKey() && K.mode === 'done'){ save.orders = { day: dayKey(), done: 0, got: 0, cur: null }; K.mode = 'coming'; K.x = 34; return; }
  if (K.mode === 'here'){
    if (!O.cur) newOrder(); const c = O.cur;
    if (tick.order <= 0 && near(me, K.zone, 1.8)){
      const i = player.carry.lastIndexOf(c.kind);
      if (i >= 0 && c.got < c.n){ player.carry.splice(i, 1); c.got++; tick.order = .07; Sound.pick(4); fly(c.kind, me, [K.x - .5, DOCK[1]]); }
      if (c.got >= c.n){ addCoins(c.pay, K.x, DOCK[1] - 1); O.done++; O.got += c.pay; O.cur = null; showPile(K.bed, c.n, c.kind, 6, 24); K.mode = 'leaving'; Sound.build(); buzz([20, 40, 30]); floatText('ORDER DONE!', K.x, 2.6, DOCK[1] - 1, 'built'); persist(); }
    }
  } else if (K.mode === 'leaving'){ K.v = Math.min(9, (K.v || 0) + dt * 5); K.x += K.v * dt; if (K.x > 34){ K.v = 0; if (O.done >= ORDERS_A_DAY){ K.mode = 'done'; K.x = 60; toast('All orders done. The truck is back tomorrow!'); } else { K.mode = 'away'; K.wait = 45; } } }
  else if (K.mode === 'away'){ K.wait -= dt; if (K.wait <= 0) K.mode = 'coming'; }
  else if (K.mode === 'coming'){ K.x = Math.max(DOCK[0], K.x - dt * 7); if (K.x <= DOCK[0]) K.mode = 'here'; }
}

function helperBuild(id){
  const colors = { helper1: [0x3a7bd5, 0x37475a, 0xf2c94c], helper2: [0xe0882f, 0x37475a, 0xffffff], helper3: [0xd94c8c, 0x37475a, 0x7b3fe0], helper4: [0x4fa040, 0x5a4232, 0xe8382c], helper5: [0xffa53a, 0x5a4232, 0xffffff] }[id];
  const p = person(...colors), home = { helper1: [3, 7], helper2: [14, 10], helper3: [11, 6], helper4: [-9, 12], helper5: [-2, 8] }[id];
  p.position.set(home[0], 0, home[1]);
  const h = { id, p, x: home[0], z: home[1], carry: [], cap: 6, state: 'idle', wait: 0, target: null, tick: 0, speed: 4.2, t: Math.random() * 9 };
  W.helpers.push(h); return h;
}
function textTex(text, w = 256, h = 64, bg = '#8f5a2c', fg = '#fff6e2'){
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = bg; x.beginPath(); x.roundRect(4, 4, w - 8, h - 8, h * .22); x.fill(); x.fillStyle = fg; x.font = `900 ${h * .55}px ui-rounded,Nunito,system-ui,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* ================= Pads: stand on one with coins to build it ================= */
const padMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55 }), padFillMat = new THREE.MeshBasicMaterial({ color: 0xffd84d, transparent: true, opacity: .85 });
// an area with a day opens by itself, free, once the player has come back on that many later days
function padLocked(p){ return !!(p.day && save.day <= p.day); }   // a real true/false: classList.toggle flips on undefined
function openDays(fresh){
  const opened = [];
  for (const p of PADS) if (p.day && padOpen(p) && !padLocked(p)){ save.built.push(p.id); applyBuilt(p.id, fresh); opened.push(p); }
  if (opened.length) padSync(); return opened;
}
function padOpen(p){ return !built(p.id) && p.req.every(built); }
function padSync(){
  for (const p of PADS){
    const open = padOpen(p); let v = W.pads.get(p.id);
    if (open && !v){
      const g = group(p.at[0], p.at[1]);
      const frame = new THREE.Mesh(new THREE.RingGeometry(.9, 1.1, 4, 1).rotateX(-Math.PI / 2).rotateY(Math.PI / 4), padMat); frame.position.y = .03; frame.scale.set(1.25, 1, 1.25); g.add(frame);
      const fill = new THREE.Mesh(GEO.plane, padFillMat); fill.position.y = .025; fill.scale.set(0, 1, 0); g.add(fill);
      const label = document.createElement('div'); label.className = 'pad'; label.innerHTML = `<b></b><span></span><i></i>`; $('labels').appendChild(label);
      label.querySelector('b').textContent = p.name; label.querySelector('span').textContent = p.sub;
      v = { p, g, fill, label, paid: save.piles['pad_' + p.id] || 0, pop: 0 }; W.pads.set(p.id, v); v.pop = .001;
    } else if (!open && v){ scene.remove(v.g); v.label.remove(); W.pads.delete(p.id); }
  }
}
function applyBuilt(id, fresh){
  if (COOPS[id]) { const c = coopBuild(id); if (fresh) popIn(c.g); }
  if (id === 'feed1' || id === 'feed2') W.coops.forEach(setHens);
  if (id === 'orchard'){ orchardBuild(); if (fresh) W.trees.forEach(t => popIn(t.g)); }
  if (id === 'press'){ pressBuild(); if (fresh) popIn(W.press.g); }
  if (id === 'meadow'){ barnBuild(); if (fresh) popIn(W.barn.g); }
  if (id === 'cows2') setCows();
  if (id === 'coop2') nestSync();
  if (id.startsWith('helper')){ const h = helperBuild(id); if (fresh) popIn(h.p); }
  if (id === 'gate2'){ if (W_FENCE){ if (fresh) for (const m of W_FENCE.children) puff(12, m.position.z); scene.remove(W_FENCE); } fieldBuild(FIELD1); if (fresh) W.field.forEach(f => popIn(f.g)); }
  if (id === 'field2'){ const n = W.field.length; fieldBuild(FIELD2); if (fresh) W.field.slice(n).forEach(f => popIn(f.g)); }
  if (id === 'bakery'){ bakeryBuild(); if (fresh) popIn(W.bakery.g); }
}
const pops = [];
function popIn(g){ g.scale.setScalar(.01); pops.push({ g, t: 0 }); for (let k = 0; k < 14; k++) puff(g.position.x + (Math.random() - .5) * 3, g.position.z + (Math.random() - .5) * 3); }

/* ================= Player, input ================= */
const player = { p: person(0xe0352b, 0x3b5b9a, 0xf2d06b), x: 0, z: 2, vx: 0, vz: 0, carry: [], face: 0, t: 0, moving: false };
const cap = () => 6 + (built('basket1') ? 4 : 0) + (built('basket2') ? 6 : 0);
const speed = () => 5.2 * (1 + (built('boots1') ? .2 : 0) + (built('boots2') ? .2 : 0));
const input = { x: 0, z: 0, keys: {}, stick: null };
addEventListener('keydown', e => {
  if (/^(Arrow|Key[WASD])/.test(e.code)){ input.keys[e.code] = true; e.preventDefault(); firstInput(); }
  if (e.code === 'KeyM') toggleMute();
});
addEventListener('keyup', e => { input.keys[e.code] = false; });
addEventListener('blur', () => { input.keys = {}; input.stick = null; showStick(); });
canvas.addEventListener('pointerdown', e => { input.stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch(err){} showStick(); firstInput(); });
canvas.addEventListener('pointermove', e => { const s = input.stick; if (s && s.id === e.pointerId){ s.x = e.clientX; s.y = e.clientY; showStick(); } });
const endStick = e => { if (input.stick && input.stick.id === e.pointerId){ input.stick = null; showStick(); } };
canvas.addEventListener('pointerup', endStick); canvas.addEventListener('pointercancel', endStick);
function showStick(){
  const s = input.stick, el = $('stick');
  if (!s){ el.style.display = 'none'; return; }
  el.style.display = 'block'; el.style.left = s.x0 + 'px'; el.style.top = s.y0 + 'px';
  const dx = s.x - s.x0, dy = s.y - s.y0, d = Math.hypot(dx, dy), k = d > 46 ? 46 / d : 1;
  $('knob').style.transform = `translate(${dx * k}px,${dy * k}px)`;
}
function readInput(){
  let x = 0, z = 0; const k = input.keys;
  if (k.ArrowLeft || k.KeyA) x -= 1; if (k.ArrowRight || k.KeyD) x += 1; if (k.ArrowUp || k.KeyW) z -= 1; if (k.ArrowDown || k.KeyS) z += 1;
  const s = input.stick;
  if (s){ const dx = s.x - s.x0, dy = s.y - s.y0, d = Math.hypot(dx, dy); if (d > 6){ const m = clamp(d / 40, 0, 1); x = dx / d * m; z = dy / d * m; } }
  if (input.bot){ x = input.bot[0]; z = input.bot[1]; }
  const m = Math.hypot(x, z); if (m > 1){ x /= m; z /= m; }
  input.x = x; input.z = z;
}
let started = false;
function firstInput(){ Sound.init(); if (!started){ started = true; hideHint(); } }

/* ================= Sound: small synthesised blips ================= */
const Sound = (() => {
  let A = null, out = null;
  const ok = () => A && out && !save.muted;
  function init(){ if (A){ if (A.state !== 'running' && !Portal.audioBlocked()) A.resume(); return; } try { A = new (window.AudioContext || window.webkitAudioContext)(); out = A.createGain(); out.gain.value = save.muted ? 0 : .5; out.connect(A.destination); } catch(e){ A = null; } }
  function tone(f, type, v, dur, delay = 0, slide = 1){ const t = A.currentTime + delay, o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide !== 1) o.frequency.exponentialRampToValueAtTime(f * slide, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02); }
  return {
    init, setMuted(m){ if (out) out.gain.value = m ? 0 : .5; },
    pick(n){ if (ok()) tone(520 * Math.pow(2, Math.min(n, 16) / 24), 'triangle', .06, .07, 0, 1.3); },
    coin(){ if (ok()){ tone(1318, 'sine', .07, .25); tone(1976, 'sine', .04, .18, .05); } },
    pay(){ if (ok()) tone(700 + Math.random() * 80, 'square', .02, .04); },
    build(){ if (ok()) [0, 4, 7, 12].forEach((s, i) => { tone(523 * Math.pow(2, s / 12), 'triangle', .09, .35, i * .08); tone(1046 * Math.pow(2, s / 12), 'sine', .04, .3, i * .08); }); },
    cluck(){ if (ok()){ tone(620, 'sawtooth', .04, .07, 0, 1.3); tone(560, 'sawtooth', .035, .07, .1, 1.2); } },
  };
})();
function toggleMute(){ save.muted = !save.muted; Sound.setMuted(save.muted); $('mute').classList.toggle('off', save.muted); persist(); }

/* ================= Flying items, puffs, floating text ================= */
function fly(kind, from, to, onLand, h0 = 1.2){
  const m = itemMesh(kind); scene.add(m); m.position.set(from[0], h0, from[1]);
  W.fly.push({ m, from: [from[0], h0, from[1]], to, t: 0, dur: .28, onLand });
}
const puffs = [];
const puffGeo = new THREE.IcosahedronGeometry(1, 0), puffMat = new THREE.MeshLambertMaterial({ color: 0xf4ead8, transparent: true });
function puff(x, z){ const m = new THREE.Mesh(puffGeo, puffMat); m.position.set(x, .3, z); scene.add(m); puffs.push({ m, life: .6 + Math.random() * .4, vx: (Math.random() - .5) * 2, vz: (Math.random() - .5) * 2 }); }
const floats = [];
function floatText(text, x, y, z, cls = ''){
  const el = document.createElement('div'); el.className = 'float ' + cls; el.textContent = text; $('labels').appendChild(el);
  floats.push({ el, x, y, z, t: 0 });
}
const v3 = new THREE.Vector3();
function toScreen(x, y, z){ v3.set(x, y, z).project(camera); return { x: (v3.x + 1) / 2 * innerWidth, y: (1 - v3.y) / 2 * innerHeight, behind: v3.z > 1 }; }

/* ================= Economy ================= */
function addCoins(n, x, z){
  save.coins += n; save.earned += n; bumpCoins();
  if (x != null) floatText('+' + fmt(n), x, 1.8, z, 'coin');
}
let coinBump = 0;
function bumpCoins(){ coinBump = 1; }
const near = (a, b, r) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 < r * r;

/* ================= The simulation step ================= */
let tick = { pick: 0, sell: 0, pay: 0, drop: 0, order: 0 }, timeSinceSave = 0;
function step(dt){
  // player movement (no running off the farm)
  readInput();
  const sp = speed();
  player.vx = lerp(player.vx, input.x * sp, Math.min(1, dt * 14)); player.vz = lerp(player.vz, input.z * sp, Math.min(1, dt * 14));
  player.x = clamp(player.x + player.vx * dt, -22, 31); player.z = clamp(player.z + player.vz * dt, -16, 15);
  for (const b of solids()){ const dx = player.x - b[0], dz = player.z - b[1]; if (Math.abs(dx) < b[2] && Math.abs(dz) < b[3]){ if (b[2] - Math.abs(dx) < b[3] - Math.abs(dz)){ player.x = b[0] + Math.sign(dx || 1) * b[2]; if (Math.abs(input.x) > .5 && Math.abs(input.z) < .45 && input.x * dx < 0) player.z += Math.sign(dz || 1) * sp * .6 * dt; }
    else { player.z = b[1] + Math.sign(dz || 1) * b[3]; if (Math.abs(input.z) > .5 && Math.abs(input.x) < .45 && input.z * dz < 0) player.x += Math.sign(dx || 1) * sp * .6 * dt; } } }   // walking straight into something slides you around it
  player.moving = Math.hypot(player.vx, player.vz) > .4; player.t += dt;
  if (player.moving) player.face = Math.atan2(-player.vz, player.vx);
  const me = [player.x, player.z];

  // hens lay eggs into their coop's tray
  for (const c of W.coops){ if (c.pile < COOP_MAX){ c.t += dt * layRate() * c.hens.length; while (c.t >= 1 && c.pile < COOP_MAX){ c.t -= 1; c.pile++; } } else c.t = 0; }
  // wheat grows back
  for (const f of W.field) if (f.grow < 1) f.grow = Math.min(1, f.grow + dt / WHEAT_GROW);
  // the bakery turns an egg and a wheat into a cake
  const B = W.bakery;
  if (B){ if (B.eggs > 0 && B.wheat > 0 && B.cakes < CAKE_MAX){ B.t += dt; if (B.t >= BAKE_SECS){ B.t = 0; B.eggs--; B.wheat--; B.cakes++; } } else B.t = 0; }

  for (const t of W.trees || []) if (t.n < 3){ t.t += dt / APPLE_GROW; if (t.t >= 1){ t.t = 0; t.n++; } }
  const J = W.press, Bn = W.barn;
  if (J){ if (J.apples >= 2 && J.juice < JUICE_MAX){ J.t += dt; if (J.t >= JUICE_SECS){ J.t = 0; J.apples -= 2; J.juice++; } } else J.t = 0; }
  if (Bn && Bn.pile < MILK_MAX){ Bn.t += dt * Bn.cows.length / 7; while (Bn.t >= 1 && Bn.pile < MILK_MAX){ Bn.t--; Bn.pile++; } }
  // the player picks up, drops and sells by standing in a zone
  for (const k in tick) tick[k] -= dt;
  const full = player.carry.length >= cap();
  if (!full && tick.pick <= 0){
    const c = W.coops.find(c => c.pile > 0 && near(me, c.tray, 1.6));
    if (c){ c.pile--; takeItem(player, 'egg', c.tray); tick.pick = .07; }
    else if (B && B.cakes > 0 && near(me, B.cakeZone, 1.5)){ B.cakes--; takeItem(player, 'cake', B.cakeZone); tick.pick = .08; }
    else if (J && J.juice > 0 && near(me, J.outZone, 1.4)){ J.juice--; takeItem(player, 'juice', J.outZone); tick.pick = .08; }
    else if (Bn && Bn.pile > 0 && near(me, Bn.tray, 1.6)){ Bn.pile--; takeItem(player, 'milk', Bn.tray); tick.pick = .08; }
    else { const t = (W.trees || []).find(t => t.n > 0 && near(me, [t.x, t.z], 1.5)); if (t){ t.n--; takeItem(player, 'apple', [t.x, t.z]); tick.pick = .1; } }
  }
  if (!full) for (const f of W.field) if (f.grow >= 1 && near(me, [f.x, f.z], 1.25) && player.carry.length < cap()){ f.grow = 0; takeItem(player, 'wheat', [f.x, f.z]); puff(f.x, f.z); }
  if (player.carry.length && tick.sell <= 0 && (near(me, W.stall.zone, 1.7) || near(me, [STALL[0], STALL[1] - .6], 2.2))){ sellOne(player); tick.sell = .06; }
  if (B && player.carry.length && tick.drop <= 0 && near(me, B.dropZone, 1.9)){ if (dropToBakery(player)) tick.drop = .07; }
  if (J && player.carry.length && tick.drop <= 0 && near(me, J.dropZone, 1.6) && dropToPress(player)) tick.drop = .07;
  stepTruck(dt, me);
  // paying into a pad
  for (const [id, v] of W.pads){
    const p = v.p, onPad = near(me, p.at, 1.15);
    if (onPad && padLocked(p)){ if (!v.told){ v.told = 1; toast(`${p.name} opens free tomorrow!`); } continue; }
    if (!onPad) v.told = 0;
    if (onPad && save.coins > 0 && tick.pay <= 0){
      const step = Math.min(save.coins, Math.max(1, Math.ceil(p.cost / 24)), p.cost - v.paid);
      save.coins -= step; v.paid += step; save.piles['pad_' + id] = v.paid; tick.pay = .05; Sound.pay();
      fly('coin', me, p.at, null, 1.4);
      if (v.paid >= p.cost) buildPad(id);
    }
  }
  // helpers
  for (const h of W.helpers) stepHelper(h, dt);
  // a loose chicken now and then
  stepLoose(dt, me);
  // flying items
  for (const f of W.fly){ f.t += dt / f.dur; const k = Math.min(1, f.t), to = f.to; f.m.position.set(lerp(f.from[0], to[0], k), lerp(f.from[1], 1, k) + Math.sin(k * Math.PI) * 1.2, lerp(f.from[2], to[1], k)); }
  for (const f of W.fly) if (f.t >= 1){ scene.remove(f.m); f.onLand && f.onLand(); }
  W.fly = W.fly.filter(f => f.t < 1);
  timeSinceSave += dt; if (timeSinceSave > 8){ timeSinceSave = 0; syncPiles(); persist(); }
}
function solids(){
  const s = [[STALL[0], STALL[1] - .6, 1.6, .7]];
  for (const c of W.coops) s.push([c.x - 1.2, c.z, 1.2, 1.4], [c.x + 1.5, c.z, 1.45, 1.5]);
  if (W.press) s.push([PRESS[0], PRESS[1], .95, .8], [PRESS[0] - 1.7, PRESS[1] + .2, .65, .55], [PRESS[0] + 1.7, PRESS[1] + .2, .65, .55]);
  if (W.barn) s.push([BARN[0] - 1, BARN[1] - .6, 1.6, 1.5], [BARN[0] + 3.2, BARN[1] - .5, 2.6, 1.5]);
  if (W.truck && W.truck.mode === 'here') s.push([DOCK[0], DOCK[1], 1.8, .9]);
  if (W.trees) for (const t of W.trees) s.push([t.x, t.z, .3, .3]);
  if (W.bakery) s.push([BAKERY[0], BAKERY[1] - 1, 2.2, 1.7], [BAKERY[0] - 2.6, BAKERY[1] + .4, .75, 1.6], [BAKERY[0] + 2.7, BAKERY[1] + 1.4, .75, .6]);
  if (!built('gate2')) s.push([12, .5, .25, 12.5]);
  return s;
}
function takeItem(who, kind, from){
  who.carry.push(kind);
  if (who === player){ Sound.pick(who.carry.length); if (who.carry.length >= cap()) floatText('FULL', player.x, 2.4, player.z, 'full'); }
  fly(kind, from, [who.x, who.z], null, .4);
}
function sellOne(who){
  const kind = who.carry.pop(), worth = ITEMS[kind].value * sellMult() + save.frac, v = Math.floor(worth + 1e-9); save.frac = Math.max(0, worth - v);
  fly(kind, [who.x, who.z], W.stall.zone, () => { addCoins(v, STALL[0], STALL[1]); save.sold++; Sound.coin(); });
}
function dropToPress(who){
  const J = W.press, i = who.carry.lastIndexOf('apple'); if (i < 0 || J.apples >= PRESS_MAX) return false;
  who.carry.splice(i, 1); J.apples++; fly('apple', [who.x, who.z], J.dropZone); if (who === player) Sound.pick(3); return true;
}
function dropToBakery(who){
  const B = W.bakery;
  for (let i = who.carry.length - 1; i >= 0; i--){
    const k = who.carry[i];
    if ((k === 'egg' && B.eggs < BAKE_IN_MAX) || (k === 'wheat' && B.wheat < BAKE_IN_MAX)){
      who.carry.splice(i, 1); if (k === 'egg') B.eggs++; else B.wheat++;
      fly(k, [who.x, who.z], k === 'egg' ? [B.x - 2.6, B.z + 1.4] : [B.x - 2.6, B.z - .6]); if (who === player) Sound.pick(3);
      return true;
    }
  }
  return false;
}
function buildPad(id){
  const v = W.pads.get(id); delete save.piles['pad_' + id];
  if (v.p.repeat){ save.market++; v.paid = 0; Sound.build(); buzz([20, 40, 30]); floatText(`Market level ${save.market + 1}!`, v.p.at[0], 2.2, v.p.at[1], 'built'); popIn(W.stall.g); persist(); updateGoal(true); return; }
  save.built.push(id);
  Sound.build(); buzz([20, 40, 30]); Portal.happytime && Portal.happytime();
  floatText(v.p.name + '!', v.p.at[0], 2.2, v.p.at[1], 'built'); hideHint();
  applyBuilt(id, true); padSync(); openDays(true); persist(); updateGoal(true);
  if (id === 'gate2') toast('The east field is open!');
}

/* ================= Helpers' work ================= */
// each helper has a job: where to pick up, where to drop
function jobOf(h){
  if (h.id === 'helper1') return { pick: () => bestCoop(), drop: 'stall', kinds: ['egg'] };
  if (h.id === 'helper2') return { pick: () => { const B = W.bakery; if (!B) return null; const ripe = W.field.filter(f => f.grow >= 1); const wantWheat = B.wheat <= B.eggs; if (wantWheat && ripe.length) return { kind: 'field', f: nearest(ripe, h) }; const c = bestCoop(); if (c && B.eggs < BAKE_IN_MAX) return { kind: 'coop', c }; return ripe.length ? { kind: 'field', f: nearest(ripe, h) } : null; }, drop: 'bakery' };
  if (h.id === 'helper3') return { pick: () => W.bakery && W.bakery.cakes > 0 ? { kind: 'cakes' } : null, drop: 'stall' };
  if (h.id === 'helper4') return { pick: () => { const ripe = (W.trees || []).filter(t => t.n > 0); return W.press && W.press.apples < PRESS_MAX && ripe.length ? { kind: 'tree', f: nearest(ripe, h) } : null; }, drop: 'press' };
  if (h.id === 'helper5') return { pick: () => W.press && W.press.juice > 0 ? { kind: 'juice' } : null, drop: 'stall' };
}
function bestCoop(){ let b = null; for (const c of W.coops) if (c.pile > 0 && (!b || c.pile > b.pile)) b = c; return b ? b : null; }
const nearest = (list, h) => list.reduce((m, f) => Math.hypot(f.x - h.x, f.z - h.z) < Math.hypot(m.x - h.x, m.z - h.z) ? f : m, list[0]);
function moveTo(h, tx, tz, dt){
  const dx = tx - h.x, dz = tz - h.z, d = Math.hypot(dx, dz); if (d < .15) return true;
  const s = Math.min(d, h.speed * dt); h.x += dx / d * s; h.z += dz / d * s; h.face = Math.atan2(-dz, dx); h.moving = true; return false;
}
function stepHelper(h, dt){
  const J = jobOf(h); h.t += dt; h.moving = false; h.wait -= dt;
  if (h.state === 'idle' || h.state === 'pick'){
    if (h.carry.length >= h.cap || (h.carry.length && h.wait < -6)){ h.state = 'drop'; return; }
    if (!h.target || h.wait < -2.5){ const t = J.pick(); h.target = t && t.c ? { kind: 'coop', c: t.c } : t && t.kind ? t : t ? { kind: 'coop', c: t } : null; h.wait = 0; }
    const t = h.target; if (!t){ if (h.carry.length) h.state = 'drop'; return; }
    if (t.kind === 'coop'){ const c = t.c; if (moveTo(h, c.tray[0], c.tray[1] + .6, dt)){ if (c.pile > 0 && h.tick <= 0){ c.pile--; takeItem(h, 'egg', c.tray); h.tick = .12; } else if (c.pile <= 0) h.target = null; } }
    else if (t.kind === 'field'){ const f = t.f; if (moveTo(h, f.x, f.z, dt)){ if (f.grow >= 1){ f.grow = 0; takeItem(h, 'wheat', [f.x, f.z]); puff(f.x, f.z); } h.target = null; } }
    else if (t.kind === 'tree'){ const f = t.f; if (moveTo(h, f.x, f.z + .8, dt)){ if (f.n > 0 && h.tick <= 0){ f.n--; takeItem(h, 'apple', [f.x, f.z]); h.tick = .2; } else if (f.n <= 0) h.target = null; } }
    else if (t.kind === 'juice'){ const J = W.press; if (moveTo(h, J.outZone[0], J.outZone[1] - .9, dt)){ if (J.juice > 0 && h.tick <= 0){ J.juice--; takeItem(h, 'juice', J.outZone); h.tick = .12; } else if (J.juice <= 0) h.target = null; } }
    else if (t.kind === 'cakes'){ const B = W.bakery; if (moveTo(h, B.cakeZone[0], B.cakeZone[1] + .5, dt)){ if (B.cakes > 0 && h.tick <= 0){ B.cakes--; takeItem(h, 'cake', B.cakeZone); h.tick = .12; } else if (B.cakes <= 0) h.target = null; } }
    h.tick = (h.tick || 0) - dt;
  } else if (h.state === 'drop'){
    const dest = J.drop === 'stall' ? [W.stall.zone[0] + 1, W.stall.zone[1] + .4] : J.drop === 'press' ? [W.press.dropZone[0], W.press.dropZone[1] + .9] : [W.bakery.dropZone[0] - .2, W.bakery.dropZone[1]];
    if (moveTo(h, dest[0], dest[1], dt)){
      h.tick = (h.tick || 0) - dt;
      if (h.carry.length && h.tick <= 0){ h.tick = .1; if (J.drop === 'stall') sellOne(h); else if (!(J.drop === 'press' ? dropToPress(h) : dropToBakery(h))) h.carry.length = 0; }
      if (!h.carry.length){ h.state = 'pick'; h.target = null; h.wait = 0; }
    }
  }
}

/* ================= Loose chickens ================= */
let looseIn = 25;
function stepLoose(dt, me){
  const L = W.loose;
  if (!L){
    if (save.built.length < 1 || !W.coops.length) return;
    looseIn -= dt; if (looseIn > 0) return;
    const c = W.coops[Math.floor(Math.random() * W.coops.length)], m = chicken(0xffe066, 0xf2b02a);
    m.position.set(c.x + 3, 0, c.z); scene.add(m);
    W.loose = { m, x: c.x + 3, z: c.z, vx: 2, vz: 1, t: 0, life: 22 };
    floatText('A golden hen got out!', c.x + 3, 2, c.z, 'built'); Sound.cluck();
    if (!save.tips.loose){ save.tips.loose = 1; toast('Catch the golden hen for a bonus!'); }
    return;
  }
  L.t += dt; L.life -= dt;
  const dx = L.x - me[0], dz = L.z - me[1], d = Math.hypot(dx, dz);
  if (d < 4.5){ L.vx += dx / d * 14 * dt; L.vz += dz / d * 14 * dt; }               // it runs from you, but not fast enough
  else if (Math.random() < dt * 1.5){ const a = Math.random() * TAU; L.vx = Math.cos(a) * 2.5; L.vz = Math.sin(a) * 2.5; }
  const v = Math.hypot(L.vx, L.vz), max = speed() * .72; if (v > max){ L.vx *= max / v; L.vz *= max / v; }
  L.x = clamp(L.x + L.vx * dt, -20, built('gate2') ? 29 : 11); L.z = clamp(L.z + L.vz * dt, -15, 14);
  if (L.x <= -20 || L.x >= (built('gate2') ? 29 : 11)) L.vx *= -1; if (Math.abs(L.z) >= 14) L.vz *= -1;
  L.m.position.set(L.x, 0, L.z); L.m.rotation.y = Math.atan2(-L.vz, L.vx); L.m.userData.walk(L.t);
  if (d < .9){
    const bonus = Math.max(5, Math.round(3 + layRate() * hensPerCoop() * W.coops.length * 20));
    addCoins(bonus, L.x, L.z); Sound.cluck(); Sound.coin(); floatText('CAUGHT!', L.x, 2.4, L.z, 'built'); buzz(30);
    scene.remove(L.m); W.loose = null; looseIn = 45 + Math.random() * 30; save.caught = (save.caught || 0) + 1;
  } else if (L.life <= 0){ floatText('It went home', L.x, 2, L.z); scene.remove(L.m); W.loose = null; looseIn = 50 + Math.random() * 30; }
}

/* ================= HUD: coins, the next goal, the guide arrow ================= */
function nextPad(){ let best = null; for (const [, v] of W.pads) if (padLocked(v.p)) continue; else if (!best || v.p.cost - v.paid < best.p.cost - best.paid) best = v; return best; }
let goalId = '';
function updateGoal(force){
  const v = nextPad(); const el = $('goal');
  if (!v){ el.querySelector('b').textContent = 'Everything built. More opens tomorrow!'; el.querySelector('.gc').textContent = ''; el.querySelector('i').style.width = '100%'; return; }
  if (force || goalId !== v.p.id){ goalId = v.p.id; el.querySelector('b').textContent = v.p.name; }
  const left = v.p.cost - v.paid;
  el.querySelector('.gc').textContent = fmt(Math.min(save.coins, left)) + ' / ' + fmt(left);
  el.querySelector('i').style.width = Math.min(100, 100 * save.coins / Math.max(1, left)) + '%';
}
const arrow = (() => { const g = new THREE.Group(); const m = new THREE.MeshBasicMaterial({ color: 0xffd84d, transparent: true, opacity: .9 });
  const head = new THREE.Mesh(new THREE.ConeGeometry(.32, .6, 3).rotateX(Math.PI / 2).rotateY(Math.PI / 2), m); head.position.x = 1.6; g.add(head);
  const tail = new THREE.Mesh(GEO.box, m); tail.scale.set(.7, .06, .18); tail.position.x = 1.05; g.add(tail); g.position.y = .08; scene.add(g); return g; })();
function guide(){
  // point at the next thing worth doing: an affordable pad, else where the money is
  const v = nextPad(), me = [player.x, player.z]; let to = null;
  if (v && save.coins >= Math.min(v.p.cost - v.paid, 1) && (save.coins >= (v.p.cost - v.paid) || save.coins > 30)) to = v.p.at;
  else if (player.carry.length >= cap() || (player.carry.length && !W.coops.some(c => c.pile > 0))) to = W.stall.zone;
  else { const c = bestCoop(); if (c && !W.helpers.some(h => h.id === 'helper1') ) to = c.tray; else if (v) to = v.p.at; }
  if (!to || near(me, to, 2.2)){ arrow.visible = false; return; }
  arrow.visible = true; arrow.position.set(player.x, .08, player.z); arrow.rotation.y = Math.atan2(-(to[1] - player.z), to[0] - player.x);
  arrow.children.forEach(m => m.material.opacity = .55 + Math.sin(performance.now() / 180) * .3);
}

/* ================= Drawing ================= */
const camPos = new THREE.Vector3(0, 12.5, 13); let camZoom = 1;
function resize(){
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, touch ? 1.6 : 2)); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  camZoom = w < h ? clamp(h / w * .78, 1, 1.75) : 1;          // portrait phones see more of the farm
}
addEventListener('resize', resize); resize();
function draw(now, dt){
  // camera follows the player from above and behind
  const tx = player.x, tz = player.z, Z = camZoom;
  camPos.lerp(new THREE.Vector3(tx, 12.5 * Z, tz + 11 * Z), Math.min(1, dt * 5));
  camera.position.copy(camPos); camera.lookAt(camPos.x, 0, camPos.z - 11 * Z);
  sun.position.set(tx + 12, 30, tz + 8); sun.target.position.set(tx, 0, tz);
  // player and helpers
  for (const who of [player, ...W.helpers]){
    const p = who.p; p.position.set(who.x, 0, who.z); p.rotation.y = who.face || 0;
    animatePerson(p, who.moving, who.t, who.carry.length > 0);
    showStack(p.userData.stack, who.carry);
  }
  // coop piles, hens wandering in the run, wheat, bakery trays
  for (const c of W.coops){
    showPile(c.eggs, c.pile, 'egg', 5, 30);
    for (const hn of c.hens){ const u = hn.userData; if (Math.hypot(hn.position.x - u.tx, hn.position.z - u.tz) < .1 || Math.random() < dt * .2){ u.tx = .5 + Math.random() * 2.1; u.tz = -1.1 + Math.random() * 2.2; }
      const dx = u.tx - hn.position.x, dz = u.tz - hn.position.z, d = Math.hypot(dx, dz); if (d > .05){ hn.position.x += dx / d * Math.min(d, dt * .8); hn.position.z += dz / d * Math.min(d, dt * .8); hn.rotation.y = Math.atan2(-dz, dx); u.walk(now + hn.id); } }
  }
  for (const f of W.field){ const s = f.grow >= 1 ? 1 : f.grow * .7; f.stalks.scale.set(1, Math.max(.05, s), 1); f.stalks.children.forEach(m => m.material = mat(f.grow >= 1 ? 0xe9b949 : 0x8fcf4a)); }
  if (W.bakery){ const B = W.bakery; showPile(B.inEgg, B.eggs, 'egg', 3, 12); showPile(B.inWheat, B.wheat, 'wheat', 3, 12); showPile(B.out, B.cakes, 'cake', 3, 18); }
  if (W.trees) for (const t of W.trees){ t.fruit.forEach((m, i) => { m.visible = i < t.n; });
    const hides = Math.abs(player.x - t.x) < 1.4 && t.z - player.z > 0 && t.z - player.z < 2.4, o = t.crown.material; o.opacity += ((hides ? .35 : 1) - o.opacity) * Math.min(1, dt * 8); }
  if (W.press){ const J = W.press; showPile(J.inA, J.apples, 'apple', 3, 12); showPile(J.out, J.juice, 'juice', 3, 15); J.screw.position.y = 1.5 - (J.t > 0 ? Math.sin(J.t / JUICE_SECS * Math.PI) * .35 : 0); }
  if (W.barn){ showPile(W.barn.out, W.barn.pile, 'milk', 5, 20); wander(W.barn.cows, 1.4, 5.1, -1.3, .8, dt, .45, now); }
  if (W.coops[0].pets) wander(W.coops[0].pets, .5, 2.6, -1.1, 1.1, dt, .8, now);
  if (W.nest){ const N = W.nest, w = Math.max(0, Math.sin(now * 1.1)) ** 8; N.egg.rotation.z = Math.sin(now * 30) * .16 * w; place(N.label, NEST[0], .2, NEST[1] + .8, near([player.x, player.z], NEST, 6)); }
  if (W.truck){ const K = W.truck, c = save.orders.cur, L = K.label; K.g.position.x = K.x; K.g.position.y = K.mode === 'leaving' || K.mode === 'coming' ? Math.abs(Math.sin(now * 16)) * .04 : 0; K.g.rotation.y = K.mode === 'coming' ? Math.PI : 0;
    if (K.mode === 'here') showPile(K.bed, c ? c.got : 0, c ? c.kind : 'egg', 6, 24); else if (K.mode === 'coming') showPile(K.bed, 0, 'egg');
    place(L, K.x, 0, DOCK[1] + 1, K.mode === 'here' && !!c); if (c){ const tx = `${c.got} / ${c.n} ${ITEMS[c.kind].name}${c.kind === 'wheat' || c.kind === 'milk' || c.kind === 'juice' ? '' : 's'}`; if (L.dataset.k !== tx){ L.dataset.k = tx; L.querySelector('b').textContent = 'Order ' + (save.orders.done + 1) + ' of ' + ORDERS_A_DAY; L.querySelector('span').textContent = tx; L.querySelector('i').textContent = fmt(c.pay); } } }
  // pads: fill, bob, labels
  for (const [, v] of W.pads){
    const k = v.paid / v.p.cost; v.fill.scale.set(2.2 * Math.sqrt(k), 1, 2.2 * Math.sqrt(k));
    v.g.children[0].rotation.y = now * .4;
    const s = toScreen(v.p.at[0], .3, v.p.at[1] + 1.3), L = v.label;
    L.style.transform = `translate(${s.x}px,${s.y}px) translate(-50%,0)`; L.style.display = s.behind ? 'none' : '';
    const left = v.p.cost - v.paid, lk = padLocked(v.p); L.querySelector('i').textContent = lk ? 'Free tomorrow' : fmt(left); L.classList.toggle('can', save.coins > 0 && !lk); L.classList.toggle('lock', lk);
  }
  for (const p of pops){ p.t += dt; const k = Math.min(1, p.t / .55); p.g.scale.setScalar(k < 1 ? 1 + Math.sin(k * Math.PI) * .25 - (1 - k) * .9 : 1); }
  for (let i = pops.length - 1; i >= 0; i--) if (pops[i].t > .55){ pops[i].g.scale.setScalar(1); pops.splice(i, 1); }
  for (const p of puffs){ p.life -= dt; p.m.position.x += p.vx * dt; p.m.position.z += p.vz * dt; p.m.position.y += dt * .8; p.m.scale.setScalar(.35 * Math.max(0, p.life)); }
  for (let i = puffs.length - 1; i >= 0; i--) if (puffs[i].life <= 0){ scene.remove(puffs[i].m); puffs.splice(i, 1); }
  for (const f of floats){ f.t += dt; const s = toScreen(f.x, f.y + f.t * 1.2, f.z); f.el.style.transform = `translate(${s.x}px,${s.y}px) translate(-50%,-50%)`; f.el.style.opacity = String(Math.min(1, 2.4 - f.t * 2)); }
  for (let i = floats.length - 1; i >= 0; i--) if (floats[i].t > 1.2){ floats[i].el.remove(); floats.splice(i, 1); }
  // carry count over the player's head
  const hs = toScreen(player.x, 2.25, player.z), cl = $('carry');
  cl.style.transform = `translate(${hs.x}px,${hs.y}px) translate(-50%,-100%)`; cl.textContent = player.carry.length ? player.carry.length + ' / ' + cap() : '';
  cl.classList.toggle('max', player.carry.length >= cap());
  guide();
  $('coins').textContent = fmt(save.coins); if (coinBump > 0){ coinBump = Math.max(0, coinBump - dt * 4); $('coinbox').style.transform = `scale(${1 + coinBump * .18})`; }
  updateGoal();
  renderer.render(scene, camera);
}
// a DOM label at a point in the world
function place(el, x, y, z, on){ const s = toScreen(x, y, z); el.style.display = on && !s.behind ? '' : 'none'; if (on) el.style.transform = `translate(${s.x}px,${s.y}px) translate(-50%,0)`; }
function wander(list, x0, x1, z0, z1, dt, v, now){
  for (const m of list){ const u = m.userData; let dx = u.tx - m.position.x, dz = u.tz - m.position.z, d = Math.hypot(dx, dz);
    if (d < .1){ if (Math.random() < dt * .4){ u.tx = x0 + Math.random() * (x1 - x0); u.tz = z0 + Math.random() * (z1 - z0); } continue; }
    m.position.x += dx / d * Math.min(d, dt * v); m.position.z += dz / d * Math.min(d, dt * v); m.rotation.y = Math.atan2(-dz, dx); u.walk(now + m.id); }
}
function showStack(g, carry){
  const key = carry.join(); if (g.userData.key === key) return; g.userData.key = key;
  while (g.children.length) g.remove(g.children[0]);
  let y = 0; carry.forEach((k, i) => { const m = itemMesh(k); m.position.set(0, y, (i % 2 ? .04 : -.04)); y += ITEM_H[k]; g.add(m); });
}

/* ================= Messages ================= */
function toast(m){ const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2200); }
function buzz(ms){ try { if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(ms); } catch(e){} }
function hideHint(){ $('hint').classList.add('gone'); }
$('mute').onclick = toggleMute;

/* ================= Away earnings: the farm keeps working a little while you're gone ================= */
function awayEarnings(secs){
  // coops refill their trays; helpers sell at about the pace they manage while you play, at half value
  for (const c of W.coops) c.pile = Math.min(COOP_MAX, c.pile + Math.floor(secs * layRate() * c.hens.length));
  let coins = 0; const eggRate = layRate() * hensPerCoop() * W.coops.length;
  if (built('helper1')) coins += Math.min(eggRate, .55) * secs * ITEMS.egg.value;
  if (built('helper3') && built('helper2')) coins += Math.min(1 / BAKE_SECS, .3) * secs * ITEMS.cake.value;
  // never more than about one and a half purchases' worth: coming back should help, not skip the game
  const v = nextPad(); const ceiling = v ? (v.p.cost - v.paid) * 1.5 : 2000;
  if (built('helper5') && built('helper4')) coins += .25 * secs * ITEMS.juice.value;
  if (W.press) for (const t of W.trees) t.n = 3; if (W.barn) W.barn.pile = MILK_MAX;
  return Math.floor(Math.min(coins * OFFLINE_SHARE * sellMult(), ceiling));
}
// the card on coming back: coins earned while away, and on a new day everything that is new
function showAway(secs, coins, real, news){
  const h = Math.floor(real / 3600), m = Math.max(1, Math.floor(real % 3600 / 60));
  $('awayTitle').textContent = news.length ? 'Good morning, farmer!' : 'Welcome back!';
  $('awayTime').textContent = h >= 48 ? `${Math.floor(h / 24)} days` : h ? `${h} h ${m} min` : `${m} min`;
  $('awayCoins').textContent = fmt(coins); $('awayCoins').style.display = coins ? '' : 'none';
  $('awayNote').textContent = coins ? (real > OFFLINE_CAP ? 'Your farmhands work for up to 2 hours while you are away.' : 'Your farmhands kept selling while you were away.') : 'Your hens filled their trays.' + (built('helper1') ? '' : ' Hire a Farmhand to earn coins while you are away.');
  $('awayNews').replaceChildren(...news.map(([a, b]) => { const d = document.createElement('div'), t = document.createElement('b'), u = document.createElement('span'); t.textContent = a; u.textContent = b; d.append(t, u); return d; }));
  $('awayOk').textContent = news.length ? "Let's go!" : 'Collect';
  $('away').classList.add('on');
  $('awayOk').onclick = () => { $('away').classList.remove('on'); Sound.init(); if (coins){ addCoins(coins, player.x, player.z); Sound.coin(); } if (news.length){ Sound.build(); } persist(); };
}
// a new calendar day: count the visit, hatch the egg, open the next area
function newDay(){
  const k = dayKey(), news = []; if (k <= save.last) return news;           // a clock set back is not a new day
  save.last = k; save.day++;
  if (save.egg && save.hatched < BREEDS.length){ save.egg = false; const b = BREEDS[save.hatched++]; news.push([b[0] + ' hatched!', `${save.hatched === 1 ? 'Your first rare hen adds' : 'Your ' + save.hatched + ' rare hens add'} ${save.hatched * 5}% to every sale`]); }
  for (const p of openDays(false)) news.push([p.name + ' is open', p.id === 'orchard' ? 'Free, and full of apples to pick and sell' : 'Free, with two cows giving milk']);
  if (built('coop2')) news.push(['3 new truck orders', 'They pay double']);
  return news;
}
// what is waiting tomorrow, in the calendar card
function tomorrowList(){
  const out = [], p = PADS.find(p => p.day && !built(p.id));
  if (p && p.req.every(built)) out.push([p.name, 'Opens free']);
  if (save.egg) out.push(['Your mystery egg hatches', 'A new hen, and +5% on everything you sell']);
  out.push(['3 new truck orders', 'They pay double']); return out;
}
function showCalendar(){
  const row = ([a, b]) => { const d = document.createElement('div'), t = document.createElement('b'), u = document.createElement('span'); t.textContent = a; u.textContent = b; d.append(t, u); return d; };
  $('calToday').textContent = built('coop2') ? `Today: ${save.orders.done} of ${ORDERS_A_DAY} truck orders done` : 'Build a second coop to start truck orders';
  $('calNews').replaceChildren(...tomorrowList().map(row)); $('cal').classList.add('on');
}
$('calBtn').onclick = showCalendar; $('calOk').onclick = () => $('cal').classList.remove('on');

/* ================= Boot and loop ================= */
function syncPiles(){ if (W.press){ save.piles.pApple = W.press.apples; save.piles.juice = W.press.juice; } if (W.barn) save.piles.milk = W.barn.pile; for (const c of W.coops) save.piles[c.id] = c.pile; if (W.bakery){ save.piles.bEgg = W.bakery.eggs; save.piles.bWheat = W.bakery.wheat; save.piles.cakes = W.bakery.cakes; } }
let last = performance.now();
function frame(t){
  requestAnimationFrame(frame);
  const dt = Math.min(.05, Math.max(0, (t - last) / 1000)); last = t;
  try { if (!document.querySelector('.screen.on')) step(dt); draw(t / 1000, dt); } catch(err){ if (!frame.err){ frame.err = 1; console.error('Coop Valley frame error', err); } }
}
function boot(){
  repair(); saveLoaded = true;
  stallBuild(); coopBuild('coop1');
  for (const id of save.built) applyBuilt(id, false);
  padSync(); $('mute').classList.toggle('off', save.muted);
  const away = save.seen ? (Date.now() - save.seen) / 1000 : 0, news = newDay();
  save.sessions++; openDays(false); nestSync(); breedHens();
  if (away > 120 || news.length){ const secs = clamp(away, 0, OFFLINE_CAP), coins = awayEarnings(secs); showAway(secs, coins, Math.max(0, away), news); }
  persist(); updateGoal(true);
  if (save.built.length || save.sold > 20) hideHint();
  requestAnimationFrame(t => { last = t; frame(t); });
  Portal.gameplayStart();
}
addEventListener('pagehide', () => { syncPiles(); persist(); });
document.addEventListener('visibilitychange', () => { if (document.hidden){ syncPiles(); persist(); } });
Portal.loadSave(SAVE_KEY).then(s => { save = parse(s); boot(); });

if (DEBUG) window.__cv = {
  get save(){ return save; }, W, player, PADS, input, step, cap, speed, built, padOpen, nextPad, layRate, awayEarnings, newDay, tomorrowList, BREEDS, sellMult,
  setView(w, h){ camera.aspect = w / h; camera.updateProjectionMatrix(); },
};

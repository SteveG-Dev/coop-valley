// The people of Coop Valley: a jointed little farmer with a face, built from smooth shapes, and how they move.
// Everything rigid is merged into one mesh per joint, so a person costs about a dozen draw calls.
// A person faces +x; y is up; feet are at y = 0.
import * as THREE from './three.module.min.js';

const TAU = Math.PI * 2;
const G = {
  sph: new THREE.SphereGeometry(1, 13, 9), cap: new THREE.CapsuleGeometry(1, 1, 3, 10), cyl: new THREE.CylinderGeometry(1, 1, 1, 16), cone: new THREE.ConeGeometry(1, 1, 12),
  box: new THREE.BoxGeometry(1, 1, 1), tor: new THREE.TorusGeometry(1, .28, 6, 14), taper: new THREE.CylinderGeometry(.78, 1, 1, 20),
  smile: new THREE.TorusGeometry(1, .16, 6, 12, Math.PI), dome: new THREE.SphereGeometry(1, 14, 7, 0, TAU, 0, Math.PI * .55),
};
const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78 });
const tmp = new THREE.Object3D(), col = new THREE.Color();
class Bag {
  constructor(){ this.p = []; this.n = []; this.c = []; this.i = []; }
  add(geo, color, x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0){
    tmp.position.set(x, y, z); tmp.scale.set(sx, sy, sz); tmp.rotation.set(rx, ry, rz); tmp.updateMatrix();
    const g = geo.clone().applyMatrix4(tmp.matrix), base = this.p.length / 3, P = g.attributes.position.array, N = g.attributes.normal.array; col.set(color);
    for (let k = 0; k < P.length; k++){ this.p.push(P[k]); this.n.push(N[k]); }
    for (let k = 0; k < P.length / 3; k++) this.c.push(col.r, col.g, col.b);
    const ix = g.index ? g.index.array : [...Array(P.length / 3).keys()]; for (const k of ix) this.i.push(base + k);
    g.dispose(); return this;
  }
  mesh(parent, x = 0, y = 0, z = 0){
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i);
    const m = new THREE.Mesh(g, bodyMat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
  }
}
const joint = (parent, x, y, z) => { const j = new THREE.Group(); j.position.set(x, y, z); parent.add(j); return j; };

/* ---------- outfits: the first three are free, the rest are earned by playing ---------- */
export const OUTFITS = [
  { id: 'sunny',  name: 'Sunny',    skin: 0xf2c199, hair: 0x7a4322, style: 'short',  shirt: 0xe8453a, pants: 0x3f6fb5, hat: 'straw', band: 0xe8453a, scarf: 0xffd24a },
  { id: 'daisy',  name: 'Daisy',    skin: 0xe8ad82, hair: 0xc9622a, style: 'braids', shirt: 0xffce45, pants: 0x4a8f8c, hat: 'straw', band: 0xffffff, scarf: 0xff8fb0 },
  { id: 'rusty',  name: 'Rusty',    skin: 0x8d5a3b, hair: 0x2b1a14, style: 'beard',  shirt: 0x4fa055, pants: 0x55483d, hat: 'cap',   band: 0xf08a2c, scarf: null },
  { id: 'baker',  name: 'Baker',    skin: 0xf2c199, hair: 0x4a2c1c, style: 'bun',    shirt: 0xffffff, pants: 0xf29bb7, hat: 'chef',  band: 0xffffff, scarf: 0xf06a92, need: ['cakes', 10, 'Sell 10 cakes'] },
  { id: 'ranger', name: 'Ranger',   skin: 0xb77a50, hair: 0x2b1a14, style: 'braids', shirt: 0xc98b4a, pants: 0x4b5d3a, hat: 'ranger', band: 0x5a3418, scarf: 0xd8432f, need: ['foxes', 3, 'Chase off 3 foxes'] },
  { id: 'hen',    name: 'Hen suit', skin: 0xf2c199, hair: 0x7a4322, style: 'none',   shirt: 0xfbf7ee, pants: 0xf5a52a, hat: 'hen',   band: 0xe8382c, scarf: null, need: ['caught', 5, 'Catch 5 golden hens'] },
  { id: 'early',  name: 'Early bird', skin: 0x8d5a3b, hair: 0x1f1512, style: 'bun',  shirt: 0x7a5ad0, pants: 0x2f3a5a, hat: 'straw', band: 0x7a5ad0, scarf: 0x6fd0e8, need: ['day', 3, 'Visit on 3 days'] },
  { id: 'royal',  name: 'Royal',    skin: 0xe8ad82, hair: 0xf0cf6a, style: 'long',   shirt: 0x8c2f7c, pants: 0xf4e7c8, hat: 'crown', band: 0xffc62e, scarf: 0xffffff, need: ['market', 5, 'Reach market level 6'] },
];

export function person(o){
  const g = new THREE.Group(), sway = joint(g, 0, 0, 0), hips = joint(sway, 0, .54, 0), dark = c => new THREE.Color(c).multiplyScalar(.72).getHex(), light = c => new THREE.Color(c).lerp(new THREE.Color(0xffffff), .25).getHex();
  const boot = 0x6b4128;
  // legs: hip, thigh, knee, shin, boot
  const legs = [-1, 1].map(s => {
    const hip = joint(hips, 0, .02, s * .125); new Bag().add(G.cap, o.pants, 0, -.12, 0, .095, .13, .1).mesh(hip);
    const knee = joint(hip, 0, -.25, 0); new Bag().add(G.cap, o.pants, 0, -.06, 0, .088, .1, .092).add(G.cyl, boot, 0, -.18, 0, .1, .13, .1).add(G.cyl, light(boot), 0, -.115, 0, .108, .035, .108).add(G.sph, boot, .045, -.245, 0, .15, .068, .095).add(G.cyl, 0x3a2418, .045, -.288, 0, .135, .03, .085).mesh(knee);
    return { hip, knee };
  });
  // torso: overalls over a shirt, with a bib, straps and buttons
  const torso = joint(hips, 0, .02, 0), t = new Bag();
  t.add(G.sph, o.pants, 0, .06, 0, .215, .17, .235).add(G.taper, o.pants, 0, .17, 0, .212, .17, .232).add(G.sph, o.shirt, 0, .3, 0, .195, .23, .225);
  if (o.hat === 'hen'){ t.add(G.sph, o.shirt, 0, .2, 0, .27, .29, .29).add(G.cone, o.shirt, -.27, .3, 0, .12, .3, .16, 0, 0, 1.0).add(G.sph, 0xfff3d8, .1, .22, 0, .2, .22, .2); }
  else {
    t.add(G.sph, o.pants, .06, .27, 0, .155, .15, .15).add(G.box, dark(o.pants), .208, .235, 0, .02, .07, .12);
    for (const s of [-1, 1]) t.add(G.tor, o.pants, .0, .33, s * .115, .19, .19, .13, 0, 0, 0).add(G.sph, 0xffd24a, .195, .345, s * .1, .024);
  }
  if (o.scarf) t.add(G.tor, o.scarf, 0, .475, 0, .125, .125, .22, Math.PI / 2, 0, 0).add(G.cone, o.scarf, .16, .4, .02, .07, .15, .04, 0, 0, Math.PI + .25);
  t.mesh(torso);
  // arms: shoulder, elbow, hand
  const arms = [-1, 1].map(s => {
    const sh = joint(torso, .01, .41, s * .225); new Bag().add(G.sph, o.shirt, 0, -.01, 0, .088).add(G.cap, o.shirt, 0, -.09, 0, .066, .09, .066).mesh(sh);
    const el = joint(sh, 0, -.185, 0); new Bag().add(G.cyl, light(o.shirt), 0, -.015, 0, .072, .05, .072).add(G.cap, o.skin, 0, -.09, 0, .05, .08, .05).add(G.sph, o.skin, 0, -.185, 0, .068, .072, .06).add(G.sph, o.skin, .045, -.165, -s * .03, .03).mesh(el);
    return { sh, el };
  });
  // head: big and round, with a proper face
  const neck = joint(torso, .01, .5, 0), head = joint(neck, 0, .25, 0), h = new Bag(), R = .285;
  h.add(G.cyl, o.skin, 0, -.24, 0, .07, .12, .07).add(G.sph, o.skin, 0, 0, 0, R, R * .98, R * .96).add(G.sph, light(o.skin), .285, -.035, 0, .042, .036, .042);
  for (const s of [-1, 1]) h.add(G.sph, o.skin, -.01, -.02, s * .275, .055, .07, .04).add(G.sph, 0xf08a7a, .215, -.095, s * .155, .03, .032, .048, 0, s * -.6, 0).add(G.cap, dark(o.hair === 0xf0cf6a ? 0xc9a13a : o.hair), .258, .115, s * .1, .014, .055, .016, Math.PI / 2, 0, s * .1);
  if (o.style !== 'beard') h.add(G.smile, 0x9c3b32, .262, -.1, 0, .058, .05, .05, 0, Math.PI / 2, Math.PI);
  // hair
  if (o.style !== 'none'){
    h.add(G.dome, o.hair, -.03, .02, 0, .305, .3, .3, 0, 0, .28).add(G.sph, o.hair, -.12, -.02, 0, .2, .24, .27);
    for (const [z, r] of [[-.12, .3], [.03, .1], [.15, -.2]]) h.add(G.sph, o.hair, .2, .185, z, .1, .06, .1, r, 0, -.5);
    if (o.style === 'braids') for (const s of [-1, 1]){ for (let k = 0; k < 4; k++) h.add(G.sph, o.hair, -.05 - k * .012, -.14 - k * .085, s * (.27 + k * .012), .062 - k * .006); h.add(G.sph, o.scarf || 0xffffff, -.09, -.46, s * .315, .036).add(G.cone, o.hair, -.09, -.53, s * .318, .045, .1, .045, Math.PI, 0, 0); }
    if (o.style === 'bun') h.add(G.sph, o.hair, -.27, -.05, 0, .12);
    if (o.style === 'long') h.add(G.cap, o.hair, -.17, -.2, 0, .13, .24, .24);
    if (o.style === 'beard') h.add(G.sph, o.hair, .09, -.16, 0, .21, .15, .225).add(G.cap, o.hair, .265, -.075, 0, .022, .07, .03, Math.PI / 2, 0, 0).add(G.sph, 0x9c3b32, .285, -.115, 0, .02, .012, .045);
  }
  h.mesh(head);
  // eyes are their own mesh so they can blink
  const eyes = joint(head, .235, .025, 0), e = new Bag();
  for (const s of [-1, 1]) e.add(G.sph, 0xffffff, .005, 0, s * .1, .036, .062, .05, 0, s * -.35, 0).add(G.sph, 0x2a1a12, .026, -.002, s * .097, .026, .046, .036, 0, s * -.35, 0).add(G.sph, 0xffffff, .048, .018, s * .088, .009, .013, .013);
  e.mesh(eyes).castShadow = false;
  // hat, pushed back a little so the face shows from above
  const hat = joint(head, -.055, .16, 0); hat.rotation.z = .3; const q = new Bag();
  const straw = 0xf0cd74;
  if (o.hat === 'straw') q.add(G.cyl, straw, 0, .02, 0, .375, .028, .375).add(G.tor, 0xdcb35a, 0, .02, 0, .365, .365, .1, Math.PI / 2, 0, 0).add(G.taper, straw, 0, .11, 0, .27, .2, .27).add(G.sph, straw, 0, .2, 0, .21, .07, .21).add(G.cyl, o.band, 0, .065, 0, .275, .06, .275);
  else if (o.hat === 'ranger') q.add(G.cyl, 0x9a6232, 0, .02, 0, .42, .03, .33).add(G.taper, 0x9a6232, 0, .13, 0, .27, .24, .24).add(G.cyl, o.band, 0, .065, 0, .275, .05, .245).add(G.sph, 0xffd24a, .27, .075, 0, .03);
  else if (o.hat === 'cap') q.add(G.dome, o.band, .02, -.03, 0, .3, .27, .295).add(G.cyl, o.band, .26, .0, 0, .19, .025, .2, 0, 0, -.32).add(G.sph, 0xffffff, .02, .24, 0, .03).add(G.sph, 0xffffff, .29, .075, 0, .03, .06, .08, 0, 0, .3);
  else if (o.hat === 'chef') q.add(G.cyl, 0xffffff, 0, .06, 0, .27, .16, .27).add(G.sph, 0xffffff, 0, .22, 0, .3, .16, .3).add(G.sph, 0xffffff, .15, .24, .13, .15).add(G.sph, 0xffffff, .12, .25, -.15, .16).add(G.sph, 0xffffff, -.16, .24, .02, .17);
  else if (o.hat === 'hen'){ hat.rotation.z = .08; q.add(G.dome, 0xfbf7ee, .02, -.1, 0, .33, .34, .33).add(G.sph, 0xfbf7ee, -.1, -.2, 0, .25, .28, .315); for (const [x, y, r] of [[.1, .25, .07], [-.02, .29, .09], [-.15, .25, .075]]) q.add(G.sph, 0xe8382c, x, y, 0, r, r * 1.2, .045); q.add(G.cone, 0xf5a52a, .37, .06, 0, .06, .16, .08, 0, 0, -Math.PI / 2 - .25); for (const s of [-1, 1]) q.add(G.sph, 0x1b120a, .26, .12, s * .13, .03); }
  else if (o.hat === 'crown'){ q.add(G.cyl, o.band, 0, .06, 0, .235, .1, .235); for (let k = 0; k < 6; k++){ const a = k / 6 * TAU; q.add(G.cone, o.band, Math.cos(a) * .2, .16, Math.sin(a) * .2, .06, .14, .06).add(G.sph, k % 2 ? 0xe8382c : 0x4aa8ff, Math.cos(a) * .24, .06, Math.sin(a) * .24, .026); } }
  q.mesh(hat);
  const stack = joint(torso, .43, .1, 0);
  g.userData = { sway, hips, legs, torso, arms, neck, head, eyes, hat, stack, phase: Math.random() * 9, run: 0, rot: null, lean: 0, turn: 0, carry: 0, blink: 1 + Math.random() * 3, look: 0, lookT: 0, idle: 0, hop: 0, wave: 0 };
  g.scale.setScalar(1.12);
  return g;
}

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// who: { x, z, face, v (speed in m/s), carrying }, dt in seconds. Returns true on the frame a foot lands.
export function animate(g, who, dt){
  const u = g.userData, ease = r => 1 - Math.exp(-r * dt), v = who.v || 0;
  g.position.x = who.x; g.position.z = who.z;
  // turn by the short way round, and tip into the turn
  if (u.rot === null) u.rot = who.face || 0;
  const d = wrap((who.face || 0) - u.rot); u.rot += d * ease(v > .3 ? 13 : 8); g.rotation.y = u.rot;
  u.turn += ((v > 1 ? Math.max(-1, Math.min(1, d)) : 0) - u.turn) * ease(9);
  u.run += (Math.min(1.35, v / 5) - u.run) * ease(12); u.carry += ((who.carrying ? 1 : 0) - u.carry) * ease(11);
  const r = u.run, k = Math.min(1, r), step0 = Math.floor(u.phase / Math.PI);
  u.phase += dt * (r > .04 ? 5.5 + 7.5 * r : 0); const p = u.phase, s = Math.sin(p);
  // legs: the thigh swings, and the knee folds while that foot travels forward
  u.legs.forEach((l, i) => { const a = p + i * Math.PI; l.hip.rotation.z = Math.sin(a) * .85 * k + .08 * k; l.knee.rotation.z = -Math.max(0, Math.cos(a)) * 1.25 * k - .06 * k; });
  // body: two bounces a stride, a forward lean, and hips against shoulders
  u.idle = r < .06 ? u.idle + dt : 0; const breathe = Math.sin(performance.now() / 620) * (1 - k);
  u.hop = Math.max(0, u.hop - dt * 2.2); const hop = Math.sin(Math.min(1, u.hop) * Math.PI);
  u.sway.position.y = Math.abs(Math.cos(p)) * .075 * k + hop * .42; u.sway.rotation.x = -u.turn * .3 * k + s * .035 * k; u.sway.rotation.z = -.15 * r + u.carry * .1;
  u.hips.rotation.y = s * .13 * k; u.torso.rotation.y = -s * .24 * k * (1 - u.carry * .75); u.torso.scale.set(1 + breathe * .012, 1 + breathe * .02, 1 + breathe * .012);
  const squash = 1 - Math.max(0, -Math.cos(p * 2)) * .035 * k; u.sway.scale.set(1 + (1 - squash) * .6, squash, 1 + (1 - squash) * .6);
  // arms: swing opposite the legs, or hold the load out in front
  u.wave = Math.max(0, u.wave - dt); const wv = Math.min(1, u.wave * 3);
  u.arms.forEach((a, i) => {
    const side = i ? 1 : -1, sw = -Math.sin(p + i * Math.PI) * .95 * k, c = u.carry;
    let sz = sw * (1 - c) + .85 * c, sx = -side * (.1 + .05 * k) * (1 - c) + side * .1 * c, ez = (.25 + .95 * k) * (1 - c) + .85 * c;
    if (hop > 0){ sz += hop * 2.2 * (1 - c); }
    if (i && wv > 0 && c < .5){ sz = sz * (1 - wv) + 2.7 * wv; ez = ez * (1 - wv) + (.4 + Math.sin(performance.now() / 90) * .5) * wv; }
    a.sh.rotation.set(sx, 0, sz); a.el.rotation.z = ez;
  });
  // head: steady against the bounce, looks about when standing still, eyes blink
  u.lookT -= dt; if (u.lookT <= 0){ u.lookT = 1.2 + Math.random() * 2.4; u.look = u.idle > 1.5 ? (Math.random() - .5) * 1.5 : 0; if (u.idle > 6 && Math.random() < .3) u.wave = 1.6; }
  const want = r > .06 ? Math.max(-.5, Math.min(.5, d * .8)) : u.look; u.head.rotation.y += (want - u.head.rotation.y) * ease(6);
  u.head.rotation.z = .1 * r + breathe * .02 + .1; u.neck.rotation.x = u.turn * .18 * k; u.hat.position.y = .16 + Math.max(0, Math.sin(p * 2 + 1)) * .022 * k + hop * .06;
  u.blink -= dt; if (u.blink < -.12) u.blink = 1.4 + Math.random() * 3.4; u.eyes.scale.y = u.blink < 0 ? .12 : 1;
  return k > .5 && Math.floor(u.phase / Math.PI) !== step0;
}
// the carried pile leans back when setting off and forward when stopping, more the higher it goes
export function swayStack(g, who, dt){
  const u = g.userData, S = u.st || (u.st = { a: 0, w: 0, v: 0, b: 0, bw: 0 }), v = who.v || 0, acc = dt ? (v - S.v) / dt : 0; S.v = v;
  S.w += (-S.a * 95 - S.w * 9 - Math.max(-60, Math.min(60, acc)) * .55) * dt; S.a = Math.max(-.6, Math.min(.6, S.a + S.w * dt));
  S.bw += (-S.b * 95 - S.bw * 9 + u.turn * 14) * dt; S.b = Math.max(-.6, Math.min(.6, S.b + S.bw * dt));
  const wob = Math.sin(u.phase * 2) * .012 * Math.min(1, u.run);
  for (const m of u.stack.children){ const h = m.userData.y || 0, q = h * h * .34 + h * .1; m.position.set((m.userData.bx || 0) + (S.a + wob) * q, h + (m.userData.oy || 0), (m.userData.bz || 0) + S.b * q); m.rotation.z = -(S.a) * h * .3; m.rotation.x = S.b * h * .3; }
}

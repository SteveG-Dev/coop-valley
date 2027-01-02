// How Coop Valley looks: rounded shapes with soft shading baked in, the painted ground, moving grass and
// water, trees round the edge, and the detailed models of the buildings and animals.
import * as THREE from './three.module.min.js';
const TAU = Math.PI * 2;
export const wind = { value: 0 };                       // seconds, shared by everything that sways or ripples

/* ================= Shapes ================= */
export const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 18), cyl6: new THREE.CylinderGeometry(1, 1, 1, 9),
  cone: new THREE.ConeGeometry(1, 1, 16), cone5: new THREE.ConeGeometry(1, 1, 8), ico: new THREE.IcosahedronGeometry(1, 0), ico1: new THREE.IcosahedronGeometry(1, 2),
  gem: new THREE.OctahedronGeometry(1, 0).toNonIndexed(), blob: new THREE.IcosahedronGeometry(1, 1), sph: new THREE.SphereGeometry(1, 14, 9), bead: new THREE.SphereGeometry(1, 8, 6), cap: new THREE.CapsuleGeometry(1, 1, 4, 12), plane: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
};
// a box with rounded-off edges at its real size, so big and small boxes get the same soft edge
const boxes = new Map();
function softBox(sx, sy, sz){
  const key = sx.toFixed(3) + ',' + sy.toFixed(3) + ',' + sz.toFixed(3); if (boxes.has(key)) return boxes.get(key);
  const h = [sx / 2, sy / 2, sz / 2], r = Math.min(.07, Math.min(sx, sy, sz) * .26), P = [], N = [];
  const at = (a, s) => { const p = s.map((v, i) => v * (i === a ? h[i] : h[i] - r)), n = [0, 0, 0]; n[a] = s[a]; return [p, n]; };   // the corner s as seen from face a
  const tri = (A, B, C) => { const u = B[0].map((v, i) => v - A[0][i]), w = C[0].map((v, i) => v - A[0][i]), m = A[1].map((v, i) => v + B[1][i] + C[1][i]);
    const c = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; if (c[0] * m[0] + c[1] * m[1] + c[2] * m[2] < 0) [B, C] = [C, B]; for (const q of [A, B, C]){ P.push(...q[0]); N.push(...q[1]); } };
  const quad = (A, B, C, D) => { tri(A, B, C); tri(A, C, D); }, S = [-1, 1];
  for (let a = 0; a < 3; a++) for (const s of S){ const q = (u, v) => { const c = [0, 0, 0]; c[a] = s; c[(a + 1) % 3] = u; c[(a + 2) % 3] = v; return at(a, c); }; quad(q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)); }
  for (let a = 0; a < 3; a++){ const b = (a + 1) % 3, e = (a + 2) % 3; for (const s of S) for (const t of S){ const q = (f, k) => { const c = [0, 0, 0]; c[a] = s; c[b] = t; c[e] = k; return at(f, c); }; quad(q(a, -1), q(b, -1), q(b, 1), q(a, 1)); } }
  for (const x of S) for (const y of S) for (const z of S) tri(at(0, [x, y, z]), at(1, [x, y, z]), at(2, [x, y, z]));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); boxes.set(key, g); return g;
}
const matCache = new Map();
export const mat = (c, rough = .8) => { const k = c + '/' + rough; if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: rough })); return matCache.get(k); };
export function part(g, geo, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, opt = {}){
  const m = new THREE.Mesh(geo, opt.mat || mat(color, opt.rough ?? .8)); m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  if (geo === GEO.sph && Math.max(Math.abs(sx), Math.abs(sy), Math.abs(sz)) < .13) m.geometry = GEO.bead;       // tiny balls need few sides
  if (geo === GEO.box) m.geometry = softBox(Math.abs(sx), Math.abs(sy), Math.abs(sz)); else m.scale.set(sx, sy, sz);
  m.castShadow = opt.cast !== false; m.receiveShadow = true; g.add(m); return m;
}
// melts a model's fixed parts into one mesh with the colours baked in: one draw instead of dozens.
// ground > 0 also darkens it softly towards the floor over that height, the way a real corner loses light
export const bakedMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .76 });
export function bakeGeo(parts, ground = 0){
  const P = [], N = [], C = [];
  for (const m of parts){
    m.updateMatrix(); const q = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); q.applyMatrix4(m.matrix);
    const a = q.attributes.position.array, n = q.attributes.normal.array, c = m.material.color;
    for (let i = 0; i < a.length; i += 3){ P.push(a[i], a[i + 1], a[i + 2]); N.push(n[i], n[i + 1], n[i + 2]); const k = ground ? .7 + .3 * Math.min(1, Math.max(0, a[i + 1] / ground)) : 1; C.push(c.r * k, c.g * (k * .97 + .03), c.b * (k * .9 + .1)); }
    q.dispose();
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
}
export function bake(g, keep = [], ground = .7){
  const parts = g.children.filter(m => m.isMesh && !m.isInstancedMesh && !m.material.map && !m.material.transparent && !m.children.length && !keep.includes(m)); if (parts.length < 2) return parts[0];
  const out = new THREE.Mesh(bakeGeo(parts, ground), bakedMat); out.castShadow = out.receiveShadow = true; for (const m of parts) g.remove(m); g.add(out); return out;
}
const shade = (c, k) => { const q = new THREE.Color(c); q.multiplyScalar(k); q.r = Math.min(1, q.r); q.g = Math.min(1, q.g); q.b = Math.min(1, q.b); return q.getHex(); };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// makes a material's top bend in the wind; k is how far a point 1 m up moves
function sway(m, k){
  m.onBeforeCompile = s => { s.uniforms.uT = wind;
    s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vec2 wp = instanceMatrix[3].xz;
      #else
      vec2 wp = modelMatrix[3].xz;
      #endif
      float gust = sin(uT * 1.6 + wp.x * .35 + wp.y * .22) + .5 * sin(uT * 3.7 + wp.x * 1.3 - wp.y);
      transformed.x += gust * ${k.toFixed(3)} * transformed.y * transformed.y; transformed.z += gust * ${(k * .5).toFixed(3)} * transformed.y * transformed.y;`); };
  m.customProgramCacheKey = () => 'sway' + k; return m;
}

/* ================= The ground: paths worn into grass ================= */
const MAP = { x: -46, z: -22, w: 88, h: 44 };
const PATHS = [   // points along each path, and its width
  [[[-46, 4.4], [-30, 4.5], [-20, 4], [-8, 4.2], [4, 4], [14, 4.1], [19, 4]], 2.7],
  [[[-1.5, 4], [-1.4, -4], [-1.7, -10], [-1.3, -16]], 2.2], [[[-10.5, 4], [-10.7, -4], [-10.3, -11], [-10.6, -15.5]], 2.1],
  [[[4.6, 3], [4.2, -1], [5, -5], [6.5, -8]], 1.7], [[[12, 4], [13, -1], [18.5, -1.6], [30, -1.7]], 2], [[[-1.5, 5], [-1, 9], [2, 12.4], [9, 13.4], [15, 14.8], [28, 15.2], [42, 15.2]], 2],
  [[[-10, 5], [-8.5, 9], [-5, 13], [0, 12]], 1.5], [[[13.5, 5], [15, 8], [17.4, 8.6]], 1.6], [[[20, -2], [20, -9.6]], 1.9],
];
const WORN = [[-4.8, .6, 1.7, 1], [5, 5.2, 2.4, 1.3], [-4.4, -2, 1.4, 1.4]];     // only what is there from the start; the rest comes with each building
let pathBits = null, PW = 1408, PH = 704;
function pathMap(){
  const c = document.createElement('canvas'); c.width = PW; c.height = PH; const x = c.getContext('2d', { willReadFrequently: true }), k = PW / MAP.w;
  x.fillStyle = '#000'; x.fillRect(0, 0, PW, PH); x.setTransform(k, 0, 0, k, -MAP.x * k, -MAP.z * k); x.lineCap = x.lineJoin = 'round';
  // drawn in fading rings, so the shader can cut an uneven edge anywhere in the soft part
  for (let r = 0; r < 12; r++){ const grow = 1.5 * (1 - r / 11), v = Math.round(255 * (r + 1) / 12); x.globalCompositeOperation = 'lighten'; x.strokeStyle = x.fillStyle = `rgb(${v},0,0)`;
    for (const [pts, w] of PATHS){ x.lineWidth = w - .75 + grow; x.beginPath(); pts.forEach((p, i) => { if (!i) return x.moveTo(p[0], p[1]); const q = pts[i + 1]; if (q) x.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); else x.lineTo(p[0], p[1]); }); x.stroke(); }
    x.strokeStyle = x.fillStyle = `rgb(${Math.round(v * .8)},0,0)`; for (const [a, b, w, h] of WORN){ x.beginPath(); x.ellipse(a, b, w + grow * .5, h + grow * .5, 0, 0, TAU); x.fill(); } }
  pathBits = x.getImageData(0, 0, PW, PH).data;
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t;
}
const pathAt = (x, z) => { const i = Math.floor((x - MAP.x) / MAP.w * PW), j = Math.floor((z - MAP.z) / MAP.h * PH); return i < 0 || j < 0 || i >= PW || j >= PH ? 0 : pathBits[(j * PW + i) * 4] / 255; };
function noiseMap(){   // three sizes of soft blotches that repeat without a seam
  const n = 128, d = new Uint8Array(n * n * 4), lay = cells => { const g = Array.from({ length: cells * cells }, rnd), s = t => t * t * (3 - 2 * t);
    return (i, j) => { const u = i / n * cells, v = j / n * cells, a = Math.floor(u), b = Math.floor(v), f = s(u - a), h = s(v - b), q = (x, y) => g[(y % cells) * cells + x % cells]; return (q(a, b) * (1 - f) + q(a + 1, b) * f) * (1 - h) + (q(a, b + 1) * (1 - f) + q(a + 1, b + 1) * f) * h; }; };
  const A = lay(8), B = lay(16), C = lay(32), D = lay(64);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++){ const o = (j * n + i) * 4; d[o] = 255 * (A(i, j) * .6 + B(i, j) * .4); d[o + 1] = 255 * (B(i, j) * .5 + C(i, j) * .5); d[o + 2] = 255 * D(i, j); d[o + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const GRASS = { a: 0x7fc24a, b: 0x9ed65c, c: 0x62ab3f };
function groundMesh(noise){
  const paths = pathMap();
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff }), col = c => ({ value: new THREE.Color(c) });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uT: wind, tPath: { value: paths }, tN: { value: noise }, uA: col(GRASS.a), uB: col(GRASS.b), uC: col(GRASS.c), uD: col(0xe3bd83), uE: col(0xcd9f63), uF: col(0xf0d3a0) });
    s.vertexShader = 'varying vec2 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vP = position.xz;');
    s.fragmentShader = 'varying vec2 vP; uniform float uT; uniform sampler2D tPath, tN; uniform vec3 uA, uB, uC, uD, uE, uF;\n' + s.fragmentShader.replace('#include <color_fragment>', `
      vec3 big = texture2D(tN, vP * .021).rgb, med = texture2D(tN, vP * .083 + .37).rgb, fine = texture2D(tN, vP * .31).rgb;
      float w = texture2D(tPath, (vP - vec2(${MAP.x}., ${MAP.z}.)) / vec2(${MAP.w}., ${MAP.h}.)).r + (med.g - .5) * .34 + (fine.g - .5) * .2;
      float path = smoothstep(.49, .55, w), lip = smoothstep(.36, .5, w) * (1. - path);
      vec3 grass = mix(uA, uB, smoothstep(.38, .66, big.r)); grass = mix(grass, uC, smoothstep(.54, .72, med.r) * .55); grass *= .95 + .1 * fine.b;
      vec3 dirt = mix(uD, uE, smoothstep(.4, .7, med.g) * .6); dirt = mix(dirt, uF, smoothstep(.6, .85, w) * .5); dirt = mix(dirt, uE * .86, smoothstep(.76, .84, fine.b) * .3); dirt *= mix(.86, 1., smoothstep(.55, .68, w));
      vec3 g = mix(mix(grass, uC * .82, lip * .6), dirt, path);
      g *= 1. - .13 * smoothstep(.52, .68, texture2D(tN, vP * .011 + vec2(uT * .0042, uT * .0019)).r);   // cloud shadows drifting over
      diffuseColor.rgb = g;`);
  };
  const g = new THREE.Mesh(new THREE.PlaneGeometry(260, 260).rotateX(-Math.PI / 2), m); g.receiveShadow = true; return g;
}
export function contact(g, x, z, w, d, y = .018){   // the soft dark patch where a building meets the grass
  if (!contact.m){ const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), I = q.createImageData(64, 64); for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++){ const u = Math.max(0, Math.abs(i - 31.5) / 31.5 - .62) / .38, v = Math.max(0, Math.abs(j - 31.5) / 31.5 - .62) / .38, k = Math.max(0, 1 - Math.hypot(u, v)); I.data[(j * 64 + i) * 4 + 3] = 255 * k * k * (3 - 2 * k); } q.putImageData(I, 0, 0);
    contact.m = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: 0x1d3310, transparent: true, opacity: .27, depthWrite: false }); }
  const m = new THREE.Mesh(GEO.plane, contact.m); m.position.set(x, y, z); m.scale.set(w, 1, d); m.renderOrder = -1; g.add(m); return m;
}

export function dirt(g, x, z, w, d){   // bare earth that arrives with a building, in the paths' colours and with their ragged edge
  if (!dirt.m){ const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'), I = q.createImageData(128, 128), A = new THREE.Color(0xe6c48f), B = new THREE.Color(0xc89c62);
    for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++){ const u = (i - 63.5) / 63.5, v = (j - 63.5) / 63.5, a = Math.atan2(v, u), r = Math.hypot(u, v) + .025 * Math.sin(a * 5 + 1) + .02 * Math.sin(a * 11) + .014 * Math.sin(a * 23 + 2), k = Math.min(1, Math.max(0, (.95 - r) / .05)), e = Math.min(1, Math.max(0, (.9 - r) / .12)), t = B.clone().lerp(A, .3 + .7 * e).convertLinearToSRGB(), o = (j * 128 + i) * 4; I.data[o] = t.r * 255; I.data[o + 1] = t.g * 255; I.data[o + 2] = t.b * 255; I.data[o + 3] = 255 * k; }
    q.putImageData(I, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; dirt.m = new THREE.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false }); }
  const m = new THREE.Mesh(GEO.plane, dirt.m); m.position.set(x, .012, z); m.scale.set(w, 1, d); m.receiveShadow = true; m.renderOrder = -2; g.add(m); return m;
}

/* ================= Grass, flowers, trees, the outer fence ================= */
// places nothing may grow over: buildings, fields, the pond and the truck's stand
const CLEAR = [[-6, -2, 3.4, 2.1], [-6, -11, 3.4, 2.1], [-15, -2, 3.4, 2.1], [-15, -11, 3.4, 2.1], [-4.8, .6, 1.1, .8], [-4.8, -8.5, 1.1, .8], [-13.8, .6, 1.1, .8], [-13.8, -8.5, 1.1, .8], [5, 3.6, 1.8, 1.3], [20, -13.4, 3.6, 2.6], [6.1, -12.8, 4.1, 3], [18.8, -6.8, 4.6, 3.4], [26.7, -6.8, 3.5, 3.4], [23, 8.6, 5, 4.2], [18, 8.6, 1.4, 1], [-5, 11.1, 2.6, 1.2], [9, 11, 2, 1.1], [-7.6, 6.4, 1.6, 1.4], [2, 12.6, 1.8, 1.4], [.9, -3.4, .8, .8]];
const clear = (x, z, m = 0) => !CLEAR.some(c => Math.abs(x - c[0]) < c[2] + m && Math.abs(z - c[1]) < c[3] + m);
function tuftGeo(){
  const P = [], N = [], C = [], lo = new THREE.Color(GRASS.c), hi = new THREE.Color(0xb9e56c);
  for (let k = 0; k < 6; k++){ const a = k / 6 * TAU + rnd() * .7, r = .05 + rnd() * .09, h = .24 + rnd() * .2, w = .042, x = Math.cos(a) * r, z = Math.sin(a) * r, t = a + 1.3, lx = Math.cos(a) * .13, lz = Math.sin(a) * .13;
    P.push(x - Math.cos(t) * w, 0, z - Math.sin(t) * w, x + Math.cos(t) * w, 0, z + Math.sin(t) * w, x + lx, h, z + lz); for (let i = 0; i < 3; i++) N.push(0, 1, 0); C.push(lo.r, lo.g, lo.b, lo.r, lo.g, lo.b, hi.r, hi.g, hi.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
}
function flowerGeo(){
  const g = new THREE.Group(); for (let k = 0; k < 5; k++){ const a = k / 5 * TAU; part(g, GEO.gem, 0xffffff, Math.cos(a) * .085, .26, Math.sin(a) * .085, .078, .035, .078); }
  part(g, GEO.gem, 0xffcf3a, 0, .285, 0, .05, .035, .05); part(g, GEO.cone5, 0x5ba53a, 0, .12, 0, .016, .26, .016); return bakeGeo(g.children);
}
function treeGeo(kind){
  const g = new THREE.Group(), c = 0xffffff;
  part(g, GEO.cyl6, 0x8a5a34, 0, .7, 0, .2, 1.5, .2); part(g, GEO.cone5, 0x7a4c2a, 0, .16, 0, .42, .45, .42);
  const trunk = g.children.slice(); const leaf = new THREE.Group(), L = (x, y, z, r, k) => part(leaf, GEO.blob, shade(c, k), x, y, z, r, r * .9, r);
  if (kind === 'round'){ L(0, 2.1, 0, 1.12, .86); L(.72, 1.75, .3, .74, .8); L(-.7, 1.8, .22, .78, .78); L(.1, 1.75, .74, .72, .84); L(.12, 2.85, .05, .78, 1); L(-.35, 2.45, -.5, .7, .84); }
  else for (const [y, r, h, k] of [[1.35, 1.2, 1.3, .74], [2.1, .98, 1.25, .86], [2.85, .7, 1.2, 1]]) part(leaf, GEO.cone, shade(c, k), 0, y, 0, r, h, r);
  const geo = bakeGeo([...trunk, ...leaf.children]), tint = new Float32Array(geo.attributes.position.count); const tn = bakeGeo(trunk).attributes.position.count; tint.fill(1, tn); geo.setAttribute('leaf', new THREE.BufferAttribute(tint, 1)); return geo;
}
// tree material: each tree's own colour is only used on its leaves, which also catch light on top
function treeMat(){
  const m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.onBeforeCompile = s => { s.uniforms.uT = wind;
    s.vertexShader = 'attribute float leaf; uniform float uT;\n' + s.vertexShader.replace('#include <color_vertex>', `vColor = color; vColor *= mix(vec3(1.), instanceColor * (.8 + .16 * position.y) , leaf);`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n float gs = sin(uT * 1.1 + instanceMatrix[3].x * .4 + instanceMatrix[3].z * .3); transformed.x += gs * .012 * transformed.y * transformed.y;'); };
  return m;
}
export function scenery(scene, touch){
  const noise = noiseMap(), o = new THREE.Object3D(), col = new THREE.Color(); scene.add(groundMesh(noise));
  // grass: thick in patches, none on paths
  const blobs = [[-3.8, 6.9], [1.6, 7.6], [4.4, 8.8], [-2.9, 9.3], [-3, -6.9], [2.4, -7], [8.6, .4], [-7.9, 1.9], [-12.9, 6.1], [9.6, -4], [15.4, 1.2], [22, 1.6], [27.5, 2.6], [.6, 1.1]].map(p => [...p, 1.9]).concat(Array.from({ length: 52 }, () => [rnd() * 70 - 32, rnd() * 46 - 24, 1.5 + rnd() * 3.4]));
  const plants = []; const fill = (n, geo, m, spot, tint) => { const I = new THREE.InstancedMesh(geo, m, n); let k = 0; for (let t = 0; t < n * 14 && k < n; t++){ const p = spot(); if (pathAt(p[0], p[1]) > .3 || !clear(p[0], p[1])) continue; o.position.set(p[0], 0, p[1]); o.rotation.set(0, rnd() * TAU, 0); o.scale.setScalar(p[2]); o.updateMatrix(); I.setMatrixAt(k, o.matrix); I.setColorAt(k, col.set(tint(k))); k++; } I.count = k; I.receiveShadow = true; I.computeBoundingSphere(); scene.add(I); I.userData.full = k; plants.push(I); return I; };
  const gm = sway(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), .55), tuft = tuftGeo(), gc = [0xffffff, 0xf2ffd8, 0xe2f5cc];
  const inBlob = () => { const b = blobs[Math.floor(rnd() * blobs.length)], a = rnd() * TAU, r = Math.sqrt(rnd()) * b[2]; return [b[0] + Math.cos(a) * r, b[1] + Math.sin(a) * r, .8 + rnd() * .8]; };
  const near = () => [rnd() * 60 - 26, rnd() * 38 - 19, .65 + rnd() * .7];
  fill(touch ? 2100 : 3600, tuft, gm, inBlob, k => gc[k % 3]); fill(touch ? 1300 : 2200, tuft, gm, near, k => gc[k % 3]);
  const fm = sway(new THREE.MeshLambertMaterial({ vertexColors: true }), .5), fb = blobs.slice(0, 30), fc = [0xffffff, 0xffd85a, 0xff9dc0, 0xc6a4ff, 0xff8f7a];
  let fi = 0; fill(touch ? 330 : 460, flowerGeo(), fm, () => { fi = Math.floor(rnd() * fb.length); const b = fb[fi], a = rnd() * TAU, r = Math.sqrt(rnd()) * 1.5; return [b[0] + Math.cos(a) * r, b[1] + Math.sin(a) * r, .8 + rnd() * .6]; }, () => fc[(fi + (rnd() < .2 ? 1 : 0)) % 5]);
  // broad-leaved plants and little mushrooms in the grass
  const leafy = new THREE.Group(); for (let k = 0; k < 8; k++){ const a = k / 8 * TAU, q = k % 2; part(leafy, GEO.ico, q ? 0x5aa83e : 0x86cf52, Math.cos(a) * (q ? .2 : .13), q ? .1 : .2, Math.sin(a) * (q ? .2 : .13), .17, .035, .075, 0, -a, q ? .35 : .8); }
  fill(touch ? 60 : 90, bakeGeo(leafy.children), fm, () => { const p = rnd() < .6 ? inBlob() : near(); p[2] = .8 + rnd() * .6; return p; }, k => gc[k % 3]);
  const mush = new THREE.Group(); for (const [x, z, s] of [[0, 0, 1], [.14, .07, .7], [-.07, .13, .55]]){ part(mush, GEO.cyl6, 0xfff3dc, x, .07 * s, z, .035 * s, .14 * s, .035 * s); part(mush, GEO.cone5, 0xf0584a, x, .17 * s, z, .1 * s, .1 * s, .1 * s); part(mush, GEO.ico, 0xffffff, x + .03 * s, .19 * s, z + .045 * s, .018 * s, .014 * s, .018 * s); }
  fill(11, bakeGeo(mush.children), mat(0xffffff).clone(), () => { const p = near(); p[2] = 1.2 + rnd() * .5; return p; }, () => 0xffffff).material.vertexColors = true;
  // flat stones trodden into the paths
  const sl = new THREE.InstancedMesh(GEO.cyl6, mat(0xffffff, .95), 190); let sn = 0; for (let t = 0; t < 4000 && sn < 190; t++){ const p = near(), q = pathAt(p[0], p[1]); if (q < .8 || !clear(p[0], p[1], -.4)) continue; const s = .1 + rnd() * rnd() * .26; o.position.set(p[0], .012, p[1]); o.scale.set(s * (1 + rnd() * .5), .03, s); o.rotation.set(0, rnd() * 6, 0); o.updateMatrix(); sl.setMatrixAt(sn, o.matrix); sl.setColorAt(sn++, col.set([0xd9b98c, 0xcfae80, 0xe6cda4, 0xc9b79c][sn % 4])); } sl.count = sn; sl.receiveShadow = true; scene.add(sl);
  // stones
  const st = new THREE.InstancedMesh(GEO.ico, mat(0xc3c4ba, .95), 46); for (let k = 0, t = 0; t < 900 && k < 46; t++){ const p = near(), q = pathAt(p[0], p[1]); if (!clear(p[0], p[1]) || q < .16 || q > .5){ if (t > 880) break; continue; } const s = .09 + rnd() * .13; o.position.set(p[0], s * .3, p[1]); o.scale.set(s * 1.2, s * .75, s); o.rotation.set(rnd(), rnd() * 6, 0); o.updateMatrix(); st.setMatrixAt(k++, o.matrix); st.count = k; } st.castShadow = st.receiveShadow = true; scene.add(st);
  // trees and bushes all the way round, just past the outer fence; low ones on the camera's side so nothing hides the player
  const geos = [treeGeo('round'), treeGeo('pine')], tm = treeMat(), greens = [[0x74bd45, 0x5fae42, 0x8bcb4e, 0xa4d452, 0xf0b85a], [0x4fa24a, 0x5cb052, 0x45953f]];
  const side = (n, spot, low) => { const lists = [[], []]; for (let k = 0; k < n; k++){ const p = spot(k / n); if (pathAt(p[0], p[1]) > .02) continue; lists[!low && rnd() < .3 ? 1 : 0].push(p); }
    lists.forEach((L, v) => { if (!L.length) return; const I = new THREE.InstancedMesh(geos[v], tm, L.length); L.forEach((p, k) => { const s = p[2]; o.position.set(p[0], low ? -.95 * s : 0, p[1]); o.rotation.set(0, rnd() * TAU, 0); o.scale.set(s * (.9 + rnd() * .25), s * (.9 + rnd() * .3), s); o.updateMatrix(); I.setMatrixAt(k, o.matrix); const g = greens[v]; I.setColorAt(k, col.set(v || rnd() > .07 ? g[Math.floor(rnd() * (v ? 3 : 4))] : g[4])); }); I.castShadow = true; I.receiveShadow = true; I.computeBoundingSphere(); scene.add(I); }); };
  const far = (n, x0, x1, z0, z1, s0 = 1, s1 = 1.7) => side(n, t => [x0 + (x1 - x0) * (t + rnd() * .02), z0 + (z1 - z0) * rnd(), s0 + rnd() * (s1 - s0)]);
  far(20, -26, 6, -20.4, -18.9); far(20, 6, 36, -20.4, -18.9); far(34, -34, 42, -27, -22, 1.4, 2.2); far(30, -40, 48, -36, -28, 1.7, 2.6);
  side(17, t => [-25.2 - rnd() * 1.6, -19 + 38 * t, 1 + rnd() * .6]); side(24, t => [-29 - rnd() * 9, -20 + 40 * t, 1.3 + rnd() * .9]);
  side(17, t => [34.4 + rnd() * 1.6, -19 + 38 * t, 1 + rnd() * .6]); side(24, t => [38.5 + rnd() * 9, -20 + 40 * t, 1.3 + rnd() * .9]);
  side(44, t => [-25 + 60 * t, 18.2 + rnd() * 1.2, .62 + rnd() * .3], true); side(40, t => [-28 + 66 * t, 22.5 + rnd() * 4, .8 + rnd() * .5], true);
  // a few butterflies over the flowers
  const wing = new THREE.CircleGeometry(.11, 7).rotateX(-Math.PI / 2).translate(0, 0, .1), B = new THREE.InstancedMesh(wing, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 14); B.frustumCulled = false; scene.add(B); const q = new THREE.Object3D(); q.rotation.order = 'YXZ';
  for (let k = 0; k < 14; k++) B.setColorAt(k, col.set([0xffffff, 0xffd84d, 0xff9dc0, 0x8fc8ff][(k >> 1) % 4]));
  const tick = t => { for (let k = 0; k < 7; k++){ const b = fb[k * 2], u = t * .5 + k * 9, x = b[0] + Math.sin(u) * 1.8 + Math.sin(u * 2.3) * .5, z = b[1] + Math.cos(u * .8) * 1.6, a = Math.atan2(Math.sin(u * .8) * 1.28, Math.cos(u) * 1.8); for (const s of [0, 1]){ q.position.set(x, .9 + Math.sin(u * 3.1) * .22, z); q.rotation.set((s ? 1 : -1) * 0 - Math.abs(Math.sin(t * 13 + k)) * 1.1, a + s * Math.PI, 0); q.updateMatrix(); B.setMatrixAt(k * 2 + s, q.matrix); } } B.instanceMatrix.needsUpdate = true; };
  // the outer fence, open where the path comes in and where the truck drives out
  const f = new THREE.Group(), rail = (x0, z0, x1, z1) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 2), a = Math.atan2(-(z1 - z0), x1 - x0); for (let k = 0; k <= n; k++){ const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n; part(f, GEO.box, 0xb98452, x, .48, z, .17, .98, .17, 0, a, 0); if (k < n) for (const y of [.42, .76]) part(f, GEO.box, 0xd6a36c, x + (x1 - x0) / n / 2, y, z + (z1 - z0) / n / 2, 2, .11, .07, 0, a, 0); } };
  rail(-23.4, -17.4, 32.6, -17.4); rail(-23.4, -17.4, -23.4, 2.2); rail(-23.4, 6.6, -23.4, 16.9); rail(32.6, -17.4, 32.6, 13); rail(-23.4, 16.9, 32.6, 16.9); bake(f); scene.add(f); tick.thin = k => { for (const I of plants) I.count = Math.round(I.userData.full * k); }; return tick;
}

/* ================= Water ================= */
export function water(rx, rz){
  const m = new THREE.ShaderMaterial({ uniforms: { uT: wind, uR: { value: new THREE.Vector2(rx, rz) } },
    vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 p; uniform float uT; uniform vec2 uR;
      float cell(vec2 q){ vec2 i = floor(q), f = fract(q); float a = 9., b = 9.; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++){ vec2 g = vec2(float(x), float(y)), h = fract(sin(vec2(dot(i + g, vec2(127.1, 311.7)), dot(i + g, vec2(269.5, 183.3)))) * 43758.5); float d = length(g + .5 + .36 * sin(uT * .8 + 6.28 * h) - f); if (d < a){ b = a; a = d; } else if (d < b) b = d; } return b - a; }
      void main(){ float r = length(p / uR), wob = .012 * sin(atan(p.y, p.x) * 9. + uT * 1.4);
        vec3 c = mix(vec3(.055, .40, .68), vec3(.16, .66, .82), smoothstep(.25, .95, r));
        c = mix(c, vec3(.55, .89, .96), .5 * (1. - smoothstep(.02, .1, cell(p * .95 + vec2(uT * .09, uT * .05)))));
        c = mix(c, vec3(.93, 1., 1.), smoothstep(.925, .945, r + wob)); c = mix(c, vec3(.75, .96, .98), .7 * (smoothstep(.845, .86, r + wob * 1.8) - smoothstep(.87, .885, r + wob * 1.8)));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }` });
  const s = new THREE.Mesh(new THREE.CircleGeometry(1, 56).rotateX(-Math.PI / 2).scale(rx, 1, rz), m); return s;
}

/* ================= Building parts ================= */
const WOOD = 0xb07a45, WOOD2 = 0xc48d55, DARK = 0x7d5230, CREAM = 0xfff3dc;
// walls with upright boards; the gable is filled in under the roof
function house(g, c, x, z, w, h, d, up, stone = 0xb9b2a4){
  part(g, GEO.box, stone, x, .12, z, w + .16, .24, d + .16); part(g, GEO.box, shade(c, .92), x, h / 2 + .1, z, w, h, d);
  const n = Math.round(w / .34), nd = Math.round(d / .34);
  for (let k = 0; k < n; k++) part(g, GEO.box, shade(c, .96 + (k * 7 % 3) * .05), x - w / 2 + (k + .5) * w / n, h / 2 + .14, z + d / 2 + .012, w / n - .03, h - .1, .07);
  for (const s of [-1, 1]) for (let k = 0; k < nd; k++) part(g, GEO.box, shade(c, .94 + (k * 5 % 3) * .05), x + s * (w / 2 + .012), h / 2 + .14, z - d / 2 + (k + .5) * d / nd, .07, h - .1, d / nd - .03);
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++){ const t = (k + .5) / 6; part(g, GEO.box, shade(c, .95 + (k % 2) * .06), x + s * (w / 2 - .06), h + up * t * .96, z, .14, up / 6 + .01, d * (1 - t) * .98); }
  for (const s of [-1, 1]) for (const q of [-1, 1]) part(g, GEO.box, CREAM, x + s * w / 2, h / 2 + .14, z + q * d / 2, .15, h, .15);
}
// a roof with rows of shingles, white edges and a ridge along x
function roof(g, c, x, y, z, w, d, up, rows = 5){
  const a = Math.atan2(up, d / 2), len = Math.hypot(up, d / 2), n = Math.max(3, Math.round(w / .42));
  for (const s of [-1, 1]) for (let r = 0; r < rows; r++){ const t = (r + .5) / rows, off = r % 2 ? .5 : 0;
    for (let k = 0; k < n + (r % 2); k++){ let a0 = (k - off) / n, a1 = (k + 1 - off) / n; a0 = Math.max(0, a0); a1 = Math.min(1, a1); if (a1 - a0 < .01) continue;
      part(g, GEO.box, shade(c, [.93, 1.04, 1, 1.1, .97][(k * 3 + r * 2 + (s > 0 ? 1 : 0)) % 5]), x - w / 2 + (a0 + a1) / 2 * w, y + up * (1 - t) + .05, z + s * t * d / 2, (a1 - a0) * w - .015, .1, len / rows * 1.22, s * (a - .09), 0, 0); } }
  for (const e of [-1, 1]) for (const s of [-1, 1]) part(g, GEO.box, CREAM, x + e * (w / 2 + .02), y + up / 2 + .02, z + s * d / 4, .1, .2, len + .06, s * a, 0, 0);
  part(g, GEO.box, shade(c, .8), x, y + up + .12, z, w + .06, .13, .24);
}
function windowAt(g, x, y, z, w, h, box){
  part(g, GEO.box, CREAM, x, y, z, w + .2, h + .2, .08); part(g, GEO.box, 0x9fdcf2, x, y, z + .03, w, h, .06, 0, 0, 0, { rough: .2 }); part(g, GEO.box, 0xe4f8ff, x - w * .2, y + h * .16, z + .062, w * .16, h * .42, .012, 0, 0, -.5);
  part(g, GEO.box, CREAM, x, y, z + .055, .05, h, .05); part(g, GEO.box, CREAM, x, y, z + .055, w, .05, .05);
  if (box){ part(g, GEO.box, WOOD, x, y - h / 2 - .16, z + .14, w + .22, .17, .22); for (let k = 0; k < 5; k++){ part(g, GEO.blob, 0x62ab3f, x + (k - 2) * w * .24, y - h / 2 - .04, z + .15, .1, .08, .1); part(g, GEO.blob, [0xff7f9c, 0xffd85a, 0xffffff][k % 3], x + (k - 2) * w * .24, y - h / 2 + .03, z + .18, .062, .05, .062); } }
}
export function crate(g, x, z, w, d, h = .26, straw = true){   // open crate whose top stays level with the goods in it
  part(g, GEO.box, straw ? 0xf0cd74 : 0x9a6a3a, x, h / 2 - .02, z, w - .08, h, d - .08); for (const s of [-1, 1]){ for (const y of [.09, h - .02]){ part(g, GEO.box, y < .1 ? WOOD : WOOD2, x, y, z + s * d / 2, w + .06, .13, .07); part(g, GEO.box, y < .1 ? WOOD : WOOD2, x + s * w / 2, y, z, .07, .13, d); } for (const q of [-1, 1]) part(g, GEO.box, DARK, x + s * w / 2, h / 2 + .02, z + q * d / 2, .11, h + .12, .11); }
}
function pickets(g, x0, z0, x1, z1){
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / .3), a = Math.atan2(-(z1 - z0), x1 - x0);
  for (let k = 0; k <= n; k++){ const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n; part(g, GEO.box, CREAM, x, .33, z, .13, .64, .055, 0, a, 0); part(g, GEO.cone5, CREAM, x, .69, z, .075, .12, .04, 0, a, 0); }
  for (const y of [.24, .48]) part(g, GEO.box, 0xeadbbf, (x0 + x1) / 2, y, (z0 + z1) / 2, L, .06, .045, 0, a, 0);
}
export const ART = {
  coop(g, tray, worn){
    if (worn){ dirt(g, 1.5, 0, 3.9, 3.7); dirt(g, 1.2, 2.55, 4.1, 2.6); }
    contact(g, -1.2, 0, 3.4, 3.9); house(g, 0xe0503f, -1.2, 0, 2, 1.45, 2.3, .78); roof(g, 0x55718a, -1.2, 1.48, 0, 2.5, 2.9, .92);
    windowAt(g, -1.2, .92, 1.17, .62, .5, true); part(g, GEO.box, CREAM, -.17, .62, 0, .08, 1, .82); part(g, GEO.box, 0x4a2f1c, -.14, .55, 0, .07, .8, .6); part(g, GEO.box, WOOD, .22, .17, 0, .85, .06, .55, 0, 0, -.32); for (let k = 0; k < 4; k++) part(g, GEO.box, DARK, k * .2 - .06, .28 - k * .066, 0, .05, .05, .53, 0, 0, -.32);
    part(g, GEO.cyl6, 0x5b6470, -1.2, 2.75, 0, .025, .6, .025); part(g, GEO.box, 0x5b6470, -1.2, 2.88, 0, .5, .035, .035); part(g, GEO.sph, 0xffc93a, -1.2, 3.12, 0, .13, .1, .06); part(g, GEO.sph, 0xffc93a, -1.08, 3.22, 0, .07, .07, .05); part(g, GEO.cone5, 0xffc93a, -1.35, 3.18, 0, .07, .18, .04, 0, 0, .8);
    pickets(g, .05, -1.4, 2.8, -1.4); pickets(g, .05, 1.4, 2.8, 1.4); pickets(g, 2.8, -1.4, 2.8, 1.4);
    for (const [x, z] of [[2.8, -1.4], [2.8, 1.4]]){ part(g, GEO.box, CREAM, x, .42, z, .17, .84, .17); part(g, GEO.sph, 0xffc93a, x, .9, z, .1, .1, .1); }
    part(g, GEO.cyl, 0x9aa6b2, 2.2, .07, -.9, .34, .12, .22); part(g, GEO.cyl, 0xe9c25e, 2.2, .12, -.9, .29, .04, .17); part(g, GEO.cyl, 0xefc95f, 2.95, .33, 2.35, .32, .62, .32, Math.PI / 2, 0, .4); part(g, GEO.cyl, 0xd9a93a, 2.95, .33, 2.35, .33, .08, .33, Math.PI / 2, 0, .4);
    crate(tray, 0, 0, 1.66, 1.04); contact(tray, 0, 0, 2.3, 1.7);
  },
  // better feed: sacks of corn and a full trough; then a feed silo behind every coop
  feed1(g){ for (const [x, z, r] of [[-.15, 2.35, .2], [-.5, 2.1, -.3]]){ part(g, GEO.cap, 0xe8cfa0, x, .26, z, .2, .2, .16, 0, r, .08); part(g, GEO.sph, 0xffcf3a, x, .5, z, .14, .07, .12); } part(g, GEO.box, WOOD, 1.5, .14, -1.08, 1.5, .2, .34); part(g, GEO.box, 0xffcf3a, 1.5, .22, -1.08, 1.38, .08, .24); },
  feed2(g){ const c = 0xdfe7ee; for (let k = 0; k < 5; k++) part(g, GEO.cyl, k % 2 ? c : 0xcbd6e0, -1.2, .45 + k * .62, -1.8, .46, .62, .46); part(g, GEO.cone, 0xe0503f, -1.2, 3.52, -1.8, .56, .55, .56); part(g, GEO.sph, 0xffc93a, -1.2, 3.84, -1.8, .1, .1, .1); part(g, GEO.cyl, 0xffc93a, -1.2, 3.1, -1.8, .475, .12, .475); },
  // the market grows with its level: flags, a sign, a golden trim, a star
  market(g, n){
    if (n > 0) for (const x of [-1.5, 1.5]){ part(g, GEO.cyl6, DARK, x, 3.05, -1.05, .035, 1, .035); part(g, GEO.cone5, 0xffc93a, x + .3, 3.38, -1.05, .17, .6, .03, 0, 0, -Math.PI / 2); part(g, GEO.sph, 0xffc93a, x, 3.58, -1.05, .07, .07, .07); }
    if (n > 1){ part(g, GEO.cyl, WOOD, 0, 3.1, -.85, .58, .12, .58, Math.PI / 2 - .35, 0, 0); part(g, GEO.cyl, 0xfff3dc, 0, 3.12, -.8, .48, .12, .48, Math.PI / 2 - .35, 0, 0); part(g, GEO.sph, 0xffcf3a, 0, 3.12, -.72, .2, .26, .1, -.35, 0, 0); }
    if (n > 2){ part(g, GEO.box, 0xffc93a, 0, 2.76, -1.25, 3.3, .1, .14); for (const x of [-1.62, 1.62]) part(g, GEO.box, 0xffc93a, x, 2.52, -.42, .08, .1, 1.78, .3, 0, 0); }
    if (n > 3) for (let k = 0; k < 5; k++){ const a = k / 5 * TAU + Math.PI / 2; part(g, GEO.cone5, 0xffd94a, Math.cos(a) * .25, 3.95 + Math.sin(a) * .25, -1, .15, .42, .07, 0, 0, a - Math.PI / 2); }
  },
  stall(g){
    contact(g, 0, -.55, 3.9, 2.2); part(g, GEO.box, WOOD, 0, .47, -.6, 2.7, .9, .95); for (let k = 0; k < 9; k++) part(g, GEO.box, shade(WOOD2, .94 + (k * 5 % 3) * .06), -1.22 + k * .305, .45, -.11, .285, .86, .07);
    part(g, GEO.box, 0xe2b273, 0, .95, -.55, 3, .11, 1.18); for (const s of [-1, 1]) for (const q of [-1.05, .05]) part(g, GEO.box, DARK, s * 1.35, q > 0 ? 1.15 : 1.35, -.5 + q * .7 - .15, .12, q > 0 ? 2.2 : 2.65, .12);
    // striped awning with a scalloped front
    for (let k = 0; k < 8; k++){ const c = k % 2 ? 0xffffff : 0xf04a3e, x = -1.4 + k * .4; part(g, GEO.box, c, x, 2.5, -.42, .405, .09, 1.75, .3, 0, 0); part(g, GEO.cyl, c, x, 2.2, .44, .2, .08, .2, Math.PI / 2, 0, 0); part(g, GEO.box, c, x, 2.27, .44, .4, .16, .08); }
    for (const [x, c] of [[-1.12, 0xf04a3e], [1.12, 0xffb02e]]){ part(g, GEO.box, WOOD, x, 1.07, -.22, .62, .16, .46); for (let k = 0; k < 6; k++) part(g, GEO.sph, c, x + (k % 3 - 1) * .18, 1.19, -.32 + Math.floor(k / 3) * .2, .1, .1, .1); }
    for (const s of [-1, 1]){ part(g, GEO.cyl6, DARK, s * 1.35, 2.02, .22, .02, .24, .02); part(g, GEO.sph, 0xffe59a, s * 1.35, 1.84, .22, .1, .12, .1); }
  },
  bakery(g){
    dirt(g, -2.7, .5, 3.6, 4.6); dirt(g, 2.8, 1.5, 3.6, 2.9); dirt(g, 0, 1.3, 3, 2.4);
    contact(g, 0, -.9, 5.4, 4.4); house(g, 0xffe6b8, 0, -1, 4, 2.15, 2.9, 1.1, 0xc79a78); roof(g, 0xe0694a, 0, 2.2, -1, 4.6, 3.6, 1.25, 6);
    part(g, GEO.box, 0xc0705a, 1.35, 3.35, -1.5, .6, 1.5, .6); part(g, GEO.box, 0xe2937a, 1.35, 4.12, -1.5, .74, .16, .74); for (let k = 0; k < 4; k++) part(g, GEO.box, 0xa75a47, 1.35 + (k % 2 ? .1 : -.12), 2.95 + k * .28, -1.19, .22, .1, .04);
    part(g, GEO.box, CREAM, 0, .82, .47, 1.12, 1.7, .1); part(g, GEO.box, 0x8d5330, 0, .8, .5, .9, 1.54, .1); part(g, GEO.box, 0x9fdcf2, 0, 1.18, .55, .56, .42, .05, 0, 0, 0, { rough: .2 }); part(g, GEO.sph, 0xffc93a, .3, .78, .58, .055, .055, .055); part(g, GEO.box, 0xb9b2a4, 0, .08, .75, 1.3, .16, .55);
    for (const s of [-1, 1]){ windowAt(g, s * 1.35, 1.08, .47, .85, .68, true); for (let k = 0; k < 5; k++) part(g, GEO.box, k % 2 ? 0xffffff : 0xf58fae, s * 1.35 - .46 + k * .23, 1.62, .7, .23, .06, .55, .45, 0, 0); }
    crate(g, -2.6, 1.4, 1.3, 1, .42); crate(g, -2.6, -.6, 1.3, 1, .42, false); part(g, GEO.box, 0xe2b273, 2.7, .2, 1.4, 1.36, .42, 1.06); part(g, GEO.box, 0xffffff, 2.7, .4, 1.4, 1.42, .05, 1.12); for (let k = 0; k < 6; k++) part(g, GEO.cyl, k % 2 ? 0xffffff : 0xf58fae, 2.15 + k * .22, .34, 1.95, .11, .04, .11, Math.PI / 2, 0, 0);
    for (const x of [-2.6, 2.7]) contact(g, x, x < 0 ? .4 : 1.4, 2.1, x < 0 ? 3.7 : 1.8);
  },
  press(g){
    dirt(g, 0, .7, 6.6, 3.4);
    contact(g, 0, .1, 5.2, 2.6); for (let k = 0; k < 16; k++){ const a = k / 16 * TAU; part(g, GEO.box, shade(WOOD2, .92 + (k % 3) * .07), Math.cos(a) * .76, .62, Math.sin(a) * .76, .13, 1.16, .3, 0, -a, 0); } part(g, GEO.cyl, 0xe9a03c, 0, .56, 0, .72, 1.1, .72); for (const y of [.26, .98]) part(g, GEO.cyl, 0x69737e, 0, y, 0, .86, .1, .86); part(g, GEO.cyl, 0xffbe55, 0, 1.02, 0, .7, .1, .7);
    part(g, GEO.box, DARK, 0, 1.95, 0, 2.05, .2, .26); for (const k of [-.98, .98]){ part(g, GEO.box, WOOD, k, .97, 0, .18, 1.95, .24); part(g, GEO.box, DARK, k, .08, 0, .3, .16, .7); } part(g, GEO.cyl6, 0x69737e, 0, .3, .95, .06, .3, .06, Math.PI / 2, 0, 0);
    crate(g, -1.7, .2, 1.2, 1, .42, false); part(g, GEO.box, 0xe2b273, 1.7, .2, .2, 1.24, .42, 1.04); part(g, GEO.box, 0xffffff, 1.7, .4, .2, 1.3, .05, 1.1);
  },
  barn(g, tray){
    dirt(g, 3.3, -.3, 5.4, 3.7); dirt(g, 1.4, 2.3, 4, 2.6);
    contact(g, -1, -.6, 4.2, 4); house(g, 0x5b9fd4, -1, -.6, 2.8, 1.85, 2.5, .95); roof(g, 0x8a5f49, -1, 1.88, -.6, 3.4, 3.2, 1.12, 6);
    part(g, GEO.box, CREAM, -1, .82, .7, 1.5, 1.62, .08); for (const s of [-1, 1]){ part(g, GEO.box, 0x4684b8, -1 + s * .35, .8, .73, .62, 1.46, .08); part(g, GEO.box, CREAM, -1 + s * .35, .8, .78, .09, 1.5, .04, 0, 0, s * .4); } part(g, GEO.box, 0xb9b2a4, -1, .06, 1, 1.6, .12, .5);
    pickets(g, .8, -1.8, 5.6, -1.8); pickets(g, 5.6, -1.8, 5.6, 1.2); part(g, GEO.box, CREAM, 5.6, .45, 1.2, .17, .9, .17); part(g, GEO.sph, 0xffc93a, 5.6, .95, 1.2, .1, .1, .1);
    part(g, GEO.box, 0xefc95f, 5, .28, -1.3, .8, .54, .55, 0, .2, 0); part(g, GEO.box, 0xefc95f, 4.95, .74, -1.35, .7, .42, .5, 0, -.15, 0); part(g, GEO.box, 0x93a0ac, 1.35, .18, -1.45, .9, .34, .42); part(g, GEO.box, 0x6fc6ea, 1.35, .33, -1.45, .8, .06, .32, 0, 0, 0, { rough: .2 });
    crate(tray, 0, 0, 1.66, 1.04); contact(tray, 0, 0, 2.3, 1.7);
  },
  truck(g){
    contact(g, 0, 0, 4.2, 2.3); const B = 0x3f9ff0, D = 0x2a7cc8;
    part(g, GEO.box, B, 1.12, .66, 0, 1.2, .56, 1.32); part(g, GEO.box, B, .92, 1.16, 0, .74, .62, 1.24); part(g, GEO.box, shade(B, 1.25), .92, 1.5, 0, .82, .1, 1.32); part(g, GEO.box, 0xbfe8f8, 1.27, 1.17, 0, .08, .42, 1.04, 0, 0, .12, { rough: .2 }); for (const k of [-1, 1]) part(g, GEO.box, 0xbfe8f8, .93, 1.18, k * .61, .5, .4, .06, 0, 0, 0, { rough: .2 });
    part(g, GEO.box, 0xe8edf2, 1.74, .46, 0, .12, .2, 1.4); for (const k of [-1, 1]){ part(g, GEO.sph, 0xfff2b8, 1.72, .74, k * .45, .07, .13, .13); part(g, GEO.box, D, 1.12, .52, k * .67, .9, .1, .1); } part(g, GEO.box, 0x4d5661, 0, .4, 0, 3.1, .14, .9);
    part(g, GEO.box, 0xd49a5c, -.5, .5, 0, 2.1, .12, 1.4); for (const k of [-1, 1]) for (const y of [.68, .9]) part(g, GEO.box, y < .8 ? WOOD : WOOD2, -.5, y, k * .7, 2.15, .18, .08); for (const y of [.68, .9]) part(g, GEO.box, y < .8 ? WOOD : WOOD2, -1.54, y, 0, .08, .18, 1.42); for (const x of [-1.5, .5]) for (const k of [-1, 1]) part(g, GEO.box, DARK, x, .8, k * .72, .1, .56, .1);
    for (const [x, z] of [[1.1, .64], [1.1, -.64], [-.95, .64], [-.95, -.64]]){ part(g, GEO.cyl, 0x38343a, x, .27, z, .27, .22, .27, Math.PI / 2, 0, 0); part(g, GEO.cyl, 0xf2efe6, x, .27, z + Math.sign(z) * .1, .13, .06, .13, Math.PI / 2, 0, 0); }
  },
  nest(g){ contact(g, 0, 0, 1.7, 1.6); part(g, GEO.cyl, WOOD, 0, .1, 0, .5, .2, .5); for (let k = 0; k < 22; k++){ const a = k / 22 * TAU * 2.02; part(g, GEO.box, [0xe8c165, 0xf3d689, 0xd2a548][k % 3], Math.cos(a) * .46, .2 + (k % 4) * .05, Math.sin(a) * .46, .5, .07, .07, 0, -a + 1.4 + (k % 3) * .15, (k % 5 - 2) * .1); } },
  pond(g, d){
    const sand = new THREE.Mesh(new THREE.CircleGeometry(1, 56).rotateX(-Math.PI / 2).scale(4.75, 1, 3.95), mat(0xf0d9a4, 1)); sand.position.y = .024; sand.receiveShadow = true; g.add(sand); const w = water(4.25, 3.45); w.position.y = .06; g.add(w);
    for (let k = 0; k < 6; k++) part(d, GEO.box, shade(WOOD2, .95 + (k % 3) * .07), -5.1 + k * .38, .2, 0, .345, .1, 1.5); for (const [x, z] of [[-5.1, .7], [-5.1, -.7], [-3.2, .7], [-3.2, -.7]]){ part(d, GEO.cyl6, DARK, x, .28, z, .09, .7, .09); part(d, GEO.sph, 0xf3e6cc, x, .64, z, .1, .06, .1); }
    for (const [x, z, r] of [[1.6, 1.8, .42], [2.4, .9, .3], [.2, -2.2, .38], [-1.2, 2.3, .33]]){ part(d, GEO.cyl, 0x55b04a, x, .1, z, r, .035, r); part(d, GEO.cyl, 0x7fcf5e, x, .115, z, r * .78, .025, r * .78); } for (const [px, pz] of [[1.6, 1.8], [.2, -2.2]]) for (let k = 0; k < 6; k++){ const a = k / 6 * TAU; part(d, GEO.sph, k % 2 ? 0xffc2da : 0xff9fc6, px + Math.cos(a) * .1, .2, pz + Math.sin(a) * .1, .09, .05, .055, 0, -a, .6); }
    for (let k = 0; k < 13; k++){ const a = .55 + k * .17, q = 1 + (k % 3) * .035, x = Math.cos(a) * 4.3 * q, z = -Math.sin(a) * 3.55 * q, h = .9 + (k % 4) * .16; part(d, GEO.cone5, 0x6bb044, x, h / 2, z, .05, h, .05, (k % 3 - 1) * .1, 0, (k % 2 ? .08 : -.08)); if (k % 2) part(d, GEO.cap, 0x8a5a34, x, h + .04, z, .055, .14, .055); }
    for (const [x, z, r] of [[-1.5, -3.7, .35], [-2.1, -3.45, .22], [2.6, -3.2, .45], [4.5, .5, .4], [4.35, 1.2, .24], [3.2, 2.9, .3]]) part(d, GEO.blob, 0xb4b8b4, x, r * .3, z, r * 1.15, r * .72, r);
  },
};

/* ================= Animals and crops ================= */
export function chicken(color = 0xfffaf0, wing = 0xf0e4cd){
  const g = new THREE.Group(), O = 0xffa726;
  part(g, GEO.sph, color, 0, .4, 0, .36, .31, .29); part(g, GEO.sph, color, .16, .52, 0, .24, .29, .225, 0, 0, -.35); part(g, GEO.sph, color, .27, .76, 0, .195, .195, .185);
  for (const [x, y, r] of [[.17, .945, .062], [.27, .975, .078], [.365, .935, .06]]) part(g, GEO.sph, 0xf0443a, x, y, 0, r, r * 1.15, .04);
  part(g, GEO.cone5, O, .5, .75, 0, .062, .16, .062, 0, 0, -Math.PI / 2); part(g, GEO.sph, 0xf0443a, .43, .655, 0, .04, .065, .035);
  for (const s of [-1, 1]){ part(g, GEO.sph, 0x2a1a14, .395, .8, s * .115, .032, .042, .026, 0, 0, 0, { cast: false }); part(g, GEO.sph, 0xffffff, .418, .815, s * .127, .011, .013, .01, 0, 0, 0, { cast: false }); part(g, GEO.sph, wing, -.06, .42, s * .265, .22, .16, .065, s * .12, 0, .28); part(g, GEO.sph, wing, -.2, .4, s * .245, .13, .09, .05, s * .12, 0, .5); }
  for (const [z, r, h] of [[0, .95, .2], [.09, .75, .17], [-.09, .75, .17]]) part(g, GEO.sph, z ? wing : color, -.35, .56, z, .085, h, .06, z * 2, 0, r);
  const legs = [-1, 1].map(s => { const l = new THREE.Group(); l.position.set(0, .16, s * .11); part(l, GEO.cyl6, O, 0, -.07, 0, .022, .17, .022); part(l, GEO.sph, O, .045, -.145, 0, .08, .02, .055); bake(l, [], 0); g.add(l); return l; });
  const body = bake(g, [], .55); g.userData.walk = t => { legs[0].rotation.z = Math.sin(t * 14) * .6; legs[1].rotation.z = -Math.sin(t * 14) * .6; body.position.y = Math.abs(Math.sin(t * 14)) * .03; body.rotation.z = Math.sin(t * 14) * .035; };
  return g;
}
export function cow(brown){
  const g = new THREE.Group(), c = brown ? 0xc98650 : 0xfffaf0, spot = brown ? 0xfff3df : 0x4a3f3d, pink = 0xffbcb4;
  part(g, GEO.cap, c, 0, .74, 0, .33, .56, .33, 0, 0, Math.PI / 2); part(g, GEO.sph, spot, -.24, .9, .13, .25, .19, .22); part(g, GEO.sph, spot, .22, .82, -.17, .21, .22, .18); part(g, GEO.sph, spot, .16, .74, .26, .15, .15, .09); part(g, GEO.sph, pink, -.18, .47, 0, .15, .11, .14);
  part(g, GEO.sph, c, .78, 1.05, 0, .25, .25, .235); part(g, GEO.sph, pink, .97, .94, 0, .16, .135, .19); part(g, GEO.sph, spot, .76, 1.17, .1, .15, .14, .12);
  for (const s of [-1, 1]){ part(g, GEO.sph, 0x2a1a14, .975, 1.11, s * .115, .028, .042, .026, 0, 0, 0, { cast: false }); part(g, GEO.sph, 0xffffff, .998, 1.125, s * .122, .01, .013, .01, 0, 0, 0, { cast: false }); part(g, GEO.sph, 0xd98f8a, 1.115, .955, s * .07, .02, .028, .022); part(g, GEO.sph, c, .7, 1.13, s * .27, .06, .055, .13, s * -.2, 0, 0); part(g, GEO.cone5, 0xf0dfbd, .74, 1.33, s * .13, .042, .16, .042, s * .25, 0, 0); }
  part(g, GEO.cyl6, c, -.66, .72, 0, .025, .42, .025, 0, 0, -.18); part(g, GEO.sph, spot, -.7, .5, 0, .055, .09, .055); part(g, GEO.cyl, 0xe8453a, .57, .93, 0, .235, .055, .235, 0, 0, -1); part(g, GEO.sph, 0xffc93a, .73, .75, 0, .06, .07, .06);
  const legs = [[.36, .17], [.36, -.17], [-.36, .17], [-.36, -.17]].map(([x, z]) => { const l = new THREE.Group(); l.position.set(x, .5, z); part(l, GEO.cyl6, c, 0, -.2, 0, .085, .4, .085); part(l, GEO.cyl6, 0x5a4a44, 0, -.45, 0, .092, .1, .092); bake(l, [], 0); g.add(l); return l; });
  bake(g, [], .6); g.userData.walk = t => legs.forEach((l, i) => { l.rotation.z = Math.sin(t * 6 + (i % 3 ? 3 : 0)) * .35; }); return g;
}
export function cropGeos(){   // three different clumps of wheat, shared by every tile
  return [0, 1, 2].map(() => { const g = new THREE.Group(); for (let k = 0; k < 20; k++){ const x = (k % 5 - 2) * .38 + (rnd() - .5) * .2, z = (Math.floor(k / 5) - 1.5) * .46 + (rnd() - .5) * .2, h = .66 + rnd() * .2, l = (rnd() - .5) * .22, q = (rnd() - .5) * .22;
      part(g, GEO.cone5, 0xd9b04a, x, h / 2, z, .034, h, .034, q, 0, l); part(g, GEO.blob, k % 3 ? 0xf6c84c : 0xffdb6e, x - l * h * .5, h + .04, z + q * h * .5, .082, .23, .082, q, 0, l); part(g, GEO.cone5, 0xb6b44a, x + .04, .2, z, .035, .38, .02, .3, k, -.4); } return bakeGeo(g.children, .5); });
}
export function sproutGeo(){   // the same tile while it grows back
  const g = new THREE.Group(); for (let k = 0; k < 16; k++){ const x = (k % 4 - 1.5) * .47 + (rnd() - .5) * .12, z = (Math.floor(k / 4) - 1.5) * .47, h = .52 + rnd() * .16; for (const q of [-1, 0, 1]) part(g, GEO.cone5, q ? 0x74c043 : 0x9bdc58, x + q * .08, h / 2, z, .085, h * (q ? .8 : 1.1), .05, 0, k, q * -.38); } return bakeGeo(g.children, .4);
}
export const cropMats = [sway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), .09), sway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8}), .09)];   // ripe, growing
export function soil(g){ part(g, GEO.box, 0x8f5d36, 0, .04, 0, 2.02, .12, 2.02, 0, 0, 0, { cast: false }); for (let k = 0; k < 4; k++) part(g, GEO.box, k % 2 ? 0xa56e42 : 0x9a653b, 0, .1, (k - 1.5) * .47, 1.94, .13, .3, 0, 0, 0, { cast: false }); const m = bake(g, [], 0); m.castShadow = false; return m; }
export function orchardTree(g, v){
  part(g, GEO.cyl6, 0x8a5a34, 0, .5, 0, .15, 1.05, .15); part(g, GEO.cone5, 0x7a4c2a, 0, .13, 0, .3, .34, .3); bake(g); contact(g, 0, 0, 2.4, 2.1); const l = new THREE.Group(), c = v ? 0x7cc74c : 0x62b545;
  for (const [x, y, z, r, k] of [[0, 1.5, 0, .82, .95], [.5, 1.3, .22, .52, .88], [-.52, 1.33, .15, .54, .9], [.05, 1.24, .5, .5, .96], [.08, 1.95, 0, .55, 1.12]]) part(l, GEO.ico1, shade(c, k), x, y, z, r, r * .84, r);
  const m = new THREE.Mesh(bakeGeo(l.children), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, transparent: true })); m.castShadow = m.receiveShadow = true; g.add(m); return m;
}
export function padTex(){   // the building spots: a dashed, rounded square
  const c = document.createElement('canvas'); c.width = c.height = 192; const x = c.getContext('2d'); x.fillStyle = 'rgba(255,255,255,.26)'; x.beginPath(); x.roundRect(14, 14, 164, 164, 40); x.fill();
  x.strokeStyle = '#fff'; x.lineWidth = 13; x.lineCap = 'round'; x.setLineDash([33, 27.5]); x.beginPath(); x.roundRect(14, 14, 164, 164, 40); x.stroke(); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
export function fillTex(){ const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.beginPath(); x.roundRect(4, 4, 120, 120, 30); x.fill(); return new THREE.CanvasTexture(c); }

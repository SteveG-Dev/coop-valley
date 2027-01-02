// The mood of the farm: a small tune of our own, birds and crickets, and light that drifts from day to evening and back.
import * as THREE from './three.module.min.js';

/* ================= Music: written for this game, played note by note ================= */
// chords as semitones above F; each bar has eight steps, _ is a rest
const _ = null, BARS = [
  [[0, 4, 7], [12, _, 9, _, 7, _, 9, _]], [[7, 11, 14], [7, _, _, 4, 2, _, _, _]], [[9, 12, 16], [9, _, 12, _, 9, _, 4, _]], [[5, 9, 12], [5, _, _, 7, 9, _, _, _]],
  [[0, 4, 7], [12, _, 9, _, 7, _, 9, 12]], [[7, 11, 14], [14, _, _, 11, 7, _, _, _]], [[5, 9, 12], [9, _, 5, _, 7, _, 5, _]], [[7, 11, 14], [7, _, _, _, _, _, _, _]],
  [[9, 12, 16], [4, _, 9, _, 12, _, 9, _]], [[4, 7, 11], [11, _, _, 7, 4, _, _, _]], [[5, 9, 12], [5, _, 9, _, 12, _, 9, _]], [[0, 4, 7], [7, _, _, 4, 0, _, _, _]],
  [[2, 5, 9], [5, _, 9, _, 14, _, 12, _]], [[0, 4, 7], [12, _, _, 9, 7, _, _, _]], [[5, 9, 12], [5, _, 7, _, 9, _, 5, _]], [[7, 11, 14], [4, _, _, 2, 0, _, _, _]],
];
const STEP = .31, F4 = 349.23, hz = s => F4 * Math.pow(2, s / 12);
export function createMusic(){
  let A = null, bus = null, next = 0, n = 0, bird = 3, noise = null, played = 0;
  function start(ctx, out){ if (A) return; A = ctx; bus = A.createGain(); bus.gain.value = .4; const soft = A.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 2600; bus.connect(soft).connect(out); next = A.currentTime + .6;
    noise = A.createBuffer(1, A.sampleRate * .2, A.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  function pluck(f, t, v, dur, type = 'triangle'){ const o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(bus); o.start(t); o.stop(t + dur + .02); played++; }
  function chirp(t, f, v){ const o = A.createOscillator(), g = A.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (Math.random() < .5 ? 1.35 : .75), t + .07); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + .09); o.connect(g).connect(bus); o.start(t); o.stop(t + .1); }
  return {
    start, get played(){ return played; },
    tick(dt, dusk, muted){
      if (!A || A.state !== 'running' || muted) { if (A) next = Math.max(next, A.currentTime + .2); return; }
      const now = A.currentTime; if (next < now) next = now + .05;
      // sixteen bars of tune, then four of plain farm sounds, so it never wears thin
      while (next < now + .3){ const bar = Math.floor(n / 8) % 20, s = n % 8; if (bar < 16){ const [c, m] = BARS[bar], round = Math.floor(n / 160) % 2;
          if (s === 0) pluck(hz(c[0] - 24), next, .11, 1.5, 'sine'); if (s === 4) pluck(hz(c[2] - 24), next, .07, 1.1, 'sine');
          pluck(hz(c[[0, 1, 2, 1, 0, 2, 1, 2][s]] - 12), next, .022, .5);
          if (m[s] != null && !(round && bar > 7 && bar < 12)){ pluck(hz(m[s]), next, .05, .85); pluck(hz(m[s]) * 2, next, .012, .5, 'sine'); } }
        next += STEP; n++; }
      bird -= dt; if (bird <= 0){ if (dusk > .55){ for (let k = 0; k < 5; k++) chirp(now + k * .09, 4300, .006); bird = 1.2 + Math.random() * 2; } else { const f = 2300 + Math.random() * 1300, c = 2 + Math.floor(Math.random() * 4); for (let k = 0; k < c; k++) chirp(now + k * .12, f * (1 + (k % 2) * .12), .013); bird = 3 + Math.random() * 6; } }
    },
    step(){ if (!A || A.state !== 'running') return; const s = A.createBufferSource(), g = A.createGain(), f = A.createBiquadFilter(), t = A.currentTime; s.buffer = noise; f.type = 'bandpass'; f.frequency.value = 500 + Math.random() * 250; g.gain.setValueAtTime(.055, t); g.gain.exponentialRampToValueAtTime(.0001, t + .07); s.connect(f).connect(g).connect(bus); s.start(t); s.stop(t + .08); },
  };
}

/* ================= Light: morning, noon, golden hour, dusk ================= */
const C = (...a) => a.map(h => new THREE.Color(h));
//            time  sun      strength sky      grass     glow  haze
const HOURS = [[0, 0xffe9c4, 2.5, 0xdcecff, 0x9fb268, 1.55, 0xbfe6f5], [.46, 0xffe9c4, 2.5, 0xdcecff, 0x9fb268, 1.55, 0xbfe6f5], [.62, 0xffd6a0, 2.55, 0xf6e6dc, 0xa6a262, 1.45, 0xffe2c0], [.74, 0xffbf9c, 2, 0xd6cbf2, 0x8b9478, 1.6, 0xf0cbd0],
  [.84, 0xcdd2ff, 1.5, 0xbcc6fa, 0x7d90a0, 1.9, 0xb9c3ee], [.93, 0xffd2b0, 1.9, 0xe4dcf6, 0x93a070, 1.5, 0xf6dccc], [1, 0xffe9c4, 2.5, 0xdcecff, 0x9fb268, 1.55, 0xbfe6f5]].map(h => ({ t: h[0], k: h[2], g: h[5], c: C(h[1], h[3], h[4], h[6]) }));
export const DAY_SECS = 330;
export function createLight(scene, sun, hemi){
  let dusk = 0; const fly = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.07), new THREE.MeshBasicMaterial({ color: 0xfff08a, transparent: true, opacity: 0, depthWrite: false }), 40), o = new THREE.Object3D(); fly.frustumCulled = false; fly.visible = false; scene.add(fly);
  // warm pools of light under lamps and in front of the buildings once it gets late
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x2 = cv.getContext('2d'), gr = x2.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#ffcf7a'); gr.addColorStop(.45, '#8a5f22'); gr.addColorStop(1, '#000'); x2.fillStyle = gr; x2.fillRect(0, 0, 64, 64); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tx, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }), 24); pool.frustumCulled = false; pool.visible = false; scene.add(pool);
  return { get dusk(){ return dusk; },
    spots(list){ list.slice(0, 24).forEach((p, i) => { o.rotation.set(0, 0, 0); o.position.set(p[0], .07, p[1]); o.scale.set(p[2], 1, p[2] * .85); o.updateMatrix(); pool.setMatrixAt(i, o.matrix); }); pool.count = Math.min(24, list.length); pool.instanceMatrix.needsUpdate = true; },
    set(u, now, x, z){ u = ((u % 1) + 1) % 1; let i = 1; while (HOURS[i].t < u) i++; const a = HOURS[i - 1], b = HOURS[i], q = (u - a.t) / (b.t - a.t), k = q * q * (3 - 2 * q);
      sun.color.lerpColors(a.c[0], b.c[0], k); sun.intensity = a.k + (b.k - a.k) * k; hemi.color.lerpColors(a.c[1], b.c[1], k); hemi.groundColor.lerpColors(a.c[2], b.c[2], k); hemi.intensity = a.g + (b.g - a.g) * k; scene.fog.color.lerpColors(a.c[3], b.c[3], k); scene.background.copy(scene.fog.color);
      dusk = Math.max(0, 1 - Math.abs(u - .82) / .11); fly.visible = pool.visible = dusk > .02; pool.material.opacity = Math.min(1, dusk * 1.5) * .6; if (!fly.visible) return; fly.material.opacity = Math.min(1, dusk * 1.6);
      for (let j = 0; j < 40; j++){ const px = ((j * 7.31 - x) % 26 + 39) % 26 - 13 + x, pz = ((j * 4.77 - z) % 22 + 33) % 22 - 12 + z; o.position.set(px + Math.sin(now * .7 + j) * .6, .7 + Math.sin(now * .9 + j * 2) * .4 + (j % 3) * .25, pz + Math.cos(now * .6 + j * 1.7) * .6); o.scale.setScalar(Math.max(.05, Math.sin(now * 1.8 + j * 2.4))); o.updateMatrix(); fly.setMatrixAt(j, o.matrix); } fly.instanceMatrix.needsUpdate = true; } };
}

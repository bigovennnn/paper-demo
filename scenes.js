import * as THREE from './lib/three.module.js';

const ART = { cloud1: 'cloud1.webp', cloud2: 'cloud2.webp', plane: 'plane.webp', heart: 'heart.webp', star: 'star.webp', sun: 'sun.webp', pup_walk: 'pup_walk.webp', pup_up: 'pup_up.webp', fish_up: 'fish_up.webp', fish_jump: 'fish_jump.webp', balloon: 'balloon.webp', z: 'z.png', shh: 'shh.png' };
const tex = {};
export function preload() {
  const L = new THREE.TextureLoader();
  return Promise.all(Object.entries(ART).map(([k, f]) => L.loadAsync('art/' + f).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; tex[k] = t; })));
}
const PAGE = 2480 / 1748, TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const pop = x => { x = clamp(x); return x === 0 ? 0 : 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2); };
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const CROP78 = [190, 855, 710, 1235];
let order = 1;

function sticker(name, w) {
  const t = tex[name], g = new THREE.PlaneGeometry(1, t.image.height / t.image.width);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false }));
  m.renderOrder = order++; m.userData.w = w; m.scale.setScalar(w);
  m.at = (x, y, z = .02) => (m.position.set(x - .5, (.5 - y) * PAGE, z), m);
  m.size = k => (m.scale.setScalar(Math.max(w * k, 1e-4)), m);
  m.fade = a => (m.material.opacity = a, m.visible = a > .01, m);
  return m;
}
function spray(group, names, n, w) {
  const ps = Array.from({ length: n }, (_, i) => { const s = sticker(names[i % names.length], w * (.7 + Math.random() * .6)); s.fade(0); group.add(s); return s; });
  return (t, fn) => ps.forEach((s, i) => fn(s, i, n, t));
}
const scene = (say, build) => { const group = new THREE.Group(), o = { group, say, t: 0, on: false }; Object.assign(o, build(group)); return o; };

export function scenes({ movie }) {
  order = 1;
  return [
    scene('进游戏了！', g => {
      const t = new THREE.VideoTexture(movie); t.colorSpace = THREE.SRGBColorSpace;
      const p = new THREE.Mesh(new THREE.PlaneGeometry(1.012, 1.012 * 9 / 16), new THREE.MeshBasicMaterial({ map: t })); p.renderOrder = 0; p.visible = false; g.add(p);
      const fly = spray(g, ['heart', 'star'], 18, .06);
      return { tick(T) {
        if (movie.readyState >= 2 && movie.currentTime > 0 && movie.duration > 10) p.visible = true;
        const e = movie.currentTime - 40.9;
        fly(e, (s, i, n) => { const q = e - i * .11; if (q < 0 || q > 2.6) return s.fade(0); const a = i / n * TAU * 2.4, r = .1 + .42 * smooth(q / 1.6); s.position.set(Math.cos(a) * r * 1.15, .08 + Math.sin(a) * r * .8 + q * .05, .05 + .28 * smooth(q / 1.4)); s.rotation.z = a + q; s.size(pop(q / .35)).fade(1 - smooth((q - 1.7) / .9)); });
      } };
    }),
    scene('大象出来了！', g => {
      const fly = spray(g, ['star', 'heart', 'star'], 22, .075);
      const b = [0, 1].map(i => { const s = sticker('balloon', .15); g.add(s); return s; });
      return { tick(T) {
        fly(T, (s, i, n) => { const life = 2.4, q = (T - i * life / n); if (q < 0) return s.fade(0); const u = (q % life) / life, k = (i * 7919 % 100) / 100, vx = -.16 + .62 * k, x = .30 + vx * u, y = .62 - 1.05 * u + .85 * u * u; s.at(x, y, .04 + .22 * u); s.rotation.z = (k - .5) * 5 * u; s.size(pop(u * 6)).fade(1 - smooth((u - .75) / .25)); });
        b.forEach((s, i) => { const u = ((T * .13 + i * .5) % 1); s.at((i ? .9 : .1) + .03 * Math.sin(T * 1.6 + i * 2), 1.02 - 1.1 * u, .1); s.rotation.z = .08 * Math.sin(T * 1.6 + i); s.fade(smooth(T / .5) * smooth(u * 8) * smooth((1 - u) * 6)); });
      } };
    }),
    scene('起风了', g => {
      const sun = sticker('sun', .24), c = [sticker('cloud1', .34), sticker('cloud2', .30), sticker('cloud1', .22)], pl = sticker('plane', .15); g.add(sun, ...c, pl);
      return { tick(T) {
        const r = smooth(T / 2.2); sun.at(.30, .30 - .20 * r, .012); sun.rotation.z = T * .35; sun.size(r).fade(r);
        c.forEach((s, i) => { const u = (T * (.055 + .018 * i) + [.12, .5, .78][i]) % 1; s.at(-.12 + 1.24 * u, [.27, .13, .36][i] + .008 * Math.sin(T * 1.3 + i), [.10, .05, .16][i]); s.fade(.97 * smooth(T / .8) * smooth(u * 7) * smooth((1 - u) * 7)); });
        const u = (T * .16) % 1, a = u * TAU, x = .5 + .40 * Math.cos(a), y = .42 + .24 * Math.sin(a) * 1.0; pl.at(x, y, .20); pl.rotation.z = -a - Math.PI / 2 - .5; pl.fade(smooth(T / .8));
      } };
    }),
    scene('嘘，小声一点', g => {
      const z = Array.from({ length: 5 }, () => { const s = sticker('z', .085); g.add(s); return s; }), st = Array.from({ length: 7 }, (_, i) => { const s = sticker('star', .035 + .012 * (i % 3)); g.add(s); return s; });
      const pup = sticker('pup_walk', .20), shh = sticker('shh', .11), sh = sticker('star', .06); g.add(pup, shh, sh);
      const P = [[.08, .10], [.27, .06], [.44, .12], [.62, .07], [.93, .33], [.06, .36], [.95, .56]];
      return { tick(T) {
        z.forEach((s, i) => { const u = ((T / 4.2 + i / 5) % 1); s.at(.64 + .22 * u + .025 * Math.sin(u * 9 + i), .40 - .30 * u, .04 + .16 * u); s.rotation.z = .25 * Math.sin(u * 7); s.size(.45 + 1.0 * u).fade((T > i * .5 ? 1 : 0) * smooth(u * 7) * smooth((1 - u) * 4)); });
        st.forEach((s, i) => { const k = .5 + .5 * Math.sin(T * 2.3 + i * 1.7); s.at(P[i][0], P[i][1], .015); s.rotation.z = .3 * Math.sin(T + i); s.size(.7 + .5 * k).fade(smooth(T / .6) * (.35 + .65 * k)); });
        const u = (T % 11) / 11, stop = u > .42 && u < .68, w = u < .42 ? u / .42 * .5 : u < .68 ? .5 : .5 + (u - .68) / .32 * .5, step = stop ? 0 : Math.abs(Math.sin(T * 5)); pup.at(-.15 + 1.3 * w, .865 - .018 * step, .06); pup.rotation.z = stop ? 0 : .06 * Math.sin(T * 5); pup.fade(smooth(T / .5));
        shh.at(.63, .775, .09); const a = clamp((u - .44) / .04) * (1 - clamp((u - .65) / .03)); shh.size(pop(a)).fade(a);
        const v = (T % 6) - 3.5; sh.at(.98 - .9 * clamp(v / .9), .03 + .22 * clamp(v / .9), .05); sh.rotation.z = -v * 6; sh.fade(v > 0 && v < .9 ? Math.sin(v / .9 * Math.PI) : 0);
      } };
    }),
    scene('第三年，开始！', root => {
      const [x0, y0, x1, y1] = CROP78, k = 900 / (x1 - x0), g = new THREE.Group(); g.scale.setScalar(k); g.position.set((450 - (x0 + x1) / 2) / (x1 - x0), ((y0 + y1) / 2 - 450 * PAGE) / (x1 - x0), 0); root.add(g);
      const fly = spray(g, ['heart', 'star'], 36, .07), pup = sticker('pup_up', .24), fish = sticker('fish_up', .24); g.add(pup, fish);
      const C = [[.04, .13], [.96, .11], [.50, .00]];
      return { tick(T) {
        fly(T, (s, i) => { const b = i % 3, j = Math.floor(i / 3), cyc = 3.3, q = T - .5 - b * .75; if (q < 0) return s.fade(0); const u = (q % cyc) / 1.9; if (u > 1) return s.fade(0); const a = j / 12 * TAU, r = .20 * (1 - Math.pow(1 - u, 3)); s.position.set(C[b][0] - .5 + Math.cos(a) * r, (.5 - C[b][1]) * PAGE + Math.sin(a) * r - .10 * u * u, .04 + .20 * u); s.rotation.z = a * 2 + u * 2; s.size(pop(u * 5)).fade(1 - smooth((u - .65) / .35)); });
        [[pup, .15, 0], [fish, .85, .45]].forEach(([s, x, d]) => { const h = Math.abs(Math.sin((T - d) * 2.6)), k = pop((T - .2 - d) / .5); s.at(x, .905 - .10 * h, .08); s.rotation.z = .10 * Math.sin((T - d) * 2.6); s.size(k).fade(clamp(k * 3)); });
      } };
    })
  ];
}

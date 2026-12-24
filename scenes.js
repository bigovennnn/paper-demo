import * as THREE from './lib/three.module.js';

// 位置都用纸上的毫米（左上角是 0,0），页面 148×210；高度 z 也按毫米，离纸越高越靠近镜头
export const PAGES = [1, 2, 3, 6, 10, 12, 16, 17, 20, 21, 22, 24, 26, 29, 32, 36, 37, 44, 46, 47, 48, 52, 53, 55, 56, 60, 62, 63, 65, 66, 67, 68, 69, 72, 73, 75, 76, 77, 78];
const CROP = { 78: [30, 845, 870, 1270] }, W = 148, H = 210, TAU = Math.PI * 2;
let sheets = [], info = null, order = 1;
export async function preload(urls, json) {
  info = json; const L = new THREE.TextureLoader();
  sheets = await Promise.all(urls.map(u => L.loadAsync(u).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; })));
}
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const pop = x => { x = clamp(x); return x === 0 ? 0 : 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2); };
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const mix = (a, b, u) => a + (b - a) * u, sin = Math.sin, cos = Math.cos, abs = Math.abs;
const rnd = (i, c = 0) => { const v = sin(i * 127.1 + c * 311.7 + 7.3) * 43758.5453; return v - Math.floor(v); };

// 贴纸：px、py 是转轴在图上的位置（0–1），默认在中心
function put(g, name, w, px = .5, py = .5) {
  const [s, X, Y, a, b, mm, cx, cy] = info.at[name], S = info.size, k = b / a, geo = new THREE.PlaneGeometry(1, k), uv = geo.attributes.uv;
  const u0 = X / S, u1 = (X + a) / S, v0 = 1 - (Y + b) / S, v1 = 1 - Y / S;
  for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0);
  geo.translate(.5 - px, (py - .5) * k, 0);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: sheets[s], transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide }));
  w = (w || mm); m.renderOrder = order++; m.userData = { w, u0, u1, home: [cx + (px - .5) * mm, cy + (py - .5) * mm * k] }; m.scale.setScalar(w / W);
  m.at = (x, y, z = 3) => (m.position.set(x / W - .5, (H / 2 - y) / W, z / W), m);
  m.size = q => (m.scale.setScalar(Math.max(w * q / W, 1e-5)), m);
  m.fade = q => (m.material.opacity = clamp(q), m.visible = q > .01, m);
  m.turn = r => (m.rotation.z = r, m);
  m.home = (dx = 0, dy = 0, z = 3) => m.at(m.userData.home[0] + dx, m.userData.home[1] + dy, z);
  if (cx) m.home(); g.add(m); return m;
}
const many = (g, names, n, w, px, py) => Array.from({ length: n }, (_, i) => put(g, names[i % names.length], w * (.75 + .5 * rnd(i, 3)), px, py).fade(0));
// 照片里的脸最重要：飘动的小东西经过脸时变淡
let faces = [];
const dodge = s => { const x = (s.position.x + .5) * W, y = H / 2 - s.position.y * W; let k = 1; for (const [a, b, c, d] of faces) k = Math.min(k, smooth((Math.hypot((x - a) / c, (y - b) / d) - .95) / .45)); if (k < 1) s.fade(s.material.opacity * k); };
// 一直冒出来的小东西：u 是它这一轮走到哪儿（0–1），a、b 是随机数
function flow(g, names, n, w, life, fn, delay = 0) {
  const ps = many(g, names, n, w), F = faces;
  return T => ps.forEach((s, i) => { const q = T - delay - i * life / n; if (q < 0) return s.fade(0); const c = Math.floor(q / life), u = q / life - c; s.size(1).fade(smooth(u * 7) * smooth((1 - u) * 4)); fn(s, u, rnd(i, c), rnd(i + 50, c), i); faces = F; dodge(s); });
}
// 炸开一次：q 是炸开后的秒数
function burst(g, names, n, w, life = 1.3) {
  const ps = many(g, names, n, w), F = faces;
  return (q, x, y, r, z = 25) => ps.forEach((s, i) => { const u = q / (life * (.8 + .4 * rnd(i, 1))); if (u < 0 || u > 1) return s.fade(0); const a = (i + rnd(i, 2) * .7) / n * TAU, d = r * (.55 + .6 * rnd(i, 4)) * (1 - Math.pow(1 - u, 3)); s.at(x + cos(a) * d, y - sin(a) * d + r * .35 * u * u, 2 + z * u).turn(a * 2 + u * 3).size(pop(u * 5)).fade(1 - smooth((u - .6) / .4)); faces = F; dodge(s); });
}
// 一圈慢慢转的光芒；a0–a1 这段角度（从右边顺时针数）有人挡着，就不画
function rays(g, x, y, r, len, a0, a1, n = 26) {
  const ps = Array.from({ length: n }, () => put(g, 'spark_y', 5));
  return T => ps.forEach((s, i) => { const d = (i / n * 360 + T * 22) % 360, a = d * TAU / 360, k = d > a0 && d < a1 ? 0 : Math.min(1, Math.min(Math.abs(d - a0), Math.abs(d - a1)) / 9), q = r + len * (i % 2 ? .5 : .38) + 1.5 * sin(T * 5 + i * 2); s.at(x + cos(a) * q, y + sin(a) * q, 3).turn(-a - Math.PI / 2).fade(k * smooth(T * 2)); s.scale.set(5 / W, len * (i % 2 ? 1 : .72) / 10.8 * 5 / W, 1); });
}
const twinkle = (g, spots, names, w) => { const ps = spots.map((p, i) => put(g, names[i % names.length], p[2] || w)); return T => ps.forEach((s, i) => { const k = .5 + .5 * sin(T * 2.6 + i * 1.9); s.at(spots[i][0], spots[i][1], 2 + 3 * k).turn(.35 * sin(T + i)).size(.55 + .6 * k).fade(smooth(T * 2) * (.25 + .75 * k)); }); };
// 原地蹦：脚不离开原位，身体拉长压扁，这样总能盖住印着的那只
const hop = (s, T, h, f = 5, lean = .08) => { const k = abs(sin(T * f)); s.home(0, -.16 * h * k, 3 + h * .6 * k).turn(lean * sin(T * f)).size(1.05); s.scale.y *= .98 + .022 * h * k; s.scale.x *= 1.02 - .006 * h * k; };
const add = s => { s.material.blending = THREE.AdditiveBlending; return s; };
const run = (...f) => T => f.forEach(q => q(T));

const LOVE = ['ht_o', 'ht_y', 'st_y'], STARS = ['st_y', 'st_o', 'st_b', 'st_g'];
const build = {
  1: ['两周年快乐！', g => {
    const up = flow(g, ['p1_ball'], 6, 15, 5.5, (s, u, a, b, i) => s.at((i % 2 ? 136 : 12) + 7 * sin(u * 7 + i), 215 - 200 * u, 6 + 20 * u).turn(.12 * sin(u * 9)), .8), ball = put(g, 'p1_ball', 0, .5, .9), pup = put(g, 'p1_pup', 0, .5, .95), fish = put(g, 'p1_fish', 0, .5, .95), b = burst(g, LOVE, 26, 9, 1.8);
    return T => { up(T); ball.home(0, 0, 4 + 5 * sin(T * 1.8) ** 2).turn(.13 * sin(T * 1.8)).size(1.06); hop(pup, T, 7); hop(fish, T + .3, 7); b((T - .3) % 4.5, 107, 50, 42); };
  }],
  2: ['下雪了', g => {
    const snow = flow(g, ['flake', 'dot', 'flake', 'dot'], 34, 8, 6, (s, u, a, b, i) => s.at(148 * a + 6 * sin(u * 6 + i), -4 + 158 * u, 3 + 20 * b).turn(u * 4 * (b - .5)));
    const pup = put(g, 'p2_pup'), eye = put(g, 'eye', 17), ball = put(g, 'pupil', 8.5);
    return T => { snow(T); hop(pup, T, 6, 6); const k = pop((T - 1) / .4), look = Math.floor(T * .9) % 4, a = [0, 2.2, 4.1, 5.4][look], blink = T % 3.1 > 2.95 ? .15 : 1; eye.at(63, 158, 3).size(k); ball.at(63 + 3.4 * cos(a), 158 + 2.6 * sin(a), 4).size(k); eye.scale.y *= blink; ball.scale.y *= blink; };
  }],
  3: ['铃铛响了', g => {
    const f = flow(g, ['st_o', 'st_y', 'st_b', 'ht_o'], 26, 8, 2.6, (s, u, a, b, i) => { const L = i % 2, y = mix(112, 198, b); s.at(L ? 124 + 26 * u * a : 52 - 38 * u * a, y - 24 * u, 3 + 26 * u).turn(u * 3 * (a - .5)).size(pop(u * 5)); });
    return f;
  }],
  6: ['嘎嘣！', g => {
    const st = flow(g, ['steam_o'], 7, 8, 2.2, (s, u, a, b) => s.at(mix(70, 106, a), 128 - 26 * u, 4 + 16 * u).size(.7 + .6 * u)), bang = put(g, 'burst6'), b = burst(g, ['bolt', 'spark_o', 'st_y', 'spark_y'], 22, 10, .9), pup = put(g, 'p6_pup', 0, .5, .95);
    return T => { st(T); const q = T % 1.9, k = q < .1 ? .8 + q * 4 : 1 + .2 * Math.exp(-(q - .1) * 5) * cos((q - .1) * 26); bang.home(0, 0, 3 + 7 * Math.exp(-q * 3)).size(k * .98).turn(.05 * Math.exp(-q * 3) * sin(q * 40)); b(q, 82, 70, 58, 30); pup.home(0, 0, 4).turn(.22 * sin(T * 6.6)); };
  }],
  10: ['彩旗飘起来', g => {
    const F = [[9.7, 15.1], [22.5, 18.3], [35.7, 21.6], [48.6, 22.8], [61.8, 23.2], [75, 22.2], [88.2, 21.2], [101.4, 19], [114.2, 17], [127.7, 14.2]].map(([x, y], i) => ({ s: put(g, 'flag' + i % 5, 13.5, .5, .08), x, y }));
    const sp = twinkle(g, [[12, 52], [60, 50], [7, 102], [62, 112], [36, 36]], ['st_y', 'st_w'], 11), c = flow(g, ['blk_b', 'blk_y', 'blk_o', 'blk_g'], 22, 5, 4.5, (s, u, a, b, i) => { s.at(148 * a + 5 * sin(u * 8 + i), 22 + 185 * u, 4 + 12 * b).turn(u * 9 * (b - .5)); s.rotation.x = u * 12; });
    return T => { c(T); sp(T); F.forEach(({ s, x, y }, i) => { s.at(x, y, 3).turn(.26 * sin(T * 4 - i * .7)); s.rotation.x = .5 * sin(T * 4 - i * .7 + 1); }); };
  }],
  12: ['钱长翅膀飞走了', g => {
    const fish = put(g, 'p12_fish'), m = flow(g, ['money'], 7, 30, 4.2, (s, u, a, b, i) => { s.at(92 - 74 * smooth(u * 1.15) + 9 * sin(u * 6 + i * 2.1), 168 - 172 * u, 4 + 42 * u).turn(.3 * sin(u * 9 + i)).size(.45 + .75 * smooth(u * 2)); s.rotation.x = .55 * sin(u * 60); }, .2), d = flow(g, ['drop'], 4, 6, 1.1, (s, u, a, b, i) => s.at(122 + (i % 2 ? 1 : -1) * (9 + 9 * u), 176 - 10 * u + 18 * u * u, 6).turn(i % 2 ? -.6 : .6));
    return T => { fish.home(.9 * sin(T * 30), 0, 4).turn(.05 * sin(T * 26)).size(1.04); d(T); m(T); };
  }],
  16: ['一个晒，一个气', g => {
    const r = rays(g, 57, 61, 52, 13, 28, 98), hum = put(g, 'p16_hum', 0, .3, .95), an = put(g, 'anger', 17), p = flow(g, ['puff'], 8, 17, 1.7, (s, u, a, b, i) => s.at(i % 2 ? 139 + 9 * u : 118 + 6 * u, i % 2 ? 150 - 14 * u - 6 * a : 140 - 20 * u, 4 + 18 * u).size(.35 + .8 * u));
    return T => { r(T); p(T); const k = T % 1.5; hum.home(0, 0, 4).turn(.1 * sin(T * 22) * Math.exp(-k * 2.5)).size(1.02 + .14 * Math.exp(-k * 4)); an.at(122, 136, 8).size(pop((T - .5) * 3) * (1 + .16 * sin(T * 11))).turn(.1 * sin(T * 11)); };
  }],
  17: ['咕嘟咕嘟，开锅了', g => {
    const s1 = flow(g, ['steam_w'], 9, 10, 2.6, (s, u, a, b) => s.at(mix(100, 134, a), 70 - 46 * u, 3 + 26 * u).size(.6 + .9 * u).turn(.2 * sin(u * 6 + a * 9))), s2 = flow(g, ['steam_w'], 9, 10, 2.6, (s, u, a, b) => s.at(mix(14, 44, a), 152 - 46 * u, 3 + 26 * u).size(.6 + .9 * u).turn(.2 * sin(u * 6 + a * 9)), .3), bub = flow(g, ['ht_o', 'dot', 'ht_y', 'dot'], 16, 6, 1.5, (s, u, a, b, i) => s.at((i % 2 ? mix(103, 131, a) : mix(16, 42, a)), (i % 2 ? 73 : 156) - 9 * u, 4 + 9 * u).size(u > .82 ? 1.5 : .4 + .7 * u));
    return run(bub, s1, s2);
  }],
  20: ['画什么，来什么', g => {
    const pup = put(g, 'p20_pup'), F = ['p20_noodle', 'p20_tea', 'p20_tai', 'p20_ice'].map(n => put(g, n)), b = many(g, ['st_y', 'ht_o', 'st_b'], 12, 7);
    return T => { pup.home(1.2 * sin(T * 17), .5 * sin(T * 23), 4).turn(.03 * sin(T * 17)); const t = T % 9; F.forEach((s, i) => { const q = (t - .3 - i * .7) / .75, [x, y] = s.userData.home, e = smooth(q); if (q < 0) return s.fade(0); s.at(mix(120, x, e), mix(196, y, e) - 26 * sin(Math.PI * clamp(q)), 4 + 24 * sin(Math.PI * clamp(q)) + 3 * sin(T * 3 + i) ** 2).turn(q < 1 ? (1 - e) * 5 : .07 * sin(T * 3 + i)).size(q < 1 ? .25 + .75 * e : 1.05 + .16 * Math.exp(-(q - 1) * 4)).fade(q * 6 * smooth((9 - t) * 3)); }); b.forEach((s, i) => { const q = t - 1.05 - (i % 4) * .7, h = F[i % 4].userData.home, a = i * 2.4; if (q < 0 || q > .8) return s.fade(0); s.at(h[0] + cos(a) * 24 * q, h[1] - sin(a) * 24 * q, 10).size(pop(q * 6)).fade(1 - q / .8); }); };
  }],
  21: ['升空！', g => {
    const c = [[20, 34, 1, 0], [118, 26, .75, 9], [70, 148, .9, 16], [128, 170, .7, 5]].map(q => ({ q, s: put(g, 'p63_cloud', 32 * q[2]) })), L = put(g, 'p21_hornL', 0, .6, .95), R = put(g, 'p21_hornR', 0, .4, .95), glow = add(put(g, 'glow', 40)), halo = put(g, 'p21_halo'), f = flow(g, ['feather', 'ht_o'], 12, 8, 3.4, (s, u, a, b, i) => i % 2 ? s.at(mix(46, 70, a), 112 - 40 * u, 4 + 20 * u).turn(.5 * sin(u * 8)) : s.at(mix(86, 110, a) + 6 * sin(u * 7), 98 + 40 * u, 4 + 20 * u).turn(2 * sin(u * 5)));
    return T => { c.forEach(({ q, s }, i) => { const u = (T * (.05 + .014 * i) + i * .27) % 1; s.at(mix(168, -20, u), q[1] + 2 * sin(T + i), 5 + q[3]).fade(smooth(T * 2) * smooth(u * 6) * smooth((1 - u) * 6)); }); L.home(0, 0, 4).turn(.14 * sin(T * 8)).size(1.08); R.home(0, 0, 4).turn(-.14 * sin(T * 8)).size(1.08); const y = -3.5 - 3 * sin(T * 2.4); glow.at(97, 104 + y, 3).fade(.55 + .3 * sin(T * 3)); halo.home(0, y, 7).turn(.05 * sin(T * 2)); f(T); };
  }],
  22: ['路灯和流星', g => {
    const tw = twinkle(g, [[60, 113, 13], [136, 109, 12], [78, 10], [143, 12], [6, 108], [73, 145], [8, 180], [52, 185], [141, 140], [144, 170], [48, 108], [80, 58]], ['st_y', 'st_w', 'st_y', 'st_b'], 7), lamp = add(put(g, 'glow', 70)), S = [0, 1, 2].map(() => [put(g, 'st_y', 11), ...Array.from({ length: 7 }, (_, i) => put(g, 'dot', 4.4 - .5 * i))]);
    return T => { lamp.at(112, 34, 3).fade((.4 + .12 * sin(T * 7) + .08 * sin(T * 17)) * smooth(T)); tw(T); S.forEach((p, k) => { const q = ((T + 2.4 - k * 1.3) % 3.9) / 1.1; p.forEach((s, i) => { const u = q - i * .035; if (u < 0 || u > 1 || T < .2) return s.fade(0); s.at(mix([150, 120, 150][k], [20, -10, 60][k], u), mix([80, 100, 118][k], [140, 175, 200][k], u) - 8 * sin(u * 3), 10 + 10 * u).fade((1 - i * .13) * smooth(u * 8) * smooth((1 - u) * 6)); if (!i) s.turn(T * 8); }); }); };
  }],
  24: ['接球！', g => {
    const ball = put(g, 'p24_ball', 15), tr = Array.from({ length: 6 }, (_, i) => put(g, 'dot', 4 - .5 * i)), sh = twinkle(g, [[12, 186], [44, 186], [10, 200], [46, 201], [28, 180]], ['st_y', 'st_w'], 8), hit = burst(g, ['spark_y', 'spark_o'], 9, 6, .5);
    const P = u => { const v = u % 2, k = v < 1 ? v : 2 - v, h = sin(Math.PI * k); return [mix(58, 133, k), mix(92, 160, k) - 62 * h, 4 + 48 * h]; };
    return T => { const u = T * .62 + .02, [x, y, z] = P(u), [x2, y2] = P(u + .02), a = Math.atan2(y - y2, x2 - x); ball.at(x, y, z).turn(a + 1.22).fade(1); tr.forEach((s, i) => { const v = Math.max(0, u - .035 * (i + 1)), p = P(v); s.at(...p).fade(.75 - i * .11); }); const n = Math.floor(u); hit((u - n) / .62, n % 2 ? 133 : 58, n % 2 ? 160 : 92, 16); sh(T); };
  }],
  26: ['大象喷水！', g => {
    const d = flow(g, ['drop', 'dot', 'drop'], 30, 7.5, 1.5, (s, u, a, b, i) => { const x = mix(24, 128, u) + 6 * (a - .5), h = sin(Math.PI * u), v = cos(Math.PI * u); s.at(x, mix(190, 158, u) - 66 * h + 5 * (b - .5), 4 + 38 * h).turn(Math.atan2(v, .5) - Math.PI / 2); }), fish = put(g, 'p26_fish'), sp = flow(g, ['dot', 'ht_o', 'drop'], 12, 6, .7, (s, u, a, b, i) => { const q = a * Math.PI; s.at(128 + cos(q) * 22 * u, 156 - sin(q) * 20 * u + 16 * u * u, 8 + 10 * u); }, 1.5);
    return T => { d(T); if (T < 1.4) fish.home(0, 0, 4); else hop(fish, T, 9, 6, .16); sp(T); };
  }],
  29: ['啊——！', g => {
    const A = Array.from({ length: 12 }, (_, i) => put(g, i % 2 ? 'thin_y' : 'thin_o', 100, .5, 1.15)), n = flow(g, ['st_b', 'ht_b', 'st_y', 'ht_o'], 14, 8, 1.6, (s, u, a) => { const q = mix(.6, 3.4, a), r = 14 + 74 * u; s.at(115 + cos(q) * r, 156 - sin(q) * r * .9, 5 + 40 * u).turn(u * 5 * (a - .5)); });
    return T => { A.forEach((s, i) => { const k = Math.floor(i / 3), u = (T / 1.5 + k / 4) % 1; s.at(115 + .8 * sin(T * 40), 150, 3 + 30 * u).turn([-.35, .85, 2][i % 3] * .8 - .1).size(1 + 1.1 * u).fade(smooth(T * 3) * smooth(u * 8) * (1 - smooth((u - .55) / .45))); }); n(T); };
  }],
  32: ['怦怦，怦怦', g => {
    const R = [0, 1, 2].map(() => put(g, 'hring', 195, .5, .4625)), X = Array.from({ length: 17 }, (_, i) => put(g, 'xy', 7.6)), f = flow(g, ['ht_o', 'ht_y'], 14, 9, 2.8, (s, u, a, b, i) => s.at((i % 2 ? 100 : 48) + 40 * (a - .5) + 4 * sin(u * 8), 110 - 75 * u, 4 + 34 * u).size(pop(u * 4)));
    return T => { const q = T % 1.15, beat = Math.exp(-q * 7) + (q > .28 ? .7 * Math.exp(-(q - .28) * 7) : 0); R[0].at(74, 82, 3).size(1 + .035 * beat).fade(1); [1, 2].forEach(i => { const u = clamp((q - (i - 1) * .28) / .85); R[i].at(74, 82, 3 + 26 * u).size(1 + .2 * u).fade(q > (i - 1) * .28 ? .75 * (1 - u) : 0); }); X.forEach((s, i) => { const t = T % 6; s.at(74, 43 + i * 6.8, 3).size(pop((t - .2 - i * .1) / .25) * 1.05).fade(t > .2 + i * .1 ? 1 : 0); }); f(T); };
  }],
  36: ['呜——开车了', g => {
    const c = [[63, 30], [70, 24], [66, 34]].map(([y, w]) => ({ y, s: put(g, 'p63_cloud', w) })), p = flow(g, ['puff'], 9, 20, 2.4, (s, u, a, b) => s.at(126 - 86 * u, 82 - 18 * u - 6 * a, 4 + 18 * u).size(.35 + 1.1 * u)), D = flow(g, ['spark_y', 'spark_o'], 12, 7, .8, (s, u, a, b) => s.at(mix(150, -5, u), 192 + 6 * a, 4).turn(Math.PI / 2)), w = [22, 54, 93, 122].map(x => ({ x, s: put(g, 'wheel', 20.5) }));
    return T => { c.forEach(({ y, s }, i) => { const u = (T * (.09 + .03 * i) + i * .36) % 1; s.at(mix(168, -20, u), y, 3 + 5 * i).fade(smooth(T * 2) * smooth(u * 6) * smooth((1 - u) * 6)); }); p(T); D(T); w.forEach(({ x, s }) => s.at(x, 178.6 + .5 * sin(T * 21 + x), 3).turn(-T * 6 * smooth(T / 2)).size(1.02)); };
  }],
  37: ['喷火啦！', g => {
    const F = [1, 2, 3, 4, 5, 6].map(i => put(g, 'p37_f' + i)), ch = put(g, 'p37_chili'), pup = put(g, 'p37_pup', 0, .5, .95), fish = put(g, 'p37_fish', 0, .5, .95), fl = add(put(g, 'glow', 34)), fire = flow(g, ['p37_f1', 'p37_f4', 'p37_f2', 'p37_f5'], 22, 17, 1.05, (s, u, a, b, i) => { const q = mix(.62, 1.12, a) * Math.PI, r = 88 * u; s.at(40 + cos(q) * r, 182 - sin(q) * r * .8, 4 + 60 * u).size(.35 + 1.35 * u).turn(q - (i % 2 ? .9 : 2.1)); });
    return T => { F.forEach((s, i) => s.home(0, -1.5 * abs(sin(T * 7 + i)), 4 + 3 * sin(T * 6 + i) ** 2).turn(.16 * sin(T * 9 + i * 2)).size(1.05 + .14 * sin(T * 11 + i))); ch.home(0, 0, 4).turn(.09 * sin(T * 24)); fire(T); hop(pup, T, 3, 3); const q = T % 2.2; fl.at(27, 14, 9).size(.6 + q * 2).fade(q < .3 ? 1 - q / .3 : 0); fish.home(.8 * sin(T * 31), 0, 4).turn(.1 * sin(T * 9)).size(1.04); };
  }],
  44: ['放烟花！', g => {
    const mo = put(g, 'p44_moon', 0, .5, .1), cl = put(g, 'p44_cloud'), pup = put(g, 'p44_pup', 0, .5, .95);
    const P = [[88, 60, 30], [118, 82, 21], [66, 84, 17], [40, 42, 20], [122, 40, 24]], C = ['spark_y', 'spark_o', 'spark_b', 'spark_p'], K = P.map(([x, y, r], k) => ({ x, y, r, glow: add(put(g, 'glow', r * 2.6)), up: put(g, 'dot', 4), s: Array.from({ length: 22 }, (_, i) => put(g, C[(i % 2 ? k : k + 1) % 4], 4.6)) }));
    return T => { mo.home(0, 0, 3).turn(.12 * sin(T * 1.6)).size(1.03); cl.home(3 * sin(T * .8), 0, 3).size(1.03); hop(pup, T, 8, 4.5); K.forEach(({ x, y, r, glow, up, s }, k) => { const t = T - k * .75; const q = t < 0 ? -1 : t % 3.75, b = q - .55; up.at(x + 3 * sin(q * 14), mix(150, y, smooth(q / .55)), 8).fade(q >= 0 && b < 0 ? 1 : 0); glow.at(x, y, 6).fade(b > 0 ? .9 * Math.exp(-b * 3.2) : 0); s.forEach((m, i) => { const u = b / 1.6; if (u < 0 || u > 1) return m.fade(0); const in2 = i % 2, a = i / 22 * TAU, d = r * (in2 ? .62 : 1) * (1 - Math.pow(1 - u, 3.2)); m.at(x + cos(a) * d, y - sin(a) * d + 9 * u * u, 6 + 30 * u).turn(a - Math.PI / 2).size(1.15 - .5 * u).fade(1 - smooth((u - .5) / .5)); }); }); };
  }],
  46: ['上车！', g => {
    const w = [36, 112].map(x => ({ x, s: put(g, 'wheel', 28.5) })), pup = put(g, 'p46_pup', 0, .5, .9), p = flow(g, ['puff'], 7, 16, 1.6, (s, u, a) => s.at(10 - 10 * u, 104 - 14 * u - 6 * a, 4 + 16 * u).size(.35 + .9 * u)), st = flow(g, ['steam_w'], 9, 10, 2.4, (s, u, a) => s.at(mix(56, 104, a), 134 - 34 * u, 4 + 24 * u).size(.6 + .8 * u)), d = flow(g, ['spark_b', 'spark_y'], 10, 6, .7, (s, u, a) => s.at(mix(4, 150, 1 - u), 123 + 3 * a, 3).turn(Math.PI / 2));
    return T => { w.forEach(({ x, s }) => s.at(x, 110.6 + .6 * sin(T * 24 + x), 3).turn(T * 6 * smooth(T / 1.5)).size(1.02)); pup.home(0, -2.5 * abs(sin(T * 5)), 4).turn(.1 * sin(T * 5)).size(1.04); d(T); p(T); st(T); };
  }],
  47: ['榴莲之夜', g => {
    const tw = twinkle(g, [[20, 19.6], [121.6, 17.7], [133.8, 59.8], [26, 84], [138, 88], [104, 8], [8, 40], [36, 12]], ['st_y', 'st_w'], 7), gl = add(put(g, 'glow', 95)), du = put(g, 'p47_dur', 0, .6, .08), sm = flow(g, ['steam_g'], 5, 7, 2, (s, u, a) => s.at(mix(8, 38, a), 42 - 22 * u, 5 + 14 * u).size(.6 + .6 * u)), fish = put(g, 'p47_fish', 0, .5, .95), t = flow(g, ['drop'], 6, 5.5, .8, (s, u, a, b, i) => { const k = i % 2 ? 1 : -1; s.at(26 + k * (8 + 14 * u), 184 - 12 * sin(u * 2.6) + 14 * u * u, 6 + 8 * u).turn(k * -1); });
    return T => { gl.at(58, 58, 2).fade(smooth(T) * (.28 + .1 * sin(T * 1.6))); tw(T); du.home(0, 0, 4).turn(.16 * sin(T * 2.6)).size(1.03); sm(T); fish.home(0, -2 * abs(sin(T * 12)), 4).turn(.08 * sin(T * 12)).size(1.04); t(T); };
  }],
  48: ['笑容加载中…', g => {
    const X = [18.7, 29, 38.9, 48.9, 59.2, 69.2, 79.1, 89.4, 99.4, 109.4, 119.7, 129.7], B = X.map((x, i) => put(g, 'blk_' + 'bgyo'[Math.floor(i / 3)], 11.5)), full = put(g, 'p48_full'), b = burst(g, LOVE, 30, 10, 1.7), r = put(g, 'rays', 93);
    return T => { const t = T % 7; B.forEach((s, i) => { const q = t - .3 - i * .2; s.at(X[i], 178.5, 3 + 9 * Math.exp(-Math.max(q, 0) * 5)).size(pop(q / .25) * (t > 3 ? 1 + .1 * sin(t * 9 - i * .6) : 1.02)).fade(q > 0 ? 1 : 0); }); const q = t - 2.9; full.home(0, 0, 4).size(q > 0 ? 1.03 + .3 * Math.exp(-q * 3) * cos(q * 14) : 1.02).turn(q > 0 ? .1 * sin(q * 12) * Math.exp(-q) : 0); r.at(110, 133, 3).turn(T).fade(smooth(q * 3) * smooth((7 - t) * 2)); b(q, 110, 133, 56, 45); };
  }],
  52: ['屏保还在转', g => {
    const gl = add(put(g, 'glow', 46)), k = put(g, 'knot', 25), z = flow(g, ['z'], 6, 10, 3.2, (s, u, a, b, i) => s.at(112 + 24 * u + 4 * sin(u * 8), 142 - 40 * u, 4 + 24 * u).size(.45 + 1.1 * u).turn(.25 * sin(u * 7))), sp = twinkle(g, [[56, 48], [90, 48], [58, 73], [88, 73]], ['st_w', 'st_b'], 6);
    return T => { const h = pop(T / .6); gl.at(73, 60, 3).fade(.6 + .25 * sin(T * 3)); sp(T); k.at(73, 60 - 1.5 * sin(T * 2), 7 + 3 * sin(T * 2)).size(h); k.rotation.y = T * 2.2; z(T); };
  }],
  53: ['叮，一楼到了', g => {
    const D = [put(g, 'door', 1, 0, .5), put(g, 'door', 1, 1, .5)], sign = put(g, 'p53_sign'), b = burst(g, ['st_y', 'ht_o', 'st_b'], 24, 9, 1.6), fish = put(g, 'p53_fish', 0, .5, .95), k = info.at.door[4] / info.at.door[3];
    D.forEach((s, i) => { s.renderOrder = 0; s.at(i ? 128 : 20, 104.5, 1.5); });
    const open = (s, i, o) => { const v = Math.max(1 - o, .001), { u0, u1 } = s.userData, uv = s.geometry.attributes.uv, a = i ? u0 : mix(u0, u1, o), c = i ? mix(u1, u0, o) : u1; for (let n = 0; n < 4; n++) uv.setX(n, n % 2 ? c : a); uv.needsUpdate = true; s.scale.set(54 * v / W, 153 / k / W, 1); s.visible = v > .01; };
    return T => { const t = T % 9, o = t < 1.1 ? 0 : t < 7.6 ? smooth((t - 1.1) / 1.3) : 1 - smooth((t - 7.6) / 1.2); D.forEach((s, i) => open(s, i, o)); const q = t - 1; sign.home(0, 0, 5).size(1.03 + (q > 0 ? .22 * Math.exp(-q * 3) * abs(cos(q * 12)) : .04 * sin(T * 10))); b(t - 1.5, 74, 95, 66, 45); fish.home(0, 0, 4).turn(.12 * sin(T * 5)).size(1.04); };
  }],
  55: ['听，在放歌', g => {
    const n = flow(g, ['note1', 'note2', 'note3', 'ht_o'], 12, 13, 3.4, (s, u, a, b, i) => s.at(108 + 30 * a + 8 * sin(u * 7 + i), 186 - 92 * u, 5 + 32 * u).turn(.35 * sin(u * 9 + i)).size(pop(u * 4) * (.7 + .5 * u))), A = [0, 1, 2].map(() => put(g, 'arc_w', 60, .5, 1.154));
    return T => { A.forEach((s, i) => { const u = (T / 1.4 + i / 3) % 1; s.at(63, 131, 4 + 8 * u).turn(-Math.PI / 2 + .3).size(.25 + .7 * u).fade(smooth(u * 6) * (1 - u)); }); n(T); };
  }],
  56: ['光进来了', g => {
    const B = [0, 1, 2, 3].map(i => put(g, 'beam', 150, .5, .02)), sun = put(g, 'p56_sun', 37), gl = add(put(g, 'glow', 62)), halo = put(g, 'p21_halo', 26), m = flow(g, ['glow'], 18, 6, 4, (s, u, a, b, i) => s.at(mix(20, 130, a) + 5 * sin(u * 5 + i), mix(60, 190, b) - 18 * u, 6 + 26 * b));
    return T => { B.forEach((s, i) => { const a = .28 + i * .33 + .13 * sin(T * .8 + i); s.at(18, 19, 2).turn(a).fade(smooth(T / 1.2) * (.34 + .14 * sin(T * 1.3 + i * 1.7))); }); sun.at(18, 19, 5).turn(T * .5).size(1.03 + .04 * sin(T * 3)); const y = -2.5 - 2 * sin(T * 2.2); gl.at(72, 92, 3).fade(smooth(T / 1.5) * (.2 + .08 * sin(T * 2.4))); halo.at(72, 85 + y, 8).turn(.05 * sin(T * 2)); m(T); };
  }],
  60: ['摇一摇，下雪了', g => {
    const N = 44, ps = many(g, ['dot', 'flake', 'dot'], N, 5.5), arcs = [0, 1].map(i => put(g, 'thin_o', 34, .5, 1.15)), F = faces;
    return T => { const t = T % 9, k = Math.exp(-t * 1.1), sh = k * sin(t * 24); ps.forEach((s, i) => { const a = rnd(i, 1) * TAU + t * (1.2 + 5 * k) * (rnd(i, 5) > .5 ? 1 : -1) * (.3 + rnd(i, 6)), r = 48 * Math.sqrt(rnd(i, 2)), fall = ((rnd(i, 3) + t * (.09 + .07 * rnd(i, 4))) % 1), x = mix(r * cos(a) * .4 + 46 * (rnd(i, 7) * 2 - 1) * .9, r * cos(a), k) + 3 * sin(T * 1.5 + i), y = mix(-50 + 88 * fall, r * sin(a) * .8 - 6, k), d = Math.hypot(x, y); s.at(74 + x + 4 * sh, 117 + y, 3 + 14 * rnd(i, 8)).turn(T + i).fade(smooth((51 - d) / 5) * (k > .4 ? 1 : smooth(fall * 9) * smooth((1 - fall) * 9))); faces = F; dodge(s); }); arcs.forEach((s, i) => s.at(74, 117, 4).size(3.95).turn((i ? 1 : -1) * 1.45 + sh * .04).fade(k * 1.4 * abs(sin(t * 12)))); };
  }],
  62: ['展翅高飞', g => {
    const c = put(g, 'p63_cloud', 26), c1 = put(g, 'p62_cloud'), pl = put(g, 'p62_plane', 22), L = put(g, 'wingL', 0, .98, .62), R = put(g, 'wingR', 0, .02, .62), sun = put(g, 'p65_sun', 28), f = flow(g, ['feather'], 9, 9, 3.6, (s, u, a, b, i) => { s.at(74 + (i % 2 ? 1 : -1) * mix(18, 62, a) + 7 * sin(u * 8), 100 + 92 * u, 6 + 24 * (1 - u)).turn(1.1 * sin(u * 8 + 1.5)); }, .5);
    return T => { sun.at(126, 46, 3).turn(T * .5); const v = (T * .1 + .5) % 1; c.at(mix(-18, 166, v), 172, 14).fade(smooth(T * 2) * smooth(v * 6) * smooth((1 - v) * 6)); c1.home(4 * sin(T * .9), 0, 4).size(1.04); const w = T * .2 % 1, b = w * TAU + 3.6; pl.at(74 + 58 * cos(b), 58 + 34 * sin(b), 26).turn(-b - Math.PI / 2 - .5).fade(smooth(T * 2)); const fl = .5 + .5 * sin(T * 6.5), a = .15 + .95 * fl, k = pop(T / .5) * 1.12; [[L, 1], [R, -1]].forEach(([s, d]) => { s.home(0, 0, 4).size(k).turn(d * -.16 * (fl - .5)); s.rotation.y = d * a; }); f(T); };
  }],
  63: ['云海来了', g => {
    const pl = put(g, 'plane', 24), c0 = put(g, 'p63_cloud', 36), C = [[150, 92, 4, .05, 0], [168, 100, 9, .036, .45], [158, 84, 14, .06, .75], [172, 96, 20, .045, .2], [160, 78, 26, .07, .55]].map(q => ({ q, s: put(g, 'p63_c3', q[1]) }));
    return T => { C.forEach(({ q, s }, i) => { const u = (T * q[3] + q[4]) % 1; s.at(mix(-52, 200, u), q[0] + 2 * sin(T * 1.1 + i), q[2]).fade(.97 * smooth(T * 1.5) * smooth(u * 6) * smooth((1 - u) * 6)); }); c0.at(118 + 5 * sin(T * .9), 23, 5); const u = T * .17 % 1, a = u * TAU; pl.at(74 + 56 * cos(a), 62 + 34 * sin(a), 30).turn(-a - Math.PI / 2 - .5).fade(smooth(T * 2)); };
  }],
  65: ['你终于转过来了', g => {
    const P = info.hearts65, h = P.map(([x, y, c]) => put(g, 'ht_' + c, 9)), sun = put(g, 'p65_sun'), cl = put(g, 'p65_cloud'), fish = put(g, 'p65_fish', 0, .5, .95), f = flow(g, ['ht_o', 'ht_w', 'ht_y'], 16, 9, 2.6, (s, u, a, b, i) => { const p = P[Math.floor(a * P.length)]; s.at(p[0] + (p[0] > 45 ? 34 : -16) * u, p[1] - 30 * u, 5 + 40 * u).turn(.6 * sin(u * 7 + i)).size(pop(u * 4)); }, 1);
    return T => { sun.home(0, 0, 3).turn(T * .5).size(1.04); cl.home(4 * sin(T * .9), 0, 3).size(1.04); hop(fish, T, 8, 5, .14); h.forEach((s, i) => { const [x, y] = P[i], q = T - (210 - y) / 260, w = Math.max(0, sin(T * 4 + y * .045)) ** 4; s.at(x, y, 3 + 8 * w).size(pop(q / .35) * (1 + .55 * w)).turn(.12 * sin(T * 3 + i)); }); f(T); };
  }],
  66: ['灯都亮了', g => {
    const B = [[12, 31, 'y'], [26, 36, 'o'], [40, 40, 'w'], [55, 41, 'y'], [70, 40, 'o'], [85, 38, 'w'], [100, 35, 'y'], [114, 31, 'o'], [128, 25, 'w']].map(([x, y, c]) => ({ x, y, gl: add(put(g, 'glow', 34)), s: put(g, 'bulb_' + c, 0, .5, .05) })), G = add(put(g, 'glow', 58)), fish = put(g, 'p26_fish', 23), tw = twinkle(g, [[80, 9], [98, 6], [114, 11], [52, 8], [22, 10]], ['st_y', 'st_w'], 6), lamp = add(put(g, 'glow', 40)), mo = put(g, 'p66_moon', 0, .5, .1), pup = put(g, 'p66_pup', 0, .5, .95), no = put(g, 'p66_noodle', 0, .5, .95), st = flow(g, ['steam_w'], 6, 9, 2.2, (s, u, a) => s.at(mix(116, 138, a), 178 - 26 * u, 5 + 18 * u).size(.6 + .7 * u));
    return T => { tw(T); st(T); mo.home(0, 0, 3).turn(.12 * sin(T * 1.6)).size(1.03); hop(pup, T, 6, 5); no.home(0, 0, 4).turn(.07 * sin(T * 5)).size(1.04); lamp.at(29, 116, 3).fade(smooth(T - 1) * (.6 + .15 * sin(T * 6))); B.forEach(({ x, y, gl, s }, i) => { const q = T - .3 - i * .16, on = clamp(q * 6), k = T < 3.5 ? 1 : .55 + .45 * sin(T * 4 - i * 1.4); gl.at(x, y, 4).fade(on * (.35 + .65 * k)).size(.8 + .35 * k); s.at(x, y - 5.4, 5).turn(.16 * sin(T * 2.4 - i * .6)).size(1.03); }); const a = T * .9, x = 128 + 9 * cos(a), y = 139 + 7 * sin(a * 2); G.at(x, y, 6).fade(smooth(T) * (.75 + .2 * sin(T * 5))); fish.size(1).at(x, y, 9).turn(.18 * sin(T * 6)); fish.scale.x *= sin(a) > 0 ? 1 : -1; };
  }],
  67: ['把两天缝起来', g => {
    const N = 20, X = Array.from({ length: N }, () => put(g, 'xo', 8)), f = flow(g, ['ht_o', 'ht_g', 'ht_y'], 16, 9, 2.4, (s, u, a, b, i) => { const v = .5 + .5 * b, x = mix(89, 62, v), y = mix(24, 165, v), k = i % 2 ? 1 : -1; s.at(x + k * 46 * u, y - 12 * u, 5 + 32 * u).turn(k * u).size(pop(u * 4)); }, 2.2), n = put(g, 'st_w', 9);
    return T => { const t = T % 7; X.forEach((s, i) => { const q = t - .2 - i * .11, v = i / (N - 1); s.at(mix(89, 61.5, v), mix(22, 167, v), 3 + 10 * Math.exp(-Math.max(0, q) * 6)).size(pop(q / .25) * 1.05).fade(q > 0 ? smooth((7 - t) * 3) : 0); }); const v = clamp((t - .2) / (.11 * N)); n.at(mix(89, 61.5, v), mix(22, 167, v), 14).turn(T * 9).fade(v > 0 && v < 1 ? 1 : 0); f(T); };
  }],
  68: ['像不像？', g => {
    const r = rays(g, 99, 55, 49, 12, 88, 172), h = put(g, 'p68_heart'), S = [0, 1, 2, 3].map(i => put(g, 'p68_face', 17)), f = put(g, 'p68_face'), st = flow(g, STARS.slice(0, 2), 14, 8, 2.4, (s, u, a, b, i) => { const q = mix(-.4, 1.2, a) * Math.PI; s.at(54 + cos(q) * (58 + 26 * u), 140 - sin(q) * (66 + 22 * u), 4 + 24 * u).turn(u * 4 * (b - .5)); });
    return T => { r(T); st(T); h.home(0, 0, 4).size(1.05 + .2 * Math.max(0, sin(T * 6)) ** 3); const t = T % 5, j = sin(Math.PI * clamp((t - .4) / 1)) , e = Math.exp(-Math.max(0, t - 1.4) * 4); f.home(-20 * j, -26 * j, 4 + 62 * j).size(1.03 + .35 * j + (t > 1.4 ? .12 * e * sin((t - 1.4) * 22) : 0)).turn(t < 1.4 ? .5 * j : .12 * sin(T * 4)); f.rotation.y = t > .4 && t < 1.4 ? smooth(t - .4) * TAU : 0; S.forEach((s, i) => { const u = (t - 1.5 - i * .12) / 1.9; if (u < 0 || u > 1) return s.fade(0); s.at(123 + [22, -9, 26, -4][i] * u, 146 + [-60, 34, 30, -46][i] * u, 6 + 50 * u).turn(u * 7 * (i % 2 ? 1 : -1)).size(pop(u * 5)).fade(smooth((1 - u) * 4)); }); };
  }],
  69: ['左边下雪，右边放晴', g => {
    const sn = flow(g, ['flake', 'dot', 'flakeb', 'dot'], 26, 8, 5, (s, u, a, b, i) => s.at(70 * a + 4 * sin(u * 6 + i), -4 + 178 * u, 3 + 24 * b).turn(u * 4 * (b - .5))), dr = flow(g, ['flake', 'dot'], 9, 7, 5, (s, u, a, b, i) => s.at(66 + 70 * u, 20 + 60 * a + 50 * u + 5 * sin(u * 8), 4 + 24 * u).turn(u * 3).fade(smooth(u * 7) * (1 - smooth((u - .5) / .4)))), tw = twinkle(g, [[84, 12], [98, 34], [132, 12], [141, 36], [80, 58], [120, 42], [82, 118], [106, 12]], ['st_y', 'st_w'], 7);
    return run(sn, dr, tw);
  }],
  73: ['大象出来了！', g => {
    const f = flow(g, STARS.concat('ht_o'), 26, 9, 2.4, (s, u, a, b, i) => s.at(26 + (18 + 120 * a) * u, 160 - 150 * u + 120 * u * u, 5 + 42 * u).turn((a - .5) * 5 * u).size(pop(u * 6)).fade(1 - smooth((u - .75) / .25))), d = flow(g, ['drop', 'dot'], 10, 6, .9, (s, u, a, b, i) => { const q = mix(.2, .8, a) * Math.PI; s.at(24 + cos(q) * 20 * u, 26 - sin(q) * 18 * u + 20 * u * u, 6 + 12 * u); }), B = [0, 1].map(() => put(g, 'balloon', 24)), pup = put(g, 'p73_pup', 0, .5, .95), fish = put(g, 'p73_fish');
    return T => { f(T); B.forEach((s, i) => { const u = (T * .13 + i * .5) % 1; s.at((i ? 138 : 10) + 4 * sin(T * 1.6 + i * 2), 214 - 230 * u, 16).turn(.08 * sin(T * 1.6 + i)).fade(smooth(T * 2) * smooth(u * 8) * smooth((1 - u) * 6)); }); hop(pup, T, 8, 5.5); hop(fish, T + .4, 6, 4, .14); d(T); };
  }],
  75: ['嘘，小声一点', g => {
    const mo = put(g, 'moon75', 0, .5, .2), gl = add(put(g, 'glow', 60)), z = flow(g, ['z'], 5, 13, 4.2, (s, u) => s.at(94 + 32 * u + 4 * sin(u * 9), 84 - 62 * u, 6 + 24 * u).turn(.25 * sin(u * 7)).size(.45 + u)), tw = twinkle(g, [[12, 51], [136, 60], [14, 150], [142, 130], [60, 12], [90, 20], [30, 22], [128, 160]], ['st_y', 'st_w'], 6), fish = put(g, 'p75_fish', 0, .5, .95), pup = put(g, 'p75_pup', 0, .5, .97), shh = put(g, 'shh', 17), w = put(g, 'pup_walk', 27), sh = put(g, 'st_y', 9);
    return T => { gl.at(126, 28, 3).fade(.45 + .12 * sin(T * 1.5)); mo.home(0, 0, 4).turn(.1 * sin(T * 1.3)); tw(T); z(T); const b = .035 * sin(T * 2.2); fish.home(0, 0, 4).size(1.03); fish.scale.y *= 1 + b; fish.scale.x *= 1 - b * .5; pup.home(0, 0, 4).size(1.03); pup.scale.y *= 1 - b; const u = (T % 12) / 12, st = u > .36 && u < .66, x = u < .36 ? u / .36 * .52 : u < .66 ? .52 : .52 + (u - .66) / .34 * .48; w.at(mix(-22, 170, x), 190 - (st ? 0 : 3 * abs(sin(T * 5))), 12).turn(st ? 0 : .06 * sin(T * 5)).fade(smooth(T * 2)); const a = clamp((u - .39) / .04) * (1 - clamp((u - .62) / .03)); shh.at(100, 172, 16).size(pop(a)).fade(a); const v = (T % 6 - 3) / .9; sh.at(145 - 130 * clamp(v), 6 + 40 * clamp(v), 8).turn(-v * 6).fade(v > 0 && v < 1 ? sin(v * Math.PI) : 0); };
  }],
  76: ['开机成功！', g => {
    const A = [11.6, 19, 26.4, 33.8].map(x => ({ x, y: 23.6, s: put(g, 'cell', 8.6) })), C = [109.7, 117.2, 124.6, 132].map(x => ({ x, y: 128, s: put(g, 'cell', 8.6) })), bolt = put(g, 'bolt', 13), b = burst(g, ['st_y', 'spark_y', 'ht_o', 'st_g'], 28, 9, 1.6), sp = twinkle(g, [[12, 60], [34, 70], [70, 24], [136, 30], [88, 150], [110, 150], [140, 104]], ['st_y', 'st_w'], 9);
    return T => { const t = T % 6; A.forEach(({ x, y, s }, i) => { const q = t - .4 - i * .5; s.at(x, y, 3 + 6 * Math.exp(-Math.max(0, q) * 5)).size(pop(q / .25)).fade(q > 0 ? 1 : 0); }); bolt.at(50, 24, 7).size((1 + .14 * sin(T * 12)) * pop(T * 3)).fade(t < 2.6 ? 1 : 1 - smooth((t - 2.6) * 3)); const q = t - 2.5; C.forEach(({ x, y, s }, i) => s.at(x, y - (q > 0 ? 4 * Math.max(0, sin(q * 7 - i * .8)) : 0), 4).size(1.03).fade(q > 0 ? 1 : 0)); b(q, 121, 126, 48, 40); if (q > 0) sp(q); else sp(0); };
  }],
  77: ['给你的信', g => {
    const f = flow(g, ['ht_o', 'p68_heart', 'ht_y', 'st_y'], 26, 11, 2.8, (s, u, a, b, i) => { const q = mix(-1, 1, a); s.at(74 + q * 78 * Math.pow(u, .8), 150 - 170 * u + 62 * u * u * abs(q), 5 + 56 * u).turn(q * 3 * u).size(pop(u * 5)); }, .7), h = put(g, 'p77_heart'), b = burst(g, LOVE, 20, 8, 1.2);
    return T => { f(T); const q = T % 1.2, k = Math.exp(-q * 6) + (q > .25 ? .7 * Math.exp(-(q - .25) * 6) : 0); h.home(0, 0, 5 + 5 * k).size(1.04 + .16 * k); b(T % 3.6 - .4, 74, 166, 40, 30); };
  }],
  78: ['第三年，开始！', g => {
    const F = [[30, 158], [118, 158], [74, 146]].map(([x, y]) => ({ x, y, b: burst(g, ['ht_o', 'st_y', 'ht_y', 'st_b'], 20, 9, 1.8) })), up = flow(g, ['ht_o', 'ht_y'], 12, 9, 2.4, (s, u, a, b, i) => s.at(74 + 44 * (a - .5) + 4 * sin(u * 8), 172 - 46 * u, 6 + 34 * u).size(pop(u * 4))), hug = put(g, 'p78_hug', 0, .5, .95), pup = put(g, 'pup_up', 27, .5, .95), fish = put(g, 'fish_up', 27, .5, .95);
    return T => { F.forEach(({ x, y, b }, i) => b((T - .4 - i * .7) % 3.3, x, y, 34, 38)); up(T); const k = sin(T * 4); hug.home(0, 0, 5).size(1.05).turn(.035 * k); hug.scale.y *= 1 + .035 * k; [[pup, 32, 0], [fish, 122, .45]].forEach(([s, x, d]) => { const h = abs(sin((T - d) * 2.8)); s.at(x, 202 - 13 * h, 9 + 6 * h).turn(.1 * sin((T - d) * 2.8)).size(pop((T - .3 - d) / .5)); }); };
  }]
};
// 小铃铛：每一页都先摇一摇
function bell(g, p) {
  const b = info.bells[p]; if (!b) return () => {}; const s = put(g, 'bell', b[2] * 1.12, .5, .1), a = [1, -1].map(() => put(g, 'arc_y', 13, .5, 1.154)), y = b[1] - b[2] * .5;
  return T => { const t = T % 5, k = Math.exp(-t * 1.5); s.at(b[0], y, 3 + 2 * k).turn(.55 * k * sin(t * 13)); a.forEach((m, i) => m.at(b[0], b[1], 4).turn((i ? 1 : -1) * 1.4).size(1.15 + .25 * sin(t * 13)).fade(t < 1.6 ? k * 1.3 : 0)); };
}
export function scenes({ movie, only }) {
  return (only || PAGES).map(p => {
    order = 1; const group = new THREE.Group(), o = { page: p, group, t: 0, on: false };
    if (p === 72) {
      const t = new THREE.VideoTexture(movie); t.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.012, 1.012 * 9 / 16), new THREE.MeshBasicMaterial({ map: t })); m.renderOrder = 0; m.visible = false; group.add(m);
      const fly = many(group, ['ht_o', 'st_y'], 18, 9); o.say = '进游戏了！';
      o.tick = () => { if (movie.readyState >= 2 && movie.currentTime > 0 && movie.duration > 10) m.visible = true; const e = movie.currentTime - 40.9; fly.forEach((s, i) => { const q = e - i * .11; if (q < 0 || q > 2.6) return s.fade(0); const a = i / 18 * TAU * 2.4, r = .1 + .42 * smooth(q / 1.6); s.position.set(cos(a) * r * 1.15, .08 + sin(a) * r * .8 + q * .05, .05 + .28 * smooth(q / 1.4)); s.turn(a + q).size(pop(q / .35)).fade(1 - smooth((q - 1.7) / .9)); }); };
      return o;
    }
    const g = new THREE.Group(), [say, make] = build[p], c = CROP[p]; group.add(g);
    if (c) { const k = 900 / (c[2] - c[0]); g.scale.setScalar(k); g.position.set((450 - (c[0] + c[2]) / 2) / (c[2] - c[0]), ((c[1] + c[3]) / 2 - 450 * H / W) / (c[2] - c[0]), 0); }
    let f = null; o.say = say; o.tick = T => { if (!f) { order = 1; faces = info.faces[p] || []; f = run(bell(g, p), make(g)); } f(T); }; return o;   // 第一次看到这页才搭
  });
}

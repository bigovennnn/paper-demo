// 会动的书：扫书页看动画。素材都是加密的，钥匙只在二维码链接的 # 后面，浏览器不会把它发给服务器。
import * as THREE from './lib/three.module.js';
import { scenes, preload, PAGES } from './scenes.js';
import { tune } from './engine.js';

const $ = id => document.getElementById(id);
const movie = $('movie');
const args = new URLSearchParams(location.hash.slice(1));
const inWeChat = /MicroMessenger/i.test(navigator.userAgent);
const HINT = '对准有小铃铛的书页', MOVIE = PAGES.indexOf(72);
const TWINS = new Set([1, 62, 2, 12, 21, 26, 73, 36, 47, 77, 32, 63].map(p => PAGES.indexOf(p)));   // 用了同一张照片的页，要认得更仔细
const BLANK = 'data:video/mp4;base64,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NCBjaHJvbWFfbWU9MSB0cmVsbGlzPTIgOHg4ZGN0PTEgY3FtPTAgZGVhZHpvbmU9MjEsMTEgZmFzdF9wc2tpcD0xIGNocm9tYV9xcF9vZmZzZXQ9LTIgdGhyZWFkcz0xIGxvb2thaGVhZF90aHJlYWRzPTEgc2xpY2VkX3RocmVhZHM9MCBucj0wIGRlY2ltYXRlPTEgaW50ZXJsYWNlZD0wIGJsdXJheV9jb21wYXQ9MCBjb25zdHJhaW5lZF9pbnRyYT0wIGJmcmFtZXM9OCBiX3B5cmFtaWQ9MiBiX2FkYXB0PTIgYl9iaWFzPTAgZGlyZWN0PTMgd2VpZ2h0Yj0xIG9wZW5fZ29wPTAgd2VpZ2h0cD0yIGtleWludD0yNTAga2V5aW50X21pbj0xMCBzY2VuZWN1dD00MCBpbnRyYV9yZWZyZXNoPTAgcmNfbG9va2FoZWFkPTYwIHJjPWNyZiBtYnRyZWU9MSBjcmY9MjMuMCBxY29tcD0wLjYwIHFwbWluPTAgcXBtYXg9NjkgcXBzdGVwPTQgaXBfcmF0aW89MS40MCBhcT0xOjEuMDAAgAAAAA9liIEAB//+92ifApteYbkAAAAJQZoITYhv//7g3gIATGF2YzYyLjI4LjEwMgACMEAOAAAACAGeECchv7qBARggBwEYIAcBGCAHARggBwEYIAcBGCAHARggBw==';
const GZ = 'DecompressionStream' in window;                 // 老手机不会解压，就用没压缩的那份
let MindARThree = null, camError = '', videoReady = false, videoBusy = false, videoPct = 0, onGame = false;
let files = null, mind = null, playing = false, ended = false, targetSeen = -1, hintTimer = 0;

const say = (t, ms) => { clearTimeout(hintTimer); $('hint').textContent = t; $('hint').classList.remove('off'); if (ms) hintTimer = setTimeout(() => $('hint').classList.add('off'), ms); };

async function key() {
  const k = args.get('k');
  if (!k) throw new Error('nokey');
  const raw = Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
}
async function fetchBytes(url, on) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('net');
  const total = +r.headers.get('content-length') || 0;
  if (!r.body || !total) { const b = new Uint8Array(await r.arrayBuffer()); on(1); return b; }
  const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; on(Math.min(n / total, 1)); }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}
const open = async (k, b) => crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, k, b.subarray(12));

// 先下载识别数据，准备好就能点“开始”；视频比较大，在后台接着下载
async function prepare() {
  const k = await key();
  loadVideo(k);
  let a = 0, b = 0; const bar = () => { $('bar').style.width = Math.round((a * .85 + b * .15) * 95) + '%'; };
  const [t] = await Promise.all([
    fetchBytes(GZ ? 'data/t.bin' : 'data/t0.bin', x => { a = x; bar(); }).then(b => open(k, b))
      .then(b => GZ ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b),
    import('./lib/mindar-image-three.prod.js').then(m => { MindARThree = m.MindARThree; }),
    fetchBytes('data/a.bin', x => { b = x; bar(); }).then(b => open(k, b)).then(art)
  ]);
  files = { mind: URL.createObjectURL(new Blob([t])) };
  $('go').disabled = false; $('goText').textContent = '开始'; $('bar').style.width = '0';
}
// 贴纸包：开头 12 个字节是三段的长度，然后是位置表和两张大图
function art(buf) {
  const n = new Uint32Array(buf.slice(0, 12)); let o = 12; const cut = l => { const p = buf.slice(o, o + l); o += l; return p; };
  const json = JSON.parse(new TextDecoder().decode(cut(n[0])));
  return preload([n[1], n[2]].map(l => URL.createObjectURL(new Blob([cut(l)], { type: 'image/webp' }))), json);
}
function showVideoState(failed) {
  const wait = failed ? '视频没下载好，点这里重试' : '视频下载中 ' + videoPct + '%';
  $('only').hidden = false; $('only').textContent = videoReady ? '不用摄像头，直接看视频' : wait;
  $('full').textContent = videoReady ? '全屏看视频' : wait;
  if (onGame && !videoReady) say(failed ? '视频没下载好，点下面重试' : '视频还在路上，' + videoPct + '%');
}
async function loadVideo(k) {
  if (videoBusy || videoReady) return;
  videoBusy = true; videoPct = 0; showVideoState();
  try {
    const v = await fetchBytes('data/v.bin', x => { const p = Math.floor(x * 100); if (p !== videoPct) { videoPct = p; showVideoState(); } }).then(b => open(k, b));
    videoReady = true; ended = false;
    movie.src = URL.createObjectURL(new Blob([v], { type: 'video/mp4' })); movie.load();
    showVideoState(); if (onGame) { playing = true; movie.play().catch(() => {}); say('进游戏了！', 2600); }
  } catch (e) { console.warn('视频没有加载成功', e); showVideoState(true); }
  videoBusy = false;
}

function fail(e) {
  const m = e && e.message;
  $('goText').textContent = '再试一次'; $('go').disabled = false; $('bar').style.width = '0';
  if (m === 'nokey' || (e && e.name === 'OperationError') || (e && e.name === 'InvalidCharacterError')) $('note').textContent = '这个链接不完整，请重新扫书里的二维码。';
  else if (!window.isSecureContext) $('note').textContent = '这个网址不是 https，摄像头打不开。';
  else $('note').textContent = '没有加载成功，检查一下网络再试。';
}

// 在按钮的点击里先“解锁”视频，之后识别到书页才能带声音自动播放（iPhone 的规定）
function unlock() { if (!videoReady) movie.src = BLANK; movie.muted = false; const p = movie.play(); if (p) p.then(() => { if (!playing) { movie.pause(); movie.currentTime = 0; } }).catch(() => {}); }

function openPlayer() {
  if (!videoReady) { key().then(loadVideo).catch(fail); return; }
  playing = true; $('player').hidden = false; $('intro').hidden = true;
  if (ended || movie.currentTime < .3) { movie.currentTime = 0; ended = false; }
  movie.play().catch(() => {}); $('back').textContent = mind ? '回到书里' : '返回';
}
function closePlayer() { playing = false; movie.pause(); $('player').hidden = true; if (!mind) $('intro').hidden = false; }

// 默认的摄像头分辨率太低，画面会糊；这里请求 720p
function sharperCamera() {
  const md = navigator.mediaDevices; if (!md || !md.getUserMedia || md.__hd) return;
  const old = md.getUserMedia.bind(md);
  md.getUserMedia = c => old({ ...c, video: { ...(c.video === true ? {} : c.video), width: { ideal: 1280 }, height: { ideal: 720 } } }).catch(e => { camError = e.name; if (e.name === 'OverconstrainedError') return old(c); throw e; });
  md.__hd = true;
}

async function startAR() {
  $('go').disabled = true; $('goText').textContent = '正在打开摄像头…'; $('note').textContent = '';
  unlock(); camError = '';
  let m;
  try {
    sharperCamera();
    m = new MindARThree({ container: $('ar'), imageTargetSrc: files.mind, maxTrack: 1, uiLoading: 'no', uiScanning: 'no', uiError: 'no', filterMinCF: .0005, filterBeta: 200, warmupTolerance: 3, missTolerance: 5 });
    m.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const clock = new THREE.Clock();
    const list = scenes({ THREE, movie });
    list.forEach((s, i) => {
      const a = m.addAnchor(i); a.group.add(s.group);
      a.onTargetFound = () => { targetSeen = i; s.t = 0; s.on = true; if (s.found) s.found(); if (i === MOVIE) { onGame = true; if (!videoReady) return showVideoState(); playing = true; if (ended) { movie.currentTime = 0; ended = false; } movie.play().catch(() => {}); } say(s.say, 2600); };
      a.onTargetLost = () => { s.on = false; if (i === MOVIE) onGame = false; if (i === MOVIE && $('player').hidden) { playing = false; movie.pause(); } if (targetSeen === i) targetSeen = -1; setTimeout(() => { if (targetSeen < 0) say(HINT); }, 1500); };
    });
    await m.start();
    const c = m.controller, few = c.tracker.trackingKeyframeList.map((k, i) => k.points.length < 8 ? i : -1).filter(i => i >= 0);
    tune(c, { free: new Set(few), twin: TWINS });
    mind = m; $('intro').hidden = true; $('hud').hidden = false; say(HINT);
    m.renderer.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), .05); for (const s of list) if (s.on) { s.t += dt; s.tick(s.t, dt); } m.renderer.render(m.scene, m.camera); });
    window.__ar = { m, list };
  } catch (e) {
    console.warn('AR 启动失败', e);
    try { m && m.video && m.video.srcObject && m.video.srcObject.getTracks().forEach(t => t.stop()); } catch (_) {}
    $('ar').replaceChildren();
    $('go').disabled = false; $('goText').textContent = '再试一次';
    $('note').textContent = inWeChat ? '微信里打不开摄像头。点右上角“…”，选“在浏览器打开”，或者直接看视频。'
      : camError === 'NotFoundError' ? '这台设备没有摄像头，可以直接看视频。'
      : camError === 'NotAllowedError' ? '没有拿到摄像头。刷新这个页面，再选“允许”，或者直接看视频。'
      : '摄像头没有打开，再试一次，或者直接看视频。';
  }
}

$('go').onclick = () => files ? startAR() : (($('note').textContent = ''), ($('go').disabled = true), ($('goText').textContent = '正在准备…'), prepare().catch(fail));
$('only').onclick = openPlayer; $('full').onclick = openPlayer; $('back').onclick = closePlayer;
$('again').onclick = () => { movie.currentTime = 0; ended = false; movie.play().catch(() => {}); };
$('snd').onclick = () => { movie.muted = !movie.muted; $('snd').textContent = movie.muted ? '声音：关' : '声音：开'; $('snd').setAttribute('aria-pressed', String(!movie.muted)); };
movie.onclick = () => movie.paused ? movie.play() : movie.pause();
movie.onended = () => { if (!videoReady) return; ended = true; if ($('player').hidden) say('还有别的页会动，去找找看'); };
document.addEventListener('visibilitychange', () => { if (document.hidden) movie.pause(); else if (playing && !ended) movie.play().catch(() => {}); });
prepare().catch(fail);

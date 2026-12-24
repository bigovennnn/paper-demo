// 让几十页放在一起也认得快：先比最常见的远近，按翻书的顺序排队，认错的页跳过；
// 跟踪点太少的页（free）不用图块跟踪，每一帧直接用特征点重新定位；
// 纸面发灰、灯光暗时：先把对比度拉回来再找特征点，跟踪前轻轻抹平噪点
const NEAR = [1, 2];                                          // 六档尺寸里最常用的两档
const post = Worker.prototype.postMessage;
Worker.prototype.postMessage = function (d, ...rest) {        // 每页拆成两份：常用档、其余档
  if (d && d.type === 'setup' && d.matchingDataList) {
    const L = d.matchingDataList, pick = (m, f) => m.filter((_, i) => NEAR.includes(i) === f);
    d = { ...d, matchingDataList: [...L.map(m => pick(m, true)), ...L.map(m => pick(m, false))] };
  }
  return post.call(this, d, ...rest);
};

export function tune(c, { free = new Set(), twin = new Set(), fit = .2, log = null } = {}) {
  const n = c.markerDimensions.length, skip = new Map(), crops = [4, 1, 7, 4, 3, 5, 4, 0, 8, 2, 6];
  let last = 0, turn = 0, crop = 0, miss = 0, cand = null;
  const raw = c._workerMatch.bind(c);
  const match = async (f, ids, far) => { const r = await raw(f, ids.map(i => far ? i + n : i)); if (r.targetIndex >= n) r.targetIndex -= n; return r; };
  const near = i => i >= last ? i - last : (last - i) * 1.5;
  let gain = 1, seen = 0;                                      // 画面越灰，拉得越多（最多 2.2 倍）
  const light = async inputT => {
    if (seen++ % 8) return;
    const m = inputT.mean(), d = inputT.sub(m), q = d.square(), v = q.mean(), sd = Math.sqrt((await v.data())[0]);
    [m, d, q, v].forEach(x => x.dispose());
    gain = Math.min(2.2, Math.max(1, 40 / Math.max(sd, 1)));
  };
  const look = (inputT, k) => {
    c.cropDetector.lastRandomIndex = k;
    if (gain < 1.15) return c.cropDetector.detectMoving(inputT).featurePoints;
    const m = inputT.mean(), a = inputT.sub(m), b = a.mul(gain), t = b.add(128), f = c.cropDetector.detectMoving(t).featurePoints;
    [m, a, b, t].forEach(x => x.dispose()); return f;
  };

  const plain = c.tracker.track.bind(c.tracker), SOFT = [0, 5, 3];
  let soft = 0, rest = 0;                                      // 对上的点太少时换一档平滑试试，哪档对得多就用哪档
  const trackAt = (inputT, m, i, k) => {
    if (!SOFT[k]) return plain(inputT, m, i);
    const e = inputT.expandDims(2), q = e.avgPool([SOFT[k], SOFT[k]], 1, 'same'), t = q.squeeze([2]), r = plain(t, m, i);
    [e, q, t].forEach(x => x.dispose()); return r;
  };
  c.tracker.track = (inputT, m, i) => {
    let r = trackAt(inputT, m, i, soft);
    const all = c.tracker.trackingKeyframeList[i].points.length;
    if (r.worldCoords.length >= Math.max(6, all * .4) || rest-- > 0) return r;
    const k = (soft + 1) % SOFT.length, s = trackAt(inputT, m, i, k);
    if (s.worldCoords.length > r.worldCoords.length + 1) { soft = k; r = s; } else rest = 3;
    return r;
  };
  const none = { targetIndex: -1, modelViewTransform: null };
  const spots = (m, i) => { const [w, h] = c.markerDimensions[i]; return [[.5, .5], [.25, .3], [.75, .7]].map(([u, v]) => { const p = m.map(r => r[0] * u * w + r[1] * v * h + r[3]); return [p[0] / p[2], p[1] / p[2], p[2]]; }); };
  const same = (a, b, i) => { const A = spots(a, i), B = spots(b, i); return A.every((p, k) => Math.hypot(p[0] - B[k][0], p[1] - B[k][1]) < .09 && Math.abs(p[2] / B[k][2] - 1) < .25); };

  let jump = 0;                                                // 位置突然跳开时先不信，连着几次都这样才跟过去；平时和上一帧取中间
  const calm = (a, b, i, k = .5) => { if (!same(a, b, i)) { if (++jump < 3) return a; jump = 0; return b; } jump = 0; return a.map((w, y) => w.map((v, x) => v * k + b[y][x] * (1 - k))); };

  c._detectAndMatch = async (inputT, ids) => {
    await light(inputT);
    const now = performance.now(), again = cand && now - cand.t < 900 ? cand : null, f = look(inputT, crops[crop++ % crops.length]);
    if (f.length < 8) return none;
    let r = none;
    if (again) { r = await match(f, [again.i], false); if (r.targetIndex === -1) r = await match(f, [again.i], true); }
    if (r.targetIndex === -1) {
      const list = ids.filter(i => !(skip.get(i) > now)).sort((a, b) => near(a) - near(b)), far = turn++ % 3 === 2, t = performance.now();
      r = await match(f, list, far);
      if (log) log.push([performance.now() - t, list.length, f.length, r.targetIndex, far]);
    } else if (log) log.push([0, 1, f.length, r.targetIndex, false]);
    if (r.targetIndex === -1) return none;
    const i = r.targetIndex;
    if (!free.has(i)) {
      const got = c.tracker.track(inputT, r.modelViewTransform, i).worldCoords.length, all = c.tracker.trackingKeyframeList[i].points.length;
      if (log) log.at(-1).push(got, all);
      if (got < Math.max(4, all * fit)) {                     // 对上的点不够：同一页连着两次、位置也一样才算
        const old = again && again.i === i ? again : null;
        if (!(old && same(old.m, r.modelViewTransform, i) && got + old.got >= (twin.has(i) ? 7 : 3))) {
          const tries = old ? old.tries + 1 : 1;
          cand = { i, m: r.modelViewTransform, t: now, got: Math.max(got, old ? old.got : 0), tries };
          if (tries > (twin.has(i) ? 3 : 5)) { cand = null; skip.set(i, now + 500); }
          return none;
        }
      }
    }
    cand = null; last = i; miss = 0; return r;
  };

  const track = c._trackAndUpdate.bind(c);
  c._trackAndUpdate = async (inputT, m, i) => {
    await light(inputT);
    if (!free.has(i)) { const r = await track(inputT, m, i); if (r) { miss = 0; return calm(m, r, i, .35); } }
    const [p, q] = miss % 2 ? [3, 5] : [1, 7], f = look(inputT, p).concat(look(inputT, q));   // 跟丢了就用特征点重新定位这一页：两块拼起来看，更稳
    if (f.length >= 8) {
      let r = await match(f, [i], false); if (r.targetIndex === -1) r = await match(f, [i], true);
      if (r.targetIndex !== -1) { miss = 0; return calm(m, r.modelViewTransform, i); }
    }
    return ++miss > 3 ? null : m;
  };
}

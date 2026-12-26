// 셋째: 그림 파일 색칠 (img/color/tpNN.png, 부모가 준 선 그림). 누른 칸 안에만 크레용처럼 문질러 칠하고, 절반쯤 칠하면 나머지를 물결처럼 채움. 작은 칸은 톡 하면 바로(옆을 톡 해도 화면 24점 안이면). 🔍 1~3배·✋/두 손가락으로 움직이기
// 그림을 늘리려면 img/color/ 에 tp25.png… 를 넣고 COUNT 를 늘림. 흰 바탕 + 검은 선이어야 함
import { $app, route, go } from './db.js';
import { colorCell } from './sticker.js'; // 그날 20칸 칠하면 스티커
import { COLORS, palette, bindPalette } from './color.js';
import { region, fillAll, stroke, waveOrder, paint, nearSmall, SMALL } from './color-paint.js';
import { sfx } from './sfx.js';

const COUNT = 58;
const src = n => `img/color/tp${String(n).padStart(2, '0')}.png`;
const key = n => 'colorimg_' + n;

export const imgTiles = () => Array.from({ length: COUNT }, (_, i) => i + 1).map(n =>
  `<button class="card tile pic-tile" data-img-n="${n}"><img class="pic" loading="lazy" alt="색칠 그림 ${n}"
    src="${localStorage.getItem(key(n)) || src(n)}"></button>`).join('');
export const bindImgTiles = () => $app().querySelectorAll('[data-img-n]').forEach(b =>
  b.onclick = () => go('colorimg', +b.dataset.imgN));

route('colorimg', n => {
  let rgb = hex(COLORS[0][0]);
  $app().innerHTML = `
    <header class="top">
      <button class="btn ghost small" id="back" aria-label="그림 고르기">⬅️</button><b>🎨 ${n}번 그림</b>
      <button class="btn ghost small ctool" id="zoom" style="margin-left:auto" aria-label="크게 보기">🔍</button>
      <button class="btn ghost small ctool" id="hand" aria-label="그림 움직이기" aria-pressed="false" hidden>✋</button>
      <button class="btn ghost small" id="undo" aria-label="되돌리기">↩️</button>
      <button class="btn ghost small" id="clear" aria-label="처음부터">🗑</button>
    </header>
    <div class="cpage"><div class="cstage" id="st"><canvas id="cv" class="canvas"></canvas></div>${palette()}</div>`;
  const cv = document.getElementById('cv'), ctx = cv.getContext('2d', { willReadFrequently: true });
  const undo = [];
  let line, W, H, img, R = null, done = null, cnt = 0, last = null, busy = false;
  const base = new Image();
  base.onload = () => {
    W = cv.width = base.width; H = cv.height = base.height;
    ctx.drawImage(base, 0, 0);
    const d = ctx.getImageData(0, 0, W, H).data;
    line = new Uint8Array(W * H);
    const ink = ctx.createImageData(W, H); // 선만 있는 그림: 저장된 예전 작품 위에 새로 이은 선을 다시 그림
    for (let i = 0; i < line.length; i++) if (d[i * 4] < 128) { line[i] = 1; ink.data[i * 4 + 3] = 255; }
    const saved = localStorage.getItem(key(n));
    if (saved) {
      const s = new Image();
      s.onload = () => {
        ctx.drawImage(s, 0, 0);
        const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
        c.getContext('2d').putImageData(ink, 0, 0);
        ctx.drawImage(c, 0, 0);
      };
      s.src = saved;
    }
  };
  base.src = src(n);

  const at = (cx, cy) => { const r = cv.getBoundingClientRect(); return [Math.floor((cx - r.left) * W / r.width), Math.floor((cy - r.top) * H / r.height)]; };
  const snap = () => { undo.push(ctx.getImageData(0, 0, W, H)); if (undo.length > 10) undo.shift(); };
  const filled = () => { sfx('sparkle'); colorCell(); save(); };
  // 크게 보기·움직이기: 보이는 크기만 바꿈(저장 그림 크기는 그대로). 그림 가운데를 기준으로 z배, (tx,ty) 만큼 옮김
  const st = document.getElementById('st'), zb = document.getElementById('zoom'), hb = document.getElementById('hand');
  const pts = new Map(); // 닿은 손가락: id → [x, y]
  let z = 1, tx = 0, ty = 0, hand = false, nopaint = false, g = null, tap = null;
  const setHand = on => { hand = on; hb.classList.toggle('on', on); hb.setAttribute('aria-pressed', on); };
  const view = () => {
    const mx = cv.offsetWidth * (z - 1) / 2, my = cv.offsetHeight * (z - 1) / 2; // 끝에서 멈춤: 원래 자리 밖으로 안 나감
    tx = Math.max(-mx, Math.min(mx, tx)); ty = Math.max(-my, Math.min(my, ty));
    cv.style.transform = z === 1 ? '' : `translate(${tx}px,${ty}px) scale(${z})`;
    hb.hidden = z === 1;
    if (z === 1) setHand(false);
  };
  new ResizeObserver(view).observe(st); // 화면을 돌려도 끝 맞춤
  zb.onclick = () => { const z1 = z >= 3 ? 1 : Math.floor(z) + 1; tx *= z1 / z; ty *= z1 / z; z = z1; view(); };
  hb.onclick = () => setHand(!hand);
  const mid = () => { const v = [...pts.values()], k = v.length; return [v.reduce((a, p) => a + p[0], 0) / k, v.reduce((a, p) => a + p[1], 0) / k, k > 1 ? Math.hypot(v[0][0] - v[1][0], v[0][1] - v[1][1]) : 0]; };
  const startG = () => { // 지금 손가락들로 움직이기 시작: 손가락 아래 그림 자리(u)를 기억
    const r = st.getBoundingClientRect(), [cx, cy, d] = mid(), ox = r.left + r.width / 2, oy = r.top + r.height / 2;
    g = { ox, oy, d, z0: z, u: [(cx - ox - tx) / z, (cy - oy - ty) / z] };
  };
  const moveG = () => {
    const [cx, cy, d] = mid();
    if (g.d && d) z = Math.max(1, Math.min(3, g.z0 * d / g.d));
    tx = cx - g.ox - z * g.u[0]; ty = cy - g.oy - z * g.u[1];
    view();
  };
  // 한 손가락: 거의 안 움직이고 떼면 "톡"(작은 칸 쉽게), 8점 넘게 움직이면 처음 누른 칸을 문질러 칠하기
  st.onpointerdown = e => {
    try { st.setPointerCapture(e.pointerId); } catch { /* 이미 떨어진 손가락 */ }
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size > 1 || hand) { // 두 번째 손가락: 첫 손가락이 칠하던 것은 없던 일로(되돌리기에도 안 남김)
      if (R && !busy) { ctx.putImageData(undo.pop(), 0, 0); R = null; }
      tap = null; nopaint = true; return startG();
    }
    if (!line || busy) return;
    const [x, y] = at(e.clientX, e.clientY);
    tap = { sx: e.clientX, sy: e.clientY, x, y, R: region(line, W, H, x, y) };
  };
  st.onpointermove = e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (nopaint) return g && moveG();
    if (tap && !tap.moved && Math.hypot(e.clientX - tap.sx, e.clientY - tap.sy) >= 8) drag();
    move(e);
  };
  const drag = () => {
    const t = tap; tap = null;
    if (!t.R) return;
    if (t.R.list.length <= SMALL) { t.moved = true; tap = t; return; } // 작은 칸은 손 뗄 때 채움
    snap(); img = ctx.getImageData(0, 0, W, H);
    R = t.R; done = new Uint8Array(W * H); cnt = 0; last = [t.x, t.y];
  };
  const move = e => {
    if (!R || busy) return;
    const [x, y] = at(e.clientX, e.clientY), s = stroke(img.data, W, H, R, done, last[0], last[1], x, y, rgb);
    last = [x, y]; cnt += s.n;
    if (s.n) ctx.putImageData(img, 0, 0, ...s.box);
    if (cnt >= R.list.length * 0.5) wave();
  };
  const press = () => { // 톡: 누른 칸이 작으면 그 칸, 아니면 화면 24점 안의 안 칠한 작은 칸 중 가장 가까운 것, 없으면 붓 한 번
    const t = tap; tap = null;
    const d = ctx.getImageData(0, 0, W, H).data, k = W / cv.getBoundingClientRect().width;
    const white = R => R.list.filter(p => d[p * 4] === 255 && d[p * 4 + 1] === 255 && d[p * 4 + 2] === 255).length * 2 >= R.list.length;
    const S = t.R && t.R.list.length <= SMALL ? t.R : nearSmall(line, W, H, t.x, t.y, Math.round(24 * k), R => !white(R));
    if (!S && !t.R) return;
    snap(); img = ctx.getImageData(0, 0, W, H);
    if (S) { fillAll(img.data, S, rgb); ctx.putImageData(img, 0, 0); return filled(); }
    R = t.R; done = new Uint8Array(W * H); cnt = 0; last = [t.x, t.y];
    cnt += stroke(img.data, W, H, R, done, t.x, t.y, t.x, t.y, rgb).n;
    ctx.putImageData(img, 0, 0);
    up();
  };
  const up = () => {
    if (!R || busy) return;
    if (cnt >= R.list.length * 0.4) return wave();
    R = null; save();
  };
  st.onpointerup = st.onpointercancel = e => {
    if (!pts.delete(e.pointerId)) return;
    if (nopaint) { if (pts.size) startG(); else { nopaint = false; g = null; } return; }
    if (tap) return e.type === 'pointerup' ? press() : (tap = null);
    up();
  };
  function wave() {
    busy = true;
    const order = waveOrder(W, R, done), t0 = performance.now(), c = rgb;
    let i = 0;
    const step = now => {
      const end = Math.min(order.length, Math.ceil(order.length * (now - t0) / 500)); // 0.5초
      for (; i < end; i++) paint(img.data, order[i], c);
      ctx.putImageData(img, 0, 0);
      if (i < order.length) return requestAnimationFrame(step);
      busy = false; R = null; filled();
    };
    requestAnimationFrame(step);
  }
  const save = () => {
    try { localStorage.setItem(key(n), cv.toDataURL('image/png')); } catch { /* 저장 공간이 꽉 차면 이번 것만 저장 안 됨 */ }
  };
  bindPalette(c => { rgb = hex(c); setHand(false); }); // 색을 고르면 칠하기로
  document.getElementById('back').onclick = () => go('color');
  document.getElementById('undo').onclick = () => { if (undo.length && !busy) { ctx.putImageData(undo.pop(), 0, 0); save(); } };
  document.getElementById('clear').onclick = () => {
    if (!confirm('처음부터 다시 칠할까요?')) return;
    localStorage.removeItem(key(n));
    go('colorimg', n);
  };
});

const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));

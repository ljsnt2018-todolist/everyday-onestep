// 셋째: 그림 파일 색칠 (img/color/tpNN.png, 부모가 준 선 그림). 누른 칸 안에만 크레용처럼 문질러 칠하고, 절반쯤 칠하면 나머지를 물결처럼 채움. 작은 칸은 누르면 바로
// 그림을 늘리려면 img/color/ 에 tp25.png… 를 넣고 COUNT 를 늘림. 흰 바탕 + 검은 선이어야 함
import { $app, route, go } from './db.js';
import { colorCell } from './sticker.js'; // 그날 20칸 칠하면 스티커
import { COLORS, palette, bindPalette } from './color.js';
import { region, fillAll, stroke, waveOrder, paint, SMALL } from './color-paint.js';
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
      <button class="btn ghost small" id="undo" style="margin-left:auto" aria-label="되돌리기">↩️</button>
      <button class="btn ghost small" id="clear" aria-label="처음부터">🗑</button>
    </header>
    <canvas id="cv" class="canvas"></canvas>
    ${palette()}`;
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

  const at = e => { const r = cv.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) * W / r.width), Math.floor((e.clientY - r.top) * H / r.height)]; };
  const snap = () => { undo.push(ctx.getImageData(0, 0, W, H)); if (undo.length > 10) undo.shift(); };
  // 누른 칸 안에만 문질러 칠하기. 칸의 절반쯤 칠하면(손 뗄 때는 40%) 나머지는 물결처럼 채움
  cv.onpointerdown = e => {
    if (!line || busy) return;
    const [x, y] = at(e);
    R = region(line, W, H, x, y);
    if (!R) return;
    snap();
    img = ctx.getImageData(0, 0, W, H);
    if (R.list.length <= SMALL) { fillAll(img.data, R, rgb); ctx.putImageData(img, 0, 0); R = null; sfx('sparkle'); colorCell(); return save(); }
    cv.setPointerCapture(e.pointerId);
    done = new Uint8Array(W * H); cnt = 0; last = [x, y];
    move(e);
  };
  const move = e => {
    if (!R || busy) return;
    const [x, y] = at(e), s = stroke(img.data, W, H, R, done, last[0], last[1], x, y, rgb);
    last = [x, y]; cnt += s.n;
    if (s.n) ctx.putImageData(img, 0, 0, ...s.box);
    if (cnt >= R.list.length * 0.5) wave();
  };
  cv.onpointermove = move;
  cv.onpointerup = cv.onpointercancel = () => {
    if (!R || busy) return;
    if (cnt >= R.list.length * 0.4) return wave();
    R = null; save();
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
      busy = false; R = null; sfx('sparkle'); colorCell(); save();
    };
    requestAnimationFrame(step);
  }
  const save = () => {
    try { localStorage.setItem(key(n), cv.toDataURL('image/png')); } catch { /* 저장 공간이 꽉 차면 이번 것만 저장 안 됨 */ }
  };
  bindPalette(c => { rgb = hex(c); });
  document.getElementById('back').onclick = () => go('color');
  document.getElementById('undo').onclick = () => { if (undo.length && !busy) { ctx.putImageData(undo.pop(), 0, 0); save(); } };
  document.getElementById('clear').onclick = () => {
    if (!confirm('처음부터 다시 칠할까요?')) return;
    localStorage.removeItem(key(n));
    go('colorimg', n);
  };
});

const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));

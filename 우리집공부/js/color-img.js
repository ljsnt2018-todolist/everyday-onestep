// 셋째: 그림 파일 색칠 (img/color/tpNN.png, 부모가 준 선 그림). 누른 곳의 빈 칸을 골라 둔 색으로 채움(채우기 통)
// 그림을 늘리려면 img/color/ 에 tp25.png… 를 넣고 COUNT 를 늘림. 흰 바탕 + 검은 선이어야 함
import { $app, route, go } from './db.js';
import { COLORS, palette, bindPalette } from './color.js';

const COUNT = 24;
const src = n => `img/color/tp${String(n).padStart(2, '0')}.png`;
const key = n => 'colorimg_' + n;

export const imgTiles = () => Array.from({ length: COUNT }, (_, i) => i + 1).map(n =>
  `<button class="card tile pic-tile" data-img-n="${n}"><img class="pic" loading="lazy" alt="색칠 그림 ${n}"
    src="${localStorage.getItem(key(n)) || src(n)}"></button>`).join('');
export const bindImgTiles = () => $app().querySelectorAll('[data-img-n]').forEach(b =>
  b.onclick = () => go('colorimg', +b.dataset.imgN));

// 선(검은 칸)을 벽으로 보고, (x,y) 에서 이어진 빈 칸을 모두 색칠. 반환: 칠한 칸 수
export function fill(data, line, w, h, x, y, rgb) {
  let start = y * w + x;
  if (line[start]) { // 선을 눌렀으면 가까운 빈 칸 찾기
    start = -1;
    for (let r = 1; r <= 6 && start < 0; r++)
      for (let dy = -r; dy <= r && start < 0; dy++)
        for (let dx = -r; dx <= r; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx >= 0 && yy >= 0 && xx < w && yy < h && !line[yy * w + xx]) { start = yy * w + xx; break; }
        }
    if (start < 0) return 0;
  }
  const seen = new Uint8Array(w * h), stack = [start];
  let count = 0;
  seen[start] = 1;
  while (stack.length) {
    const p = stack.pop(), px = p % w;
    data[p * 4] = rgb[0]; data[p * 4 + 1] = rgb[1]; data[p * 4 + 2] = rgb[2]; data[p * 4 + 3] = 255;
    count++;
    for (const q of [p - w, p + w, px > 0 ? p - 1 : -1, px < w - 1 ? p + 1 : -1])
      if (q >= 0 && q < w * h && !seen[q] && !line[q]) { seen[q] = 1; stack.push(q); }
  }
  return count;
}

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
  let line;
  const base = new Image();
  base.onload = () => {
    cv.width = base.width; cv.height = base.height;
    ctx.drawImage(base, 0, 0);
    const d = ctx.getImageData(0, 0, cv.width, cv.height).data;
    line = new Uint8Array(cv.width * cv.height);
    for (let i = 0; i < line.length; i++) line[i] = d[i * 4] < 128 ? 1 : 0;
    const saved = localStorage.getItem(key(n));
    if (saved) { const s = new Image(); s.onload = () => ctx.drawImage(s, 0, 0); s.src = saved; }
  };
  base.src = src(n);

  cv.onclick = e => {
    if (!line) return;
    const r = cv.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left) * cv.width / r.width), y = Math.floor((e.clientY - r.top) * cv.height / r.height);
    const img = ctx.getImageData(0, 0, cv.width, cv.height);
    undo.push(new ImageData(new Uint8ClampedArray(img.data), cv.width));
    if (undo.length > 10) undo.shift();
    if (fill(img.data, line, cv.width, cv.height, x, y, rgb)) { ctx.putImageData(img, 0, 0); save(); }
  };
  const save = () => {
    try { localStorage.setItem(key(n), cv.toDataURL('image/png')); } catch { /* 저장 공간이 꽉 차면 이번 것만 저장 안 됨 */ }
  };
  bindPalette(c => { rgb = hex(c); });
  document.getElementById('back').onclick = () => go('color');
  document.getElementById('undo').onclick = () => { if (undo.length) { ctx.putImageData(undo.pop(), 0, 0); save(); } };
  document.getElementById('clear').onclick = () => {
    if (!confirm('처음부터 다시 칠할까요?')) return;
    localStorage.removeItem(key(n));
    go('colorimg', n);
  };
});

const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));

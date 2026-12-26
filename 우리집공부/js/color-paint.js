// 색칠 계산: 선(검은 점)을 벽으로 본 이어진 빈 칸 찾기, 칸 안에만 둥근 붓 칠하기, 칠한 곳에서 물결처럼 나머지 채우기
export const SMALL = 1500; // 이보다 작은 칸(눈동자·작은 별)은 누르면 바로 채움
export const BRUSH = 16;   // 붓 반지름(캔버스 점). 셋째 손가락 굵기쯤

// (x,y) 에서 이어진 빈 칸. 선을 눌렀으면 6점 안의 가까운 빈 칸. 반환: { list: 칸의 점 번호들, inR: 칸이면 1 } 또는 null
export function region(line, w, h, x, y) {
  let start = y * w + x;
  if (x < 0 || y < 0 || x >= w || y >= h) return null;
  if (line[start]) {
    start = -1;
    for (let r = 1; r <= 6 && start < 0; r++)
      for (let dy = -r; dy <= r && start < 0; dy++)
        for (let dx = -r; dx <= r; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx >= 0 && yy >= 0 && xx < w && yy < h && !line[yy * w + xx]) { start = yy * w + xx; break; }
        }
    if (start < 0) return null;
  }
  const inR = new Uint8Array(w * h), list = [start];
  inR[start] = 1;
  for (let i = 0; i < list.length; i++) {
    const p = list[i], px = p % w;
    for (const q of [p - w, p + w, px > 0 ? p - 1 : -1, px < w - 1 ? p + 1 : -1])
      if (q >= 0 && q < w * h && !inR[q] && !line[q]) { inR[q] = 1; list.push(q); }
  }
  return { list, inR };
}

const put = (data, p, rgb) => { data[p * 4] = rgb[0]; data[p * 4 + 1] = rgb[1]; data[p * 4 + 2] = rgb[2]; data[p * 4 + 3] = 255; };

// 칸 전체를 한 번에 칠하기 (작은 칸)
export function fillAll(data, R, rgb) { for (const p of R.list) put(data, p, rgb); }

// (x0,y0)→(x1,y1) 선을 따라 둥근 붓 찍기. 칸 안 + 아직 안 칠한 점만. 반환: 새로 칠한 점 수와 고친 네모(dirty)
export function stroke(data, w, h, R, done, x0, y0, x1, y1, rgb, r = BRUSH) {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (r / 2)));
  let n = 0;
  for (let s = 0; s <= steps; s++) {
    const cx = Math.round(x0 + (x1 - x0) * s / steps), cy = Math.round(y0 + (y1 - y0) * s / steps);
    for (let dy = -r; dy <= r; dy++) {
      const y = cy + dy;
      if (y < 0 || y >= h) continue;
      const span = Math.floor(Math.sqrt(r * r - dy * dy));
      for (let x = Math.max(0, cx - span); x <= Math.min(w - 1, cx + span); x++) {
        const p = y * w + x;
        if (R.inR[p] && !done[p]) { done[p] = 1; put(data, p, rgb); n++; }
      }
    }
  }
  return { n, box: [Math.min(x0, x1) - r, Math.min(y0, y1) - r, Math.abs(x1 - x0) + 2 * r + 1, Math.abs(y1 - y0) + 2 * r + 1] };
}

// 칠한 점에서 가까운 순서로 남은 점 줄 세우기 (여러 곳에서 동시에 퍼지는 물결)
export function waveOrder(w, R, done) {
  const seen = new Uint8Array(done), order = [];
  const q = R.list.filter(p => done[p]);
  for (let i = 0; i < q.length; i++) {
    const p = q[i], px = p % w;
    for (const nb of [p - w, p + w, px > 0 ? p - 1 : -1, px < w - 1 ? p + 1 : -1])
      if (nb >= 0 && R.inR[nb] && !seen[nb]) { seen[nb] = 1; q.push(nb); order.push(nb); }
  }
  return order;
}

export const paint = put;

// 톡 한 곳 (x,y) 에서 반지름 r 안의 작은 칸(30점~SMALL) 중 가장 가까운 것. skip(R) 이 참이면 건너뜀(이미 칠한 칸). 없으면 null
export function nearSmall(line, w, h, x, y, r, skip) {
  const offs = [];
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r) offs.push([dx, dy, dx * dx + dy * dy]);
  offs.sort((a, b) => a[2] - b[2]); // 가까운 점부터 보면 처음 만난 알맞은 칸이 가장 가까운 칸
  const seen = new Uint8Array(w * h);
  for (const [dx, dy] of offs) {
    const xx = x + dx, yy = y + dy, p = yy * w + xx;
    if (xx < 0 || yy < 0 || xx >= w || yy >= h || line[p] || seen[p]) continue;
    const R = region(line, w, h, xx, yy);
    for (const q of R.list) seen[q] = 1;
    if (R.list.length >= 30 && R.list.length <= SMALL && !skip(R)) return R;
  }
  return null;
}

// 자체 검사: node 로 import('./color-paint.js').then(m => m.selfTest()) → 'ok'
export function selfTest() {
  const w = 100, h = 40, line = new Uint8Array(w * h);
  const box = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x === x0 || x === x1 || y === y0 || y === y1) line[y * w + x] = 1; };
  box(10, 10, 18, 18); // 안쪽 7×7=49점: 작은 칸 (A)
  box(40, 10, 48, 18); // 49점 (B)
  box(70, 10, 73, 13); // 안쪽 2×2=4점: 30점 미만 (C)
  const at = R => R && (R.inR[14 * w + 14] ? 'A' : R.inR[14 * w + 44] ? 'B' : '?');
  const eq = (a, b, m) => { if (a !== b) throw new Error(m + ': ' + a + ' ≠ ' + b); };
  eq(at(nearSmall(line, w, h, 22, 14, 10, () => false)), 'A', '가까운 작은 칸');
  eq(nearSmall(line, w, h, 30, 30, 10, () => false), null, '반지름 밖');
  eq(at(nearSmall(line, w, h, 28, 14, 15, R => R.inR[14 * w + 14])), 'B', '칠한 칸 건너뜀');
  eq(nearSmall(line, w, h, 76, 12, 5, () => false), null, '30점 미만 건너뜀');
  return 'ok';
}

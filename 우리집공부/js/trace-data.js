// 셋째 ☝️ 따라 쓰기: 획 자료와 따라가기 판정. 화면·DB 없는 순수 함수 (화면은 play-trace.js)
// 좌표는 100×100 칸 (y 는 아래로). 획 = 점 목록(시작점 → 끝점), 순서·방향은 초등 1학년 교과서 방식
// 녹음 audio/play/say/: q-trace · q-myname · num-0~10 · ja- · mo- · char- (없으면 기기 목소리)
import { split, pieceVoice, charVoice } from './play-gen2.js';

// 타원 호: 각도(도)는 화면 기준, 늘어나면 시계 방향·줄면 시계 반대 방향
const arc = (cx, cy, rx, ry, a0, a1) => {
  const n = Math.max(8, Math.round(Math.abs(a1 - a0) / 8));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  });
};
const O = (cx, cy, r, ry = r) => arc(cx, cy, r, ry, -90, -450); // 위에서 시작해 시계 반대 방향 한 바퀴

export const GLYPH = {
  0: [arc(50, 50, 24, 38, -90, -450)],
  1: [[[52, 12], [52, 88]]],
  2: [[...arc(50, 32, 23, 20, -165, 35), [27, 88], [76, 88]]],
  3: [[...arc(48, 31, 21, 19, -160, 90), ...arc(48, 69, 24, 19, -90, 160)]],
  4: [[[52, 12], [24, 64], [80, 64]], [[62, 36], [62, 90]]],
  5: [[[33, 12], [33, 47], ...arc(48, 64, 23, 22, -130, 150)], [[33, 12], [74, 12]]],
  6: [[...arc(58, 58, 30, 46, -70, -180), ...arc(50, 66, 22, 22, 180, -180)]],
  7: [[[26, 14], [74, 14], [42, 88]]],
  8: [[...arc(50, 30, 18, 17, -30, -180), ...arc(50, 68, 22, 21, -40, 220), ...arc(50, 30, 18, 17, 30, -30)]],
  9: [[...arc(48, 32, 22, 20, -30, -360), [66, 88]]],
  ㄱ: [[[18, 20], [80, 20], [80, 85]]],
  ㄴ: [[[22, 15], [22, 80], [85, 80]]],
  ㄷ: [[[20, 20], [80, 20]], [[20, 20], [20, 80], [84, 80]]],
  ㄹ: [[[20, 16], [78, 16], [78, 48]], [[20, 48], [78, 48]], [[20, 48], [20, 84], [82, 84]]],
  ㅁ: [[[22, 18], [22, 82]], [[22, 18], [78, 18], [78, 82]], [[22, 82], [78, 82]]],
  ㅂ: [[[24, 14], [24, 84]], [[76, 14], [76, 84]], [[24, 48], [76, 48]], [[24, 84], [76, 84]]],
  ㅅ: [[[52, 14], [16, 86]], [[40, 40], [86, 86]]],
  ㅇ: [O(50, 50, 32)],
  ㅈ: [[[18, 18], [78, 18], [22, 86]], [[54, 46], [86, 86]]],
  ㅊ: [[[50, 4], [50, 16]], [[18, 26], [78, 26], [22, 88]], [[54, 54], [86, 88]]],
  ㅋ: [[[18, 18], [80, 18], [80, 86]], [[18, 52], [80, 52]]],
  ㅌ: [[[20, 18], [80, 18]], [[20, 50], [80, 50]], [[20, 18], [20, 82], [84, 82]]],
  ㅍ: [[[16, 18], [84, 18]], [[36, 18], [34, 82]], [[64, 18], [66, 82]], [[14, 82], [86, 82]]],
  ㅎ: [[[50, 4], [50, 16]], [[20, 26], [80, 26]], O(50, 64, 24, 22)],
  ㅣ: [[[50, 10], [50, 90]]],
  ㅡ: [[[10, 50], [90, 50]]],
  ㅏ: [[[42, 10], [42, 90]], [[42, 50], [76, 50]]],
  ㅑ: [[[42, 10], [42, 90]], [[42, 38], [76, 38]], [[42, 62], [76, 62]]],
  ㅓ: [[[24, 50], [58, 50]], [[58, 10], [58, 90]]],
  ㅕ: [[[24, 38], [58, 38]], [[24, 62], [58, 62]], [[58, 10], [58, 90]]],
  ㅗ: [[[50, 30], [50, 60]], [[10, 60], [90, 60]]],
  ㅛ: [[[38, 30], [38, 60]], [[62, 30], [62, 60]], [[10, 60], [90, 60]]],
  ㅜ: [[[10, 40], [90, 40]], [[50, 40], [50, 72]]],
  ㅠ: [[[10, 40], [90, 40]], [[38, 40], [38, 72]], [[62, 40], [62, 72]]],
  // 이름에만 나오는 모음
  ㅐ: [[[34, 10], [34, 90]], [[34, 50], [60, 50]], [[60, 10], [60, 90]]],
  ㅒ: [[[34, 10], [34, 90]], [[34, 38], [60, 38]], [[34, 62], [60, 62]], [[60, 10], [60, 90]]],
  ㅔ: [[[20, 50], [44, 50]], [[44, 10], [44, 90]], [[66, 10], [66, 90]]],
  ㅖ: [[[20, 38], [44, 38]], [[20, 62], [44, 62]], [[44, 10], [44, 90]], [[66, 10], [66, 90]]],
};
export const COUNT = { 4: 2, 5: 2, 8: 1, ㅁ: 3, ㅂ: 4, ㄹ: 3, ㅌ: 3, ㅈ: 2, ㅊ: 3, ㅋ: 2, ㅎ: 3, ㅍ: 4, ㅇ: 1, ㅏ: 2, ㅓ: 2, ㅗ: 2, ㅜ: 2 };

// 획들의 바깥 네모를 칸 [x0,y0,x1,y1] 에 맞춤. 가로·세로 늘림 차이는 1.6배까지 (찌그러지지 않게)
function fit(strokes, [x0, y0, x1, y1]) {
  const all = strokes.flat(), xs = all.map(p => p[0]), ys = all.map(p => p[1]);
  const bx = Math.min(...xs), by = Math.min(...ys), bw = Math.max(...xs) - bx, bh = Math.max(...ys) - by;
  let sx = bw ? (x1 - x0) / bw : Infinity, sy = bh ? (y1 - y0) / bh : Infinity;
  if (sx === Infinity) sx = sy; if (sy === Infinity) sy = sx;
  if (sx > sy * 1.6) sx = sy * 1.6; if (sy > sx * 1.6) sy = sx * 1.6;
  const ox = (x0 + x1 - bw * sx) / 2, oy = (y0 + y1 - bh * sy) / 2;
  return strokes.map(s => s.map(([x, y]) => [ox + (x - bx) * sx, oy + (y - by) * sy]));
}
const halves = ([x0, y0, x1, y1]) => { const m = (x0 + x1) / 2, g = (x1 - x0) * 0.04; return [[x0, y0, m - g, y1], [m + g, y0, x1, y1]]; };
// 쌍자음·겹받침: 두 조각을 나란히
const DOUBLE = { ㄲ: 'ㄱㄱ', ㄸ: 'ㄷㄷ', ㅃ: 'ㅂㅂ', ㅆ: 'ㅅㅅ', ㅉ: 'ㅈㅈ', ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ' };
const jamo = (j, box) => DOUBLE[j] ? halves(box).flatMap((b, i) => fit(GLYPH[DOUBLE[j][i]], b)) : fit(GLYPH[j], box);
// 겹모음: 가로 모음 + 세로 모음
const MIX = { ㅘ: 'ㅗㅏ', ㅙ: 'ㅗㅐ', ㅚ: 'ㅗㅣ', ㅝ: 'ㅜㅓ', ㅞ: 'ㅜㅔ', ㅟ: 'ㅜㅣ', ㅢ: 'ㅡㅣ' };
const FLAT = 'ㅗㅛㅜㅠㅡ';
// 글자 칸 배치: 세로 모음은 옆, 가로 모음은 아래, 받침은 맨 아래
// 세로 모음 옆 ㄱ·ㅋ: 교과서처럼 아래로 가며 왼쪽으로 비스듬히 (ㅏ 기둥에 붙어 보이지 않게)
const SIDE = {
  ㄱ: [[[16, 20], [80, 20], [76, 48], [54, 88]]],
  ㅋ: [[[16, 20], [80, 20], [76, 48], [54, 88]], [[18, 54], [73, 54]]],
};
// 칸 사이는 선 굵기(6)보다 넓게
const BOX = {
  V: [[8, 18, 44, 82], [58, 6, 90, 94]], VJ: [[10, 8, 44, 46], [58, 4, 88, 56], [18, 64, 82, 94]],
  H: [[22, 8, 78, 44], [8, 54, 92, 80]], HJ: [[26, 2, 74, 26], [10, 34, 90, 50], [22, 60, 78, 96]],
  C: [[10, 8, 46, 40], [6, 48, 64, 74], [74, 4, 92, 94]], CJ: [[12, 2, 44, 24], [8, 32, 64, 48], [74, 2, 92, 54], [20, 62, 80, 96]],
};
// 글자 → [첫소리 획들, 모음 획들, 받침 획들]
export function parts(ch) {
  const [c, v, j] = split(ch), t = (MIX[v] ? 'C' : FLAT.includes(v) ? 'H' : 'V') + (j ? 'J' : ''), b = BOX[t];
  const vs = MIX[v] ? [...fit(GLYPH[MIX[v][0]], b[1]), ...fit(GLYPH[MIX[v][1]], b[2])] : fit(GLYPH[v], b[1]);
  return [t[0] === 'V' && SIDE[c] ? fit(SIDE[c], b[0]) : jamo(c, b[0]), vs, j ? jamo(j, b[b.length - 1]) : []];
}
export const syllable = ch => parts(ch).flat();
export function strokesOf(ch) {
  if (ch === '10') return [...fit(GLYPH[1], [8, 10, 40, 90]), ...fit(GLYPH[0], [44, 10, 94, 90])];
  if (GLYPH[ch]) return GLYPH[ch];
  return ch >= '가' && ch <= '힣' ? syllable(ch) : null;
}

// 획을 1칸 간격 점으로 (판정용)
export function resample(s, step = 1) {
  const out = [s[0]];
  for (let k = 1; k < s.length; k++) {
    const [ax, ay] = s[k - 1], [bx, by] = s[k], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step));
    for (let i = 1; i <= n; i++) out.push([ax + (bx - ax) * i / n, ay + (by - ay) * i / n]);
  }
  return out;
}
// 따라가기 st = { i: 채운 데까지(점 번호), on: 길 위에 있음, p: 지난 손가락 }. tol = 너그러운 거리(칸)
// 손가락이 길 위에 있고 길 방향으로 움직일 때만, 움직인 만큼 앞으로 채움. 길을 벗어나면(또는 새로 누르면) 채운 끝 근처로 돌아와야 다시 채움
// → 시작점에서 시작, 순서대로만. 거꾸로·끝점 누르기·크게 건너뛰기·가로질러 문지르기는 안 채워짐
export function advance(pts, st, [x, y], tol) {
  const d = j => Math.hypot(pts[j][0] - x, pts[j][1] - y), T = Math.ceil(tol), last = pts.length - 1;
  if (!st.on) { st.p = [x, y]; if (d(st.i) > tol) return st; st.on = true; }
  // 길 위에 있나: 채운 끝 조금 뒤 ~ 앞 3tol 안에 tol 보다 가까운 점이 있으면
  let near = false, best = -1;
  for (let j = Math.max(0, st.i - T); j <= Math.min(last, st.i + 3 * T); j++) {
    const dj = d(j);
    if (dj <= tol) near = true;
    // 앞쪽으로 가며 처음 만나는 가장 가까운 곳 (3·8 처럼 길이 겹치는 곳에서 뒤 길로 건너뛰지 않게)
    // (채운 끝 자체는 빼고: 꺾여 되돌아오는 곳에서 들어온 길에 붙잡히지 않게)
    if (best < 0 && j > st.i && dj <= tol && d(j - 1) >= dj && (j === last || d(j + 1) > dj)) best = j;
  }
  if (!near) { st.on = false; return st; }
  // 움직임은 tol/4 이상 모였을 때 한 번에 봄 (잔떨림에 흔들리지 않게)
  const m = [x - st.p[0], y - st.p[1]], ml = Math.hypot(...m);
  if (ml < Math.min(tol, last) / 4) return st;
  st.p = [x, y];
  if (best <= st.i) return st;
  // 길 방향으로 움직일 때만(70° 안쪽), 움직인 만큼만 (가로질러 문지르면 안 채워짐)
  // 방향 = 채운 끝에서 손가락이 있는 길 위 점까지 (꺾이는 곳에서도 맞음)
  const tx = pts[best][0] - pts[st.i][0], ty = pts[best][1] - pts[st.i][1];
  const along = (m[0] * tx + m[1] * ty) / (Math.hypot(tx, ty) || 1);
  // 짧은 획(tol 의 3배 이하)은 떨림이 획보다 커서 앞으로 움직이기만 하면 됨
  if (last <= 3 * tol) { if (along > 0) st.i = best; }
  else if (along >= 0.35 * ml) st.i = Math.min(best, st.i + Math.ceil(along * 1.5 + 1));
  return st;
}
export const doneAt = (pts, tol) => pts.length - 1 - Math.ceil(Math.min(tol, pts.length / 4)); // 끝까지 tol(짧은 획은 1/4) 남으면 다 씀 (끝점은 너그럽게)

// ── 문제 ──
const DIGIT = ['영', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구', '십'];
const POOL = {
  1: [...'123456789', ...'ㄱㄴㄷㅅㅇㅁ', ...'ㅣㅡㅏㅓㅗㅜ'],
  2: [...'0123456789', '10', ...'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ', ...'ㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ'],
  3: [...'가나다라마바사아자차카타파하거고구기노누니도리머모무버보비셔소수스오우유이지초츠코토티포피호'],
};
export const voiceOf = ch => /^\d+$/.test(ch) ? [`say/num-${ch}`, DIGIT[+ch]] : ch >= '가' ? charVoice(ch) : pieceVoice(ch);
// avoid: 최근에 쓴 글자(word) → 다시 안 냄
export function makeTrace(level = 1, rnd = Math.random, avoid = new Set()) {
  const pool = POOL[level] || POOL[1], fresh = pool.filter(c => !avoid.has(`trace-${c}`));
  const ch = (fresh.length ? fresh : pool)[Math.floor(rnd() * (fresh.length ? fresh : pool).length)];
  return { kind: 'trace', word: `trace-${ch}`, chars: [ch], say: '손가락으로 따라 써 봐요', lang: 'ko-KR',
    voice: [voiceOf(ch), ['say/q-trace', '손가락으로 따라 써 봐요', 300]] };
}
// 내 이름: 한글 글자만 (없으면 null → 버튼 숨김)
export function makeName(nick) {
  const chars = [...String(nick || '')].filter(c => c >= '가' && c <= '힣');
  return chars.length ? { kind: 'trace', word: 'trace-name', chars, name: true, say: '내 이름을 써 봐요', lang: 'ko-KR',
    voice: [['', chars.join(''), 0, 'ko-KR'], ['say/q-myname', '내 이름을 써 봐요', 300]] } : null;
}
export const levelPool = lv => POOL[lv];

// 획 하나를 손가락 점들로 따라가 봄 (null = 손 떼고 새로 누름) → 채운 마지막 번호
export function run(pts, finger, tol, st = { i: 0, on: false }) {
  let last = null;
  for (const p of finger) {
    if (!p) { last = null; st.on = false; st.p = null; continue; }
    // 손가락 사이를 tol/4 간격으로 메워 판정 (화면도 똑같이)
    const sub = last ? Math.max(1, Math.ceil(Math.hypot(p[0] - last[0], p[1] - last[1]) / (tol / 4))) : 1;
    for (let k = 1; k <= sub; k++) advance(pts, st, last ? [last[0] + (p[0] - last[0]) * k / sub, last[1] + (p[1] - last[1]) * k / sub] : p, tol);
    last = p;
  }
  return st.i;
}
// node -e "globalThis.window={};globalThis.navigator={};import('./js/trace-data.js').then(m=>console.log(m.selfTest()))"
// 판 500px 이면 1칸 = 5px → 너그러운 거리 40px = 8칸, 흔들림 30px = 6칸
export function selfTest(tol = 8, shake = 6) {
  const all = [...new Set([...POOL[1], ...POOL[2], ...POOL[3], ...'ㅐㅒㅔㅖ', '꽃', '뷁', '쀼', '왜', '의', '봄', '삶', '훿'])];
  let rnd = 7;
  const r = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
  for (const ch of all) {
    const ss = strokesOf(ch);
    if (!ss?.length) return `획 없음 ${ch}`;
    if (COUNT[ch] && ss.length !== COUNT[ch]) return `획 수 ${ch} ${ss.length}`;
    if (ss.flat().some(([x, y]) => !(x >= 0 && x <= 100 && y >= 0 && y <= 100))) return `칸 밖 ${ch}`;
    for (const s of ss) {
      const pts = resample(s), end = doneAt(pts, tol);
      if (run(pts, pts, tol) < end) return `그대로 따라가도 안 됨 ${ch}`;
      if (run(pts, [...pts].reverse(), tol) >= end / 2) return `거꾸로 됨 ${ch}`;
      if (run(pts, [pts.at(-1), pts.at(-2)], tol) >= end / 2) return `끝점만 됨 ${ch}`;
      if (pts.length > 40) {
        const a = Math.floor(pts.length * 0.3), b = Math.floor(pts.length * 0.7);
        if (run(pts, [...pts.slice(0, a), null, ...pts.slice(b)], tol) >= end) return `건너뛰기 됨 ${ch}`;
        if (run(pts, [...pts.slice(0, a), null, ...pts.slice(a - 2)], tol) < end) return `손 떼고 이어 쓰기 안 됨 ${ch}`;
      }
      // 30px 흔들림: 천천히 오가는 떨림(±6칸 안) + 잔떨림. 획보다 큰 떨림은 뜻이 없어 아주 짧은 획(글자 속 ㅊ·ㅎ 꼭지)은 획 길이의 1/4 까지만
      const ph = r() * 6, ph2 = r() * 6, sh = Math.min(shake, pts.length / 4);
      const wob = pts.map(([x, y], k) => [x + sh * 0.6 * Math.sin(k / 6 + ph) + (r() - 0.5) * sh * 0.2,
        y + sh * 0.6 * Math.cos(k / 7 + ph2) + (r() - 0.5) * sh * 0.2]);
      if (run(pts, wob, tol) < end) return `흔들리면 안 됨 ${ch}`;
    }
  }
  // 대충 문지르기: 칸 안 아무 데나 15번 쓱쓱 → 글자 전체가 완성되는 일이 거의 없어야 (곧은 한 획 글자 1·ㅣ·ㅡ 도 몇 %)
  let full = 0, tries = 0;
  for (const ch of all) for (let t = 0; t < 20; t++, tries++) if (runGlyph(ch, Array.from({ length: 15 }, () => [r() * 100, r() * 100]), tol)) full++;
  if (full / tries > 0.01) return `문질러서 됨 ${full}/${tries}`;
  // 글자 속 조각끼리 선 굵기(6)+2 보다 가까이 붙지 않음
  const gap = (A, B) => Math.min(...A.flatMap(s => resample(s)).flatMap(([x, y]) => B.flatMap(s => resample(s)).map(([u, w]) => Math.hypot(x - u, y - w))));
  for (const ch of all.filter(c => c >= '가')) {
    const [c, v, j] = parts(ch);
    if (gap(c, v) < 8 || (j.length && Math.min(gap(c, j), gap(v, j)) < 8)) return `조각이 붙음 ${ch} ${gap(c, v).toFixed(1)}`;
  }
  if (makeName('Sam')) return '영어 이름';
  if (makeName('소윤').chars.length !== 2) return '이름';
  return 'ok';
}
// 글자 전체를 한 번에: 획이 끝나면 다음 획 (화면과 같은 순서)
function runGlyph(ch, finger, tol) {
  const ss = strokesOf(ch).map(s => resample(s));
  let k = 0, st = { i: 0, on: false }, last = null;
  for (const p of finger) {
    const sub = last ? Math.max(1, Math.ceil(Math.hypot(p[0] - last[0], p[1] - last[1]) / (tol / 4))) : 1;
    for (let q = 1; q <= sub && k < ss.length; q++) {
      advance(ss[k], st, last ? [last[0] + (p[0] - last[0]) * q / sub, last[1] + (p[1] - last[1]) * q / sub] : p, tol);
      if (st.i >= doneAt(ss[k], tol)) { k++; st = { i: 0, on: false }; }
    }
    last = p;
  }
  return k === ss.length;
}

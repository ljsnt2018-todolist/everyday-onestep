// 셋째 놀이 학습 새 과목: 🔷 도형(shape), 🕐 시계(clock). 그림은 코드로 그린 SVG (파일 없음). 화면·DB 없는 순수 함수
// 녹음: audio/play/say/<이름>.mp3, 없으면 기기 목소리. 필요한 녹음:
//   shape-circle 동그라미 · shape-triangle 세모 · shape-square 네모 · shape-star 별 · shape-heart 하트 · shape-rect 길쭉한 네모
//   q-shape-like 어떤 모양이랑 닮았을까? · q-corner 뾰족한 꼭짓점이 몇 개일까? · q-clock 몇 시일까?
//   clock-find-1 ~ clock-find-12 (한 시를 찾아요 ~ 열두 시를 찾아요)
//   clock-1 ~ clock-12 (한 시 ~ 열두 시) · clock-1-half ~ clock-12-half (한 시 반 ~ 열두 시 반)
//   (q-where 어디 있지? 는 이미 있음)

const pick = (arr, rnd) => arr[Math.floor(rnd() * arr.length)];
const shuffle = (arr, rnd) => arr.map(x => [rnd(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
// 정답 + 서로 다른 오답 n-1개 섞기
const mix = (ans, pool, n, rnd) => shuffle([ans, ...shuffle([...new Set(pool)].filter(x => x !== ans), rnd).slice(0, n - 1)], rnd);
const COLORS = ['#EF4444', '#F59E0B', '#22C55E', '#3B82F6', '#A855F7', '#EC4899'];

// ── 도형 그림 (viewBox 100×100) ──
const poly = (n, r, rot = -90, r2 = 0) => Array.from({ length: r2 ? n * 2 : n }, (_, i) => {
  const a = (rot + i * 360 / (r2 ? n * 2 : n)) * Math.PI / 180, rr = r2 && i % 2 ? r2 : r;
  return `${(50 + rr * Math.cos(a)).toFixed(1)},${(50 + rr * Math.sin(a)).toFixed(1)}`;
}).join(' ');
const SHAPE = {
  circle: ['동그라미', 0, '<circle cx="50" cy="50" r="42"/>'],
  triangle: ['세모', 3, '<polygon points="50,8 94,88 6,88"/>'],
  square: ['네모', 4, '<rect x="12" y="12" width="76" height="76"/>'],
  star: ['별', 5, `<polygon points="${poly(5, 46, -90, 19)}"/>`],
  heart: ['하트', 0, '<path d="M50 88 C20 66 4 48 10 28 C16 10 40 8 50 28 C60 8 84 10 90 28 C96 48 80 66 50 88Z"/>'],
  rect: ['길쭉한 네모', 4, '<rect x="4" y="26" width="92" height="48"/>'],
  pentagon: ['오각형', 5, `<polygon points="${poly(5, 44)}"/>`],
  hexagon: ['육각형', 6, `<polygon points="${poly(6, 44, 0)}"/>`],
};
export const shapeSvg = (id, color) =>
  `<svg class="pic-svg" viewBox="0 0 100 100" fill="${color}" stroke="#1F2937" stroke-width="3" stroke-linejoin="round">${SHAPE[id][2]}</svg>`;

// 2단계: 모양이 닮은 물건 (이모지). 셋째 탭(SM-T380)이 옛 안드로이드라 이모지 12.0 이하만 (🪙 은 13.0 이라 뺌)
const THINGS = {
  circle: ['⚽', '🏀', '🍪', '🍩', '🌕', '🕐', '🍊', '🎯'], triangle: ['🍕', '⛺', '🍙', '📐', '⚠️', '🧀', '🎄'],
  square: ['📺', '🎁', '🖼️', '📦', '🧇', '🎲', '🧊'], rect: ['🚪', '📱', '🍫', '✉️', '💵', '📏'],
};
// 가짓수 (play.js 가 최근 문제를 가짓수의 절반, 많아야 5개 피함)
export const VARIETY = { shape: { 1: 6, 2: Object.values(THINGS).flat().length, 3: 6 }, clock: { 1: 12, 2: 12, 3: 24 }, tens: { 1: 15, 2: 36, 3: 45 } };
const BASIC = ['circle', 'triangle', 'square', 'rect'];
// 네모와 길쭉한 네모는 같이 보기로 안 냄 (헷갈림)
const okWith = ans => BASIC.filter(s => !(ans === 'square' && s === 'rect') && !(ans === 'rect' && s === 'square'));

export function makeShape(level = 1, rnd = Math.random) {
  const n = 3;
  const color = () => pick(COLORS, rnd);
  if (level === 1) {
    const ans = pick(['circle', 'triangle', 'square', 'star', 'heart', 'rect'], rnd);
    const pool = Object.keys(SHAPE).filter(s => !['pentagon', 'hexagon'].includes(s) && !(ans === 'square' && s === 'rect') && !(ans === 'rect' && s === 'square'));
    const list = mix(ans, pool, n, rnd);
    return { kind: 'shape', html: true, say: `${SHAPE[ans][0]} 어디 있지?`, prompt: '🔊', word: `shape-${ans}`,
      voice: [[`say/shape-${ans}`, SHAPE[ans][0]], ['say/q-where', '어디 있지?', 300]], after: [[`say/shape-${ans}`, SHAPE[ans][0]]],
      choices: list.map(s => shapeSvg(s, color())), answer: list.indexOf(ans) };
  }
  if (level === 2) {
    const ans = pick(Object.keys(THINGS), rnd), thing = pick(THINGS[ans], rnd);
    const list = mix(ans, okWith(ans), n, rnd);
    return { kind: 'shape', html: true, say: '어떤 모양이랑 닮았을까?', prompt: `<span class="big-emo">${thing}</span>`, word: thing,
      voice: [['say/q-shape-like', '어떤 모양이랑 닮았을까?']], after: [[`say/shape-${ans}`, SHAPE[ans][0]]],
      choices: list.map(s => shapeSvg(s, color())), answer: list.indexOf(ans) };
  }
  const ans = pick(['triangle', 'square', 'rect', 'star', 'pentagon', 'hexagon'], rnd), k = SHAPE[ans][1];
  const list = mix(k, [3, 4, 5, 6], n, rnd);
  return { kind: 'shape', html: true, say: '뾰족한 꼭짓점이 몇 개일까?', prompt: shapeSvg(ans, color()).replace('pic-svg', 'pic-svg big'), word: `corner-${ans}`,
    voice: [['say/q-corner', '뾰족한 꼭짓점이 몇 개일까?']], after: [[`say/num-${k}`, String(k)]],
    choices: list.map(String), answer: list.indexOf(k) };
}

// ── 시계 그림: 숫자 1~12 크게, 짧고 굵은 시침(파랑), 길고 가는 분침(빨강) ──
export function clockSvg(h, half = false) {
  const nums = Array.from({ length: 12 }, (_, i) => {
    const a = (i + 1) * 30 * Math.PI / 180;
    return `<text x="${(100 + 76 * Math.sin(a)).toFixed(1)}" y="${(100 - 76 * Math.cos(a)).toFixed(1)}">${i + 1}</text>`;
  }).join('');
  const hand = (deg, len, w, c) => {
    const a = deg * Math.PI / 180;
    return `<line x1="100" y1="100" x2="${(100 + len * Math.sin(a)).toFixed(1)}" y2="${(100 - len * Math.cos(a)).toFixed(1)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
  };
  return `<svg class="pic-svg clock" viewBox="0 0 200 200"><circle cx="100" cy="100" r="94" fill="#fff" stroke="#1F2937" stroke-width="6"/>`
    + `<g font-size="24" font-weight="800" fill="#1F2937" text-anchor="middle" dominant-baseline="central" font-family="sans-serif">${nums}</g>`
    + hand((h % 12) * 30 + (half ? 15 : 0), 40, 11, '#1E40AF') + hand(half ? 180 : 0, 58, 6, '#DC2626')
    + '<circle cx="100" cy="100" r="8" fill="#1F2937"/></svg>';
}
const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
const text = (h, half) => `${h}시${half ? ' 반' : ''}`;
const timeVoice = (h, half) => [`say/clock-${h}${half ? '-half' : ''}`, text(h, half)];

// 1단계: 정각 시계 → "몇 시일까?" 글자 답 3개 / 2단계: "3시를 찾아요" → 시계 3개 / 3단계: 반(30분)도 섞어 글자 답
export function makeClock(level = 1, rnd = Math.random) {
  const h = pick(HOURS, rnd);
  if (level === 2) {
    const list = mix(h, HOURS, 3, rnd);
    return { kind: 'clock', html: true, say: `${h}시를 찾아요`, prompt: '🔊', word: `clock-${h}`,
      voice: [[`say/clock-find-${h}`, `${h}시를 찾아요`]], after: [timeVoice(h, false)],
      choices: list.map(x => clockSvg(x)), answer: list.indexOf(h) };
  }
  const half = level === 3 && rnd() < 0.5;
  const next = h % 12 + 1;
  // 반: 시침이 두 숫자 사이라 앞 시·뒤 시를 헷갈리기 쉬움 → 그 둘을 오답으로
  const opts = half ? [[h, true], [next, true], [h, false]] : mix(h, HOURS, 3, rnd).map(x => [x, false]);
  const list = shuffle(opts, rnd);
  return { kind: 'clock', html: true, read: true, say: '몇 시일까?', prompt: clockSvg(h, half).replace('pic-svg', 'pic-svg big'), word: `clock-${h}${half ? 'h' : ''}`,
    voice: [['say/q-clock', '몇 시일까?']], after: [timeVoice(h, half)],
    choices: list.map(([x, f]) => text(x, f)), cv: list.map(([x, f]) => timeVoice(x, f)),
    answer: list.findIndex(([x, f]) => x === h && f === half) };
}

// node -e "import('./js/play-gen3.js').then(m=>console.log(m.selfTest()))"
export function selfTest() {
  for (let i = 0; i < 300; i++) for (const lv of [1, 2, 3]) for (const p of [makeShape(lv), makeClock(lv)]) {
    if (p.answer < 0 || new Set(p.choices).size !== p.choices.length || p.choices.length !== 3) return `틀림 ${p.kind} ${lv} ${JSON.stringify(p.choices)}`;
  }
  return 'ok';
}

// 셋째: 색칠 놀이(그림 칸을 눌러 색 채우기, 기기에 저장) + 자유 그리기
// 그림을 늘리려면 PICS 에 [이름, SVG 도형들] 을 더함. class="f" 인 도형이 색칠 칸 (뒤에 쓴 것이 위에 그려짐)
import { $app, route, go } from './db.js';
import { imgTiles, bindImgTiles } from './color-img.js';

export const COLORS = [
  ['#EF4444', '빨강'], ['#F97316', '주황'], ['#FACC15', '노랑'], ['#22C55E', '초록'], ['#38BDF8', '하늘색'],
  ['#3B82F6', '파랑'], ['#A855F7', '보라'], ['#EC4899', '분홍'], ['#92400E', '갈색'], ['#111827', '검정'], ['#FFFFFF', '하양'],
  ['#F9A8D4', '연분홍'], ['#FDE68A', '연노랑'], ['#C4B5FD', '연보라'], ['#A5F3FC', '연하늘'], ['#FDBA74', '살구색'],
];

const PICS = [
  ['🏠 집', `
    <rect class="f" x="2" y="170" width="196" height="28"/>
    <circle class="f" cx="165" cy="35" r="20"/>
    <rect class="f" x="40" y="90" width="110" height="80"/>
    <polygon class="f" points="30,95 95,35 160,95"/>
    <rect class="f" x="80" y="125" width="30" height="45"/>
    <rect class="f" x="50" y="105" width="22" height="22"/>
    <rect class="f" x="120" y="105" width="22" height="22"/>`],
  ['🐟 물고기', `
    <rect class="f" x="2" y="2" width="196" height="196"/>
    <polygon class="f" points="140,100 185,70 185,130"/>
    <polygon class="f" points="85,70 105,40 118,72"/>
    <ellipse class="f" cx="95" cy="100" rx="55" ry="35"/>
    <circle class="f" cx="70" cy="92" r="8"/>
    <circle class="f" cx="40" cy="50" r="8"/>
    <circle class="f" cx="28" cy="28" r="5"/>`],
  ['🌸 꽃', `
    <polygon class="f" points="60,165 140,165 130,198 70,198"/>
    <rect class="f" x="95" y="95" width="10" height="70"/>
    <ellipse class="f" cx="75" cy="140" rx="20" ry="9"/>
    <ellipse class="f" cx="125" cy="125" rx="20" ry="9"/>
    <circle class="f" cx="100" cy="40" r="22"/>
    <circle class="f" cx="129" cy="61" r="22"/>
    <circle class="f" cx="118" cy="95" r="22"/>
    <circle class="f" cx="82" cy="95" r="22"/>
    <circle class="f" cx="71" cy="61" r="22"/>
    <circle class="f" cx="100" cy="68" r="16"/>`],
  ['🚗 자동차', `
    <rect class="f" x="2" y="165" width="196" height="33"/>
    <polygon class="f" points="55,100 75,62 135,62 155,100"/>
    <rect class="f" x="20" y="98" width="160" height="52" rx="10"/>
    <polygon class="f" points="70,98 83,70 103,70 103,98"/>
    <polygon class="f" points="110,98 110,70 128,70 142,98"/>
    <circle class="f" cx="60" cy="152" r="18"/>
    <circle class="f" cx="140" cy="152" r="18"/>
    <circle class="f" cx="60" cy="152" r="7"/>
    <circle class="f" cx="140" cy="152" r="7"/>`],
  ['🦋 나비', `
    <path d="M96 58 Q85 30 75 25 M104 58 Q115 30 125 25" fill="none" stroke="#222" stroke-width="3"/>
    <ellipse class="f" cx="65" cy="75" rx="35" ry="30"/>
    <ellipse class="f" cx="135" cy="75" rx="35" ry="30"/>
    <ellipse class="f" cx="72" cy="132" rx="25" ry="22"/>
    <ellipse class="f" cx="128" cy="132" rx="25" ry="22"/>
    <circle class="f" cx="62" cy="72" r="11"/>
    <circle class="f" cx="138" cy="72" r="11"/>
    <ellipse class="f" cx="100" cy="102" rx="8" ry="45"/>`],
  ['🍦 아이스크림', `
    <polygon class="f" points="70,110 130,110 100,192"/>
    <circle class="f" cx="78" cy="100" r="25"/>
    <circle class="f" cx="122" cy="100" r="25"/>
    <circle class="f" cx="100" cy="70" r="27"/>
    <circle class="f" cx="100" cy="36" r="9"/>`],
];

const svg = (i, cls) => `<svg viewBox="0 0 200 200" class="pic ${cls}">${PICS[i][1]}</svg>`;
export const palette = () => `<div class="palette">${COLORS.map(([c, n], i) =>
  `<button class="dot${i === 0 ? ' on' : ''}" style="background:${c}" data-c="${c}" data-n="${n}" aria-label="${n}"></button>`).join('')}</div>`;

// 팔레트 고르기 → 색 이름을 읽어 줌 (색 이름 공부)
export function bindPalette(onPick) {
  $app().querySelector('.palette').onclick = e => {
    const b = e.target.closest('.dot');
    if (!b) return;
    $app().querySelectorAll('.dot').forEach(x => x.classList.toggle('on', x === b));
    onPick(b.dataset.c);
  };
}

route('color', () => {
  $app().innerHTML = `
    <header class="top"><button class="btn ghost small" id="back" aria-label="놀이 고르기">⬅️</button><b>🎨 색칠 놀이</b></header>
    <div class="grid2">
      ${imgTiles()}
      ${PICS.map((p, i) => `<button class="card tile pic-tile" data-i="${i}">${svg(i, '')}<div>${p[0]}</div></button>`).join('')}
      <button class="card tile pic-tile" id="draw"><div style="font-size:64px">🖍</div><div>자유 그리기</div></button>
    </div>`;
  document.getElementById('back').onclick = () => go('play');
  document.getElementById('draw').onclick = () => go('draw');
  $app().querySelectorAll('[data-i]').forEach(b => b.onclick = () => go('colorpage', +b.dataset.i));
  bindImgTiles();
});

route('colorpage', i => {
  const key = 'color_' + i;
  let color = COLORS[0][0];
  $app().innerHTML = `
    <header class="top">
      <button class="btn ghost small" id="back" aria-label="그림 고르기">⬅️</button><b>${PICS[i][0]}</b>
      <button class="btn ghost small" id="clear" style="margin-left:auto" aria-label="처음부터">🗑</button>
    </header>
    <div class="cpage"><div class="cstage">${svg(i, 'big')}</div>${palette()}</div>`;
  const shapes = [...$app().querySelectorAll('.f')];
  const fills = JSON.parse(localStorage.getItem(key) || '[]');
  fills.forEach((c, n) => { if (c && shapes[n]) shapes[n].style.fill = c; });

  bindPalette(c => { color = c; });
  $app().querySelector('svg').onclick = e => {
    const n = shapes.indexOf(e.target);
    if (n < 0) return;
    e.target.style.fill = color;
    fills[n] = color;
    localStorage.setItem(key, JSON.stringify(fills));
  };
  document.getElementById('back').onclick = () => go('color');
  document.getElementById('clear').onclick = () => {
    if (!confirm('처음부터 다시 칠할까요?')) return;
    localStorage.removeItem(key);
    go('colorpage', i);
  };
});

route('draw', () => {
  let color = COLORS[0][0];
  $app().innerHTML = `
    <header class="top">
      <button class="btn ghost small" id="back" aria-label="그림 고르기">⬅️</button><b>🖍 자유 그리기</b>
      <button class="btn ghost small" id="clear" style="margin-left:auto" aria-label="지우기">🗑</button>
    </header>
    <div class="cpage"><div class="cstage" id="st"><canvas id="cv" class="canvas"></canvas></div>${palette()}</div>`;
  const cv = document.getElementById('cv'), st = document.getElementById('st');
  cv.width = st.clientWidth; // 시작할 때 화면 크기로. 화면을 돌리면 비율 그대로 줄여 보임 → pos 가 배율 계산
  cv.height = st.clientHeight;
  const ctx = cv.getContext('2d');
  const white = () => { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); };
  white();
  ctx.lineCap = ctx.lineJoin = 'round';
  let drawing = false;
  const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
  cv.onpointerdown = e => {
    drawing = true;
    cv.setPointerCapture(e.pointerId);
    ctx.strokeStyle = color;
    ctx.lineWidth = color === '#FFFFFF' ? 30 : 12; // 하양은 지우개처럼 굵게
    ctx.beginPath();
    ctx.moveTo(...pos(e));
    ctx.lineTo(...pos(e));
    ctx.stroke();
  };
  cv.onpointermove = e => { if (drawing) { ctx.lineTo(...pos(e)); ctx.stroke(); } };
  cv.onpointerup = cv.onpointercancel = () => { drawing = false; };

  bindPalette(c => { color = c; });
  document.getElementById('back').onclick = () => go('color');
  document.getElementById('clear').onclick = () => { if (confirm('다 지울까요?')) white(); };
});

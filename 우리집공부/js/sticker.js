// 셋째 📒 스티커 모으기. 스티커 그림 img/sticker/<영어>.png (목록 원본: ../../학습 컨텐츠 제작/셋째/스티커도구/stickers.json)
// 받는 법(기기 저장, 아이별): 놀이 하루 목표 처음 채움 1장, 동화책 끝까지 하루 2장까지, 색칠 그날 20칸 1장. 아직 없는 것 중 하나
import { me, $app, esc, today, route, go } from './db.js';
import { speak } from './sound.js';
import { sfx } from './sfx.js';
import { syncProgress } from './progress.js';

export const GROUPS = [
  ['동물 친구', [['아기 고양이', 'kitten'], ['강아지', 'puppy'], ['토끼', 'bunny'], ['곰돌이', 'teddy'], ['판다', 'panda'], ['여우', 'fox'],
    ['펭귄', 'penguin'], ['부엉이', 'owl'], ['고슴도치', 'hedgehog'], ['아기 사자', 'lion'], ['다람쥐', 'squirrel'], ['아기 오리', 'duckling']]],
  ['맛있는 것', [['딸기 케이크', 'cake'], ['컵케이크', 'cupcake'], ['아이스크림', 'icecream'], ['도넛', 'donut'], ['마카롱', 'macaron'], ['막대 사탕', 'lollipop'],
    ['쿠키', 'cookie'], ['푸딩', 'pudding'], ['수박', 'watermelon'], ['팬케이크', 'pancake'], ['솜사탕', 'cottoncandy'], ['딸기 우유', 'milk']]],
  ['반짝 요정', [['요정 날개', 'wings'], ['마법봉', 'wand'], ['왕관', 'crown'], ['하트 보석', 'gem'], ['무지개', 'rainbow'], ['반짝 별', 'star'],
    ['유니콘', 'unicorn'], ['성', 'castle'], ['버섯 집', 'mushroom'], ['반지', 'ring'], ['리본', 'ribbon'], ['요술 거울', 'mirror']]],
  ['하늘 바다', [['해님', 'sun'], ['달님', 'moon'], ['구름', 'cloud'], ['고래', 'whale'], ['돌고래', 'dolphin'], ['문어', 'octopus'],
    ['조개', 'shell'], ['열기구', 'balloon'], ['로켓', 'rocket'], ['비행기', 'airplane'], ['행성', 'planet'], ['해파리', 'jellyfish']]],
];
const ALL = GROUPS.flatMap(([, list]) => list);
const ko = en => ALL.find(s => s[1] === en)?.[0] || en;

const KEY = () => `sticker_${me.profile.id}`, DAY = () => `sticker_${me.profile.id}_${today()}`;
const got = () => JSON.parse(localStorage.getItem(KEY()) || '[]');
const day = () => JSON.parse(localStorage.getItem(DAY()) || '{}');
const saveDay = d => localStorage.setItem(DAY(), JSON.stringify(d));

// 스티커 1장 주기. why: 'play'·'book'·'color', max: 그날 그 이유로 받을 수 있는 수
export function earn(why, max = 1) {
  const d = day();
  if ((d[why] || 0) >= max) return;
  const have = got(), left = ALL.filter(s => !have.includes(s[1]));
  if (!left.length) return; // 48장 다 모음: 더 주지 않음 (스티커북에 "다 모았어요!")
  d[why] = (d[why] || 0) + 1;
  saveDay(d);
  const s = left[Math.floor(Math.random() * left.length)];
  localStorage.setItem(KEY(), JSON.stringify([...have, s[1]]));
  syncProgress();
  pop(s[1], `새 스티커! ${s[0]}`);
}

// 색칠한 칸 세기 (color-img.js 에서 칸을 다 칠할 때마다). 그날 20칸이면 1장
export function colorCell() {
  const d = day();
  d.cells = (d.cells || 0) + 1;
  saveDay(d);
  if (d.cells === 20) earn('color', 1);
}

// 가운데 큰 스티커가 톡 튀어나오는 작은 창. 다른 화면(🎉) 위에 떠 있다가 누르면 닫힘
function pop(en, text) {
  document.querySelector('.stk-pop')?.remove();
  const d = document.createElement('div');
  d.className = 'stk-pop';
  d.innerHTML = `<div><img src="img/sticker/${en}.png" alt=""><b>${esc(text)}</b></div>`;
  d.onclick = () => d.remove();
  document.body.append(d);
  sfx('sparkle');
  setTimeout(() => d.remove(), 6000);
  return d;
}

route('sticker', () => {
  const have = got();
  $app().innerHTML = `
    <header class="top">
      <button class="btn ghost small" id="home" aria-label="처음 화면">🏠</button>
      <b class="who">📒 스티커북</b>
    </header>
    <div class="card center"><b class="stk-n">모은 스티커 ${have.length} / ${ALL.length}</b>
      ${have.length >= ALL.length ? '<div>🎉 다 모았어요!</div>' : ''}</div>
    ${GROUPS.map(([g, list]) => `<h2>${esc(g)}</h2><div class="card stk-grid">${list.map(([k, en]) =>
      `<button class="stk ${have.includes(en) ? 'on' : ''}" data-s="${en}" aria-label="${have.includes(en) ? esc(k) : '아직 없는 스티커'}">
        <img src="img/sticker/${en}.png" alt="" loading="lazy"></button>`).join('')}</div>`).join('')}
    <button class="btn ghost out" id="out" data-img="door"><i class="ico">🚪</i> 나가기</button>`;
  const back = () => go('today', 'room');
  document.getElementById('home').onclick = back;
  document.getElementById('out').onclick = back;
  $app().querySelectorAll('.stk.on').forEach(b => b.onclick = () => {
    pop(b.dataset.s, ko(b.dataset.s));
    speak([[null, ko(b.dataset.s)]]);
  });
});

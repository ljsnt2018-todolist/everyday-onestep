// 셋째: 그림 동화책. 책장 → 한 쪽씩 보기, 문장마다 읽어 주며 색 바꾸기, 다 읽으면 ⭐
import { me, $app, esc, route, go } from './db.js';
import { say, hush } from './play-gen.js';
import { BOOKS } from './books.js';
import { sfx, stopSfx, preloadSfx } from './sfx.js';
import { earn } from './sticker.js';
import { syncProgress } from './progress.js';

const readKey = id => `book_${me.profile.id}_${id}`; // 다 읽은 횟수 (기기 저장)
// 쪽마다 녹음된 음성(audio/book/<id>/<쪽>.mp3)이 있으면 그걸 틀고, 없으면 기기 목소리로 문장마다 읽음
// 역할로 나눈 쪽(s)은 조각마다 audio/book/<id>/<쪽>-<조각>.mp3 와 효과음을 차례로
let snd = null, seq = 0; // seq: 읽기를 멈추거나 다시 시작하면 늘어남 → 지난 읽기 이어 가기 중단
const quiet = () => { seq++; hush(); stopSfx(); if (snd) { snd.pause(); snd = null; } };
const reads = id => +(localStorage.getItem(readKey(id)) || 0);
let auto = true; // true: 읽어 주고 저절로 넘김 / false: 혼자 보기 (소리 없음)
let view = 0;     // 화면이 바뀌면 늘어남 → 지난 쪽의 읽기·넘기기 예약은 무시
// 휙휙 넘기기 막기: 이번에 본 쪽(읽기가 끝났거나 3초 넘게 머문 쪽). 책장·처음부터 다시로 열면 새로 셈, 앞뒤로 오가도 같은 쪽은 한 번
let seen = { id: null, pages: new Set() };
export const enough = (n, total) => n >= Math.ceil(total * 0.8); // 80% 이상 봐야 ⭐·스티커

route('books', () => {
  quiet(); view++;
  $app().innerHTML = `
    <header class="top">
      <button class="btn ghost small" id="home" aria-label="처음 화면">🏠</button>
      <b>📖 동화책</b>
    </header>
    <div class="shelf">
      ${BOOKS.map(b => `<button class="book-tile" data-b="${b.id}">
        <span class="book-cover" data-cover="${b.id}" data-e="${b.e}"></span>
        <b>${esc(b.title)}</b>
        <span class="stars small">${'⭐'.repeat(Math.min(reads(b.id), 5)) || '　'}</span>
      </button>`).join('')}
    </div>`;
  document.getElementById('home').onclick = () => go('today');
  $app().querySelectorAll('[data-b]').forEach(el => el.onclick = () => go('book', { id: el.dataset.b, page: 0, fresh: true }));
  // 표지: 1쪽 그림이 있으면 그 그림
  $app().querySelectorAll('[data-cover]').forEach(el => {
    showPic(el, `img/book/${el.dataset.cover}/1.jpg`, el.dataset.e);
  });
});

route('book', ({ id, page, fresh }) => {
  quiet();
  const v = ++view, alive = () => v === view;
  if (fresh || seen.id !== id) seen = { id, pages: new Set() };
  const look = () => alive() && seen.pages.add(page);
  setTimeout(look, 3000);
  const b = BOOKS.find(x => x.id === id), last = b.pages.length - 1, pg = b.pages[page];
  const parts = pg.s; // [역할, 글] / ['fx', 효과음]
  const lines = parts ? parts.filter(p => p[0] !== 'fx').map(p => p[1] + ' ')
    : pg.t.match(/[^.!?]+[.!?]+["”]?\s*|[^.!?]+$/g) || [pg.t];
  $app().innerHTML = `
    <header class="top">
      <button class="btn ghost small" id="shelf" aria-label="책장">⬅️</button>
      <b class="small">${esc(b.title)}</b>
      <span class="muted small">${page + 1} / ${b.pages.length}</span>
    </header>
    <div class="book-pic" id="pic"></div>
    <p class="book-text" id="txt">${lines.map((l, i) => `<span data-l="${i}">${esc(l)}</span>`).join('')}</p>
    <div class="book-nav">
      <button class="btn ghost" id="prev" ${page ? '' : 'disabled'} aria-label="앞 쪽">◀️</button>
      <button class="btn" id="mode">${auto ? '🔊 읽어 줘' : '🤫 혼자 볼래'}</button>
      <button class="btn ghost" id="next" aria-label="다음 쪽">${page < last ? '▶️' : '⭐'}</button>
    </div>`;

  showPic(document.getElementById('pic'), `img/book/${id}/${page + 1}.jpg`, pg.e);
  if (page < last) new Image().src = `img/book/${id}/${page + 2}.jpg`; // 다음 쪽 그림 미리 받아 두기
  [pg, b.pages[page + 1]].forEach(q => q?.s?.forEach(([w, x]) => w === 'fx' && preloadSfx(x))); // 이 쪽·다음 쪽 효과음도

  const turn = d => {
    if (page + d < 0) return;
    if (page + d > last) return finish(b);
    go('book', { id, page: page + d });
  };
  const mark = i => $app().querySelectorAll('[data-l]').forEach(s => s.classList.toggle('on', +s.dataset.l === i));
  const done = () => { look(); mark(-1); if (auto) setTimeout(() => alive() && auto && turn(1), 1200); };
  // 문장·조각 사이 쉬기: 같은 사람 0.5초, 말하는 역할이 바뀌면 0.8초 (효과음 앞뒤는 안 쉼)
  const GAP = 500, GAP_WHO = 800;
  const tts = (i = 0, my = seq) => {
    if (!alive() || my !== seq) return; // 다른 쪽·화면으로 갔거나 다시 읽기 시작함
    if (i >= lines.length) return done();
    mark(i);
    say(lines[i], 'ko-KR', () => setTimeout(() => tts(i + 1, my), i + 1 < lines.length ? GAP : 0));
  };
  // 조각 k 번째(글 조각으로는 n 번째)부터 차례로: 녹음 → 없으면 기기 목소리, 효과음은 끝날 때까지 기다림
  const play = (my, k = 0, n = 0) => {
    if (!alive() || my !== seq) return;
    if (k >= parts.length) return done();
    const [who, x] = parts[k], next = () => play(my, k + 1, n + (who === 'fx' ? 0 : 1));
    if (who === 'fx') return sfx(x).then(next);
    const before = parts[k - 1]?.[0];
    const gap = !before || before === 'fx' ? 0 : before === who ? GAP : GAP_WHO;
    if (gap) return setTimeout(() => speak(my, who, x, n, next), gap);
    speak(my, who, x, n, next);
  };
  const speak = (my, who, x, n, next) => {
    if (!alive() || my !== seq) return;
    mark(n);
    const a = new Audio(`audio/book/${id}/${page + 1}-${n + 1}.mp3`);
    snd = a;
    let over = false;
    const end = () => { if (!over && snd === a) { over = true; snd = null; next(); } };
    const fallback = () => { if (!over && snd === a) { over = true; snd = null; say(x, 'ko-KR', next); } };
    a.onended = end;
    a.onerror = fallback;
    a.play().catch(fallback);
  };
  const read = () => {
    if (!alive()) return;
    quiet();
    if (parts) return play(seq);
    const a = new Audio(`audio/book/${id}/${page + 1}.mp3`);
    snd = a;
    const fallback = () => { if (snd === a) { snd = null; tts(); } }; // 파일이 없거나 못 틀면 기기 목소리
    // 녹음은 쪽 전체 한 파일 → 글자 수 비율로 지금 읽는 문장 짐작해 색칠
    const total = lines.reduce((n, l) => n + l.length, 0);
    a.ontimeupdate = () => {
      if (!a.duration) return;
      let pos = a.currentTime / a.duration * total, i = 0;
      while (i < lines.length - 1 && pos > lines[i].length) pos -= lines[i++].length;
      mark(i);
    };
    a.onended = () => { if (snd === a && alive()) { snd = null; done(); } };
    a.onerror = fallback;
    a.play().catch(fallback);
  };

  document.getElementById('shelf').onclick = () => go('books');
  document.getElementById('prev').onclick = () => turn(-1);
  document.getElementById('next').onclick = () => turn(1);
  document.getElementById('mode').onclick = () => {
    auto = !auto;
    document.getElementById('mode').textContent = auto ? '🔊 읽어 줘' : '🤫 혼자 볼래';
    if (auto) read(); else { quiet(); mark(-1); }
  };
  // 그림이나 글을 누르면 이 쪽을 다시 읽어 줌
  document.getElementById('txt').onclick = document.getElementById('pic').onclick = () => read();
  // 옆으로 밀어서 넘기기
  let x0 = null;
  const area = $app();
  area.ontouchstart = e => { x0 = e.touches[0].clientX; };
  area.ontouchend = e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 60 && alive()) turn(dx < 0 ? 1 : -1);
  };
  if (auto) read();
});

// 그림을 받는 동안은 비워 두고, 그림이 없을 때만 이모지
function showPic(el, src, emoji) {
  const img = new Image();
  img.onload = () => el.replaceChildren(img);
  img.onerror = () => { el.textContent = emoji; };
  img.src = src;
}

function finish(b) {
  quiet(); view++;
  $app().ontouchstart = $app().ontouchend = null;
  if (!enough(seen.id === b.id ? seen.pages.size : 0, b.pages.length)) { // 너무 빨리 넘김: ⭐·스티커 없이 다시 보기만
    $app().innerHTML = `
    <div class="card center">
      <i class="ico" style="font-size:64px">🐢</i>
      <h2>한 번 더 천천히 볼까?</h2>
      <button class="btn big" id="again">🔁 처음부터 다시</button>
      <button class="btn ghost small" id="shelf" aria-label="책장">📚</button>
    </div>`;
    document.getElementById('again').onclick = () => go('book', { id: b.id, page: 0, fresh: true });
    document.getElementById('shelf').onclick = () => go('books');
    say('한 번 더 천천히 볼까?', 'ko-KR');
    return;
  }
  localStorage.setItem(readKey(b.id), reads(b.id) + 1);
  syncProgress();
  $app().innerHTML = `
    <div class="card center" data-img="party">
      <i class="ico" style="font-size:64px">🎉</i>
      <h2>${esc(b.title)} 다 읽었어요!</h2>
      <div class="stars">${'⭐'.repeat(Math.min(reads(b.id), 5))}</div>
      <button class="btn big" id="again">🔁 처음부터 다시</button>
      <button class="btn ghost" id="shelf">📚 다른 책 볼래</button>
    </div>`;
  document.getElementById('again').onclick = () => go('book', { id: b.id, page: 0, fresh: true });
  document.getElementById('shelf').onclick = () => go('books');
  earn('book', 2); // 스티커 하루 2장까지
}

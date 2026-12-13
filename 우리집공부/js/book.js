// 셋째: 그림 동화책. 책장 → 한 쪽씩 보기, 문장마다 읽어 주며 색 바꾸기, 다 읽으면 ⭐
import { me, $app, esc, route, go } from './db.js';
import { say, hush } from './play-gen.js';
import { BOOKS } from './books.js';

const readKey = id => `book_${me.profile.id}_${id}`; // 다 읽은 횟수 (기기 저장)
const reads = id => +(localStorage.getItem(readKey(id)) || 0);
let auto = true; // true: 읽어 주고 저절로 넘김 / false: 혼자 보기 (소리 없음)
let view = 0;     // 화면이 바뀌면 늘어남 → 지난 쪽의 읽기·넘기기 예약은 무시

route('books', () => {
  hush(); view++;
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
  $app().querySelectorAll('[data-b]').forEach(el => el.onclick = () => go('book', { id: el.dataset.b, page: 0 }));
  // 표지: 1쪽 그림이 있으면 그 그림
  $app().querySelectorAll('[data-cover]').forEach(el => {
    showPic(el, `img/book/${el.dataset.cover}/1.jpg`, el.dataset.e);
  });
});

route('book', ({ id, page }) => {
  hush();
  const v = ++view, alive = () => v === view;
  const b = BOOKS.find(x => x.id === id), last = b.pages.length - 1, pg = b.pages[page];
  const lines = pg.t.match(/[^.!?]+[.!?]+["”]?\s*|[^.!?]+$/g) || [pg.t];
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

  const turn = d => {
    if (page + d < 0) return;
    if (page + d > last) return finish(b);
    go('book', { id, page: page + d });
  };
  const mark = i => $app().querySelectorAll('[data-l]').forEach(s => s.classList.toggle('on', +s.dataset.l === i));
  const read = (i = 0) => {
    if (!alive()) return; // 다른 쪽·화면으로 갔음
    if (i >= lines.length) { mark(-1); if (auto) setTimeout(() => alive() && auto && turn(1), 1200); return; }
    mark(i);
    say(lines[i], 'ko-KR', () => read(i + 1));
  };

  document.getElementById('shelf').onclick = () => go('books');
  document.getElementById('prev').onclick = () => turn(-1);
  document.getElementById('next').onclick = () => turn(1);
  document.getElementById('mode').onclick = () => {
    auto = !auto;
    document.getElementById('mode').textContent = auto ? '🔊 읽어 줘' : '🤫 혼자 볼래';
    if (auto) read(); else { hush(); mark(-1); }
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
  hush(); view++;
  localStorage.setItem(readKey(b.id), reads(b.id) + 1);
  $app().ontouchstart = $app().ontouchend = null;
  $app().innerHTML = `
    <div class="card center" data-img="party">
      <i class="ico" style="font-size:64px">🎉</i>
      <h2>${esc(b.title)} 다 읽었어요!</h2>
      <div class="stars">${'⭐'.repeat(Math.min(reads(b.id), 5))}</div>
      <button class="btn big" id="again">🔁 처음부터 다시</button>
      <button class="btn ghost" id="shelf">📚 다른 책 볼래</button>
    </div>`;
  document.getElementById('again').onclick = () => go('book', { id: b.id, page: 0 });
  document.getElementById('shelf').onclick = () => go('books');
}

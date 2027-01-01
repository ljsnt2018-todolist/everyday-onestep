// 부모 📚 교재 탭: 아이 칩 → [＋ 새 교재 등록] → 교재 목록(✏️ 고치기·✅ 끝냈어요·📍 위치 바꾸기, parent-books.js) → 📦 보관함 → 📚 공부 내역
// 고른 아이(sessionStorage pwho)는 📅 일정 탭과 같이 씀
import { drawBooks } from './parent-books.js';
import { who as named } from './face.js';

// 아이 칩 (전체/아이별). 고르면 기억하고 redraw
export function kidChips(ctx, redraw) {
  let pick = sessionStorage.getItem('pwho') || '';
  if (pick && !ctx.kids.some(k => k.id === pick)) pick = '';
  ctx.who = pick;
  const chip = (id, label) => `<button class="chip ${pick === id ? 'on' : ''}" data-pick="${id}">${label}</button>`;
  return {
    html: `<div class="chiprow">${chip('', '전체')}${ctx.kids.map(k => chip(k.id, named(k, ctx.kids))).join('')}</div>`,
    bind: el => el.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { sessionStorage.setItem('pwho', b.dataset.pick); redraw(); }),
  };
}

export function drawBookTab(el, ctx) {
  const c = kidChips(ctx, () => drawBookTab(el, ctx));
  el.innerHTML = `${c.html}
    <button class="btn big" id="addWb">＋ 새 교재 등록</button>
    <div id="books"></div>
    <button class="btn ghost big" id="hist" data-img="workbook"><i class="ico">📚</i> 공부 내역</button>`;
  c.bind(el);
  document.getElementById('addWb').onclick = () => ctx.leave('workbook', ctx.who);
  document.getElementById('hist').onclick = () => ctx.leave('history');
  drawBooks(document.getElementById('books'), ctx); // 📦 보관함은 목록 맨 아래에 같이 그림
}

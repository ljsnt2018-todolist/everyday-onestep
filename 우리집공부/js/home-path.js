// 아이 홈 조각: 캐릭터 말풍선, 오늘 할 일 길(지그재그 동그라미 → 🎁), 할 일 상세 시트, 아래 메뉴 줄
import { me, esc, today } from './db.js';
import { split } from './money-kid.js';

// 과목 이름 → 과목 그림 자리 (img/theme/<테마>/subj-*.png)와 그림이 없을 때 이모지. 목록에 없으면 etc
const SUBJ = [['국어', 'kor'], ['수학', 'math'], ['영어', 'eng'], ['과학', 'sci'], ['사회', 'soc'], ['역사', 'soc'], ['한국사', 'soc'], ['미술', 'art']];
const SUBJ_ICO = { kor: '📖', math: '➗', eng: '🔤', sci: '🔬', soc: '🌏', art: '🎨', etc: '✏️' };
const subjKey = n => (SUBJ.find(([k]) => (n || '').includes(k)) || [, 'etc'])[1];
const STATUS = { PENDING: '', SUBMITTED: '⏳ 확인 기다리는 중', APPROVED: '✅ 완료', REJECTED: '↩️ 다시 해볼까요?' };

export const isDone = t => ['SUBMITTED', 'APPROVED'].includes(t.status);
// 첫째·둘째 끝낸 교재 공부: 사진 보냈는지 보여 줌 (사진은 선택이라 안 보냈어도 길에는 표시 안 함)
export const camOk = t => t.task_type === 'MAIN_STUDY' && me.profile.level_type !== 'KINDER' && isDone(t);
export const sentHtml = path => `<button type="button" class="btn ghost" data-pf="${esc(path)}">📷 사진 보냄 (누르면 크게)</button>`;
export const nameOf = t => t.task_type === 'KINDER_PLAY' ? '놀이 학습' : t.task_type === 'JAPANESE' ? '일본어'
  : t.task_type === 'REVIEW' ? `${t.subjects?.name || ''} 다시 풀기`.trim()
  : t.task_type === 'MAIN_STUDY' && me.profile?.level_type !== 'KINDER' ? `${t.subjects?.name || ''} ${unitOf(t.title)}`.trim() || t.title
  : t.subjects?.name || t.title;
// 교재 공부 제목("책 - 단원")에서 짧은 차시: "17일차"·"1강"·"7회", 없으면 단원 앞 두 낱말(10자까지). 같은 과목 둘이 구분되게
export function unitOf(title = '') {
  const [book, ...rest] = title.split(' - ');
  let u = rest.join(' - ').trim();
  if (u.startsWith(book)) u = u.slice(book.length).trim(); // 단원 안에 책 이름이 또 있을 때
  const m = u.match(/(\d+)\s*(일차|차시|회차|강|회)(?![가-힣])/);
  if (m) return `${+m[1]}${m[2]}`;
  return u.split(/[\s·]+/).filter(Boolean).slice(0, 2).join(' ').slice(0, 10);
}
// 받침이 있으면 "이야", 없으면 "야"
const ya = w => { const c = (w || '').trim().slice(-1).charCodeAt(0) - 0xAC00; return c >= 0 && c < 11172 && c % 28 ? '이야' : '야'; };

// 말풍선 말: 오늘 할 일 기준, 다음 할 것은 길에서 처음 나오는 안 끝난 것
export function bubbleText(todays, next) {
  const done = todays.filter(isDone).length;
  if (!todays.length) return next ? `밀린 ${nameOf(next)}${ya(nameOf(next))}. 같이 해 볼까?` : '오늘은 할 일이 없어! 신나게 놀자';
  if (done === todays.length) return next ? '오늘 끝! 최고야. 밀린 것도 해 볼까?' : '오늘 끝! 최고야';
  return `${todays.length}개 중 ${done}개 끝! 다음은 ${nameOf(next)}${ya(nameOf(next))}`;
}

export const mascot = (t, text) => `
  <button class="mascot" id="bubble" aria-label="캐릭터 말">
    <i class="ico">${esc(me.profile.avatar)}</i>${t ? `<img src="img/theme/${t}/mascot.png" alt="" hidden>` : ''}
    <span class="bubble">${esc(text)}</span></button>`;

// 셋째 집안 활동 그림: 이름 앞 이모지 → 낱말(옛 탭에서 보이는 이모지만, 양치는 🪥 대신 🦷) → 모르면 ✏️
const ACT = [['양치', '🦷'], ['이 닦', '🦷'], ['치카', '🦷'], ['손', '🧼'], ['씻', '🧼'], ['옷', '👕'], ['책', '📚'], ['밥', '🍚'], ['가방', '🎒'], ['잠', '🛏️'], ['장난감', '🧸'], ['정리', '🧸']];
export function actIco(name) {
  const [e] = split(name);
  if (e !== '🧹' || String(name).startsWith('🧹')) return e; // split 은 이모지가 없으면 🧹
  return (ACT.find(([w]) => name.includes(w)) || [, '✏️'])[1];
}
function nodeIco(t) {
  if (t.task_type === 'HOME_ACTIVITY' && me.profile.level_type === 'KINDER') return `<span><i class="ico">${actIco(t.title)}</i></span>`;
  if (t.task_type === 'KINDER_PLAY') return '<span data-img="play"><i class="ico">🎈</i></span>';
  if (t.task_type === 'JAPANESE') return '<span data-img="jp"><i class="ico">🇯🇵</i></span>';
  if (t.task_type === 'REVIEW') return '<span><i class="ico">🔁</i></span>';
  const k = subjKey(t.subjects?.name);
  return `<span data-img="subj-${k}"><i class="ico">${SUBJ_ICO[k]}</i></span>`;
}

// 길: 할 일 순서대로 지그재그, 끝에 🎁. allDone 이면 상자가 열리고 축하
export function pathHtml(list, next, allDone) {
  if (!list.length) return '<p class="card center muted">오늘은 할 일이 없어요 🎉</p>';
  const d = today();
  return `<div class="path">${list.map((t, i) => {
    const cls = isDone(t) ? 'done' : t === next ? 'now' : 'todo';
    return `<div class="pnode z${i % 4}">
      ${cls === 'now' ? '<span class="pstart">시작</span>' : ''}
      <button class="pball ${cls}" data-task="${t.id}" aria-label="${esc(nameOf(t))}${camOk(t) && t.photo_path ? ', 사진 보냄' : ''}">${nodeIco(t)}
        ${camOk(t) && t.photo_path ? '<b class="pmark pcam">📷</b>' : ''}
        ${cls === 'done' ? '<b class="pmark">✓</b>' : t.status === 'REJECTED' ? '<b class="pmark redo">↩️</b>' : ''}</button>
      <span class="pname">${t.due_date < d ? '<em>밀린</em> ' : ''}${esc(nameOf(t))}</span></div>`;
  }).join('')}
    <div class="pnode z${list.length % 4}">${allDone
      ? '<div class="pgift open" data-img="party"><i class="ico">🎉</i></div><span class="pname">오늘 끝! 최고예요</span>'
      : '<div class="pgift" data-img="gift"><i class="ico">🎁</i></div><span class="pname">다 하면 열려요</span>'}</div></div>`;
}

// 일반 과목 상세 (아래 시트): 강의실 열기·학습 시작, 다시 하기면 부모 말
export function sheetHtml(t) {
  const canDo = ['PENDING', 'REJECTED'].includes(t.status);
  const lecture = t.task_type !== 'REVIEW' && t.workbooks?.has_lecture && t.workbooks?.site_url; // 다시 풀기는 강의 없음
  return `<div class="sheet-bg" id="sheet"><div class="card task sheet" style="border-left-color:${esc(t.subjects?.color_hex || '#999')}">
    <div class="muted small" data-img="subj-${subjKey(t.subjects?.name)}">${esc(t.subjects?.name || '')}${t.due_date < today() ? ' · ' + t.due_date.slice(5) : ''}</div>
    <div class="title">${esc(t.title)}</div>
    ${t.review_what ? `<div class="note" style="font-size:22px">🔁 다시 풀 곳: <b>${esc(t.review_what)}</b></div>` : ''}
    ${t.status === 'REJECTED' && t.parent_note ? `<div class="note">💬 ${esc(t.parent_note)}</div>` : ''}
    ${STATUS[t.status] ? `<div class="status">${STATUS[t.status]}</div>` : ''}
    ${camOk(t) ? `<div class="pfcard" id="latepf">${t.photo_path ? sentHtml(t.photo_path) : '<div class="muted">사진 안 보냄</div>'}</div>` : ''}
    <div class="actions">
      ${canDo && lecture ? `<a class="btn ghost" href="${esc(t.workbooks.site_url)}" target="_blank" rel="noopener">🎬 강의실 열기</a>` : ''}
      ${canDo ? `<button class="btn" id="go" data-img="start">${me.profile.level_type === 'KINDER' ? '<i class="ico">▶️</i> 시작' : '학습 시작'}</button>` : ''}
      <button class="btn ghost" id="close">닫기</button>
    </div></div></div>`;
}

// 테마 캐릭터 그림을 받으면 이모지 대신 보여 줌 (없으면 아바타 이모지 그대로)
export function showMascot(root) {
  const img = root.querySelector('.mascot img');
  if (img) img.onload = () => { img.hidden = false; img.previousElementSibling.remove(); };
}

// 나가기 확인 창: 아이가 실수로 눌러도 한 번 더 묻기 (셋째도 알게 ✅·❌ 그림을 크게)
export function askOut(logout) {
  document.getElementById('ask-out')?.remove();
  document.body.insertAdjacentHTML('beforeend', `<div class="sheet-bg" id="ask-out"><div class="card center sheet ask">
    <div class="ask-q"><span data-img="door"><i class="ico">🚪</i></span> 나갈까요?</div>
    <div class="actions"><button class="btn" id="out-yes"><i class="ico">✅</i> 네</button>
      <button class="btn ghost" id="out-no"><i class="ico">❌</i> 아니요</button></div></div></div>`);
  const box = document.getElementById('ask-out');
  box.onclick = e => (e.target === box || e.target.closest('#out-no')) && box.remove();
  document.getElementById('out-yes').onclick = () => { box.remove(); logout(); };
}

// 아래 메뉴 줄: [그림, 글자, 탭 이름]
const NAV_IMG = { today: 'nav-today', more: 'nav-more', me: 'nav-me', room: 'nav-room', books: 'book', wb: 'workbook', approve: 'nav-approve', plan: 'nav-plan', set: 'nav-set' };
export const navHtml = (tabs, on) => `<nav class="bnav">${tabs.map(([ico, label, id]) =>
  `<button class="${id === on ? 'on' : ''}" data-tab="${id}"><span data-img="${NAV_IMG[id]}"><i class="ico">${ico}</i></span><span>${label}</span></button>`).join('')}</nav>`;

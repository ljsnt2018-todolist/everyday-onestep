// 부모 📚 공부 내역 (부모 [오늘] 탭 버튼): 아이 칩, [교재] 교재별 상태·한 날·개수·시간 → 펼치면 채점·많이 틀린 단원·아직 어려워요, 이름 찾기
// [날짜별] 달력은 history-cal.js. 교재 계산은 승인된 MAIN_STUDY, "한 날" 은 submitted_at 의 한국 날짜
import { sb, byOrder, me, $app, esc, check, route, go, today } from './db.js';
import { who as named } from './face.js';
import { reviewReady } from './review.js';
import { drawCal } from './history-cal.js';

export const kst = t => t ? new Date(Date.parse(t) + 9 * 3600e3).toISOString().slice(0, 10) : '';
// 올해가 아니면 연도도: 2025/11/3
export const md = d => d ? `${d.slice(0, 4) === today().slice(0, 4) ? '' : d.slice(0, 4) + '/'}${+d.slice(5, 7)}/${+d.slice(8, 10)}` : '';
export const hm = sec => { const m = Math.round(sec / 60); return m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`; };
// 1000줄씩 나눠 모두 받기 (한 번에 1000줄까지만 옴). make() 는 순서(order)가 정해진 새 질의
export async function pages(make) {
  const out = [];
  for (let i = 0; ; i += 1000) {
    const rows = await make().range(i, i + 999).then(check);
    out.push(...rows);
    if (rows.length < 1000) return out;
  }
}
const key = s => String(s || '').toLowerCase().replace(/[^0-9a-z가-힣]/g, '');

let who = '', tab = 'book', q = '';

route('history', async () => {
  const fid = me.profile.family_id, rv = await reviewReady();
  $app().innerHTML = '<p class="card center muted">불러오는 중…</p>';
  const [kids, books, tasks] = await Promise.all([
    sb.from('profiles').select('id,nickname,avatar,level_type,grade').eq('family_id', fid).eq('role', 'CHILD').then(check).then(byOrder),
    sb.from('workbooks').select('*,subjects(name,color_hex)').eq('family_id', fid).order('created_at', { ascending: false }).then(check),
    pages(() => sb.from('study_tasks')
      .select(`id,workbook_id,task_type,status,title,active_seconds,submitted_at${rv ? ',wrong_count,wrong_note,review_step,review_what' : ''}`)
      .eq('family_id', fid).not('workbook_id', 'is', null).in('task_type', ['MAIN_STUDY', 'REVIEW']).order('id')),
  ]);
  if (who && !kids.some(k => k.id === who)) who = '';
  const of = {};
  for (const t of tasks) (of[t.workbook_id] ||= []).push(t);

  const draw = () => {
    const chip = (id, label) => `<button class="chip ${who === id ? 'on' : ''}" data-who="${id}" style="min-height:48px">${label}</button>`;
    const tb = (id, label) => `<button class="btn ${tab === id ? '' : 'ghost'}" data-tab="${id}">${label}</button>`;
    $app().innerHTML = `
      <header class="top"><button class="btn ghost small" id="back" style="min-height:48px">⬅️ 부모 홈</button><b>📚 공부 내역</b></header>
      <div class="chiprow">${chip('', '전체')}${kids.map(k => chip(k.id, named(k, kids))).join('')}</div>
      <div class="actions">${tb('book', '📖 교재')}${tb('cal', '📅 날짜별')}</div>
      ${tab === 'book' ? `<input id="hq" placeholder="교재 이름으로 찾기" value="${esc(q)}" style="margin-top:8px"><div id="hlist"></div>` : '<div id="hcal"></div>'}`;
    document.getElementById('back').onclick = () => go('parent'); // 온 탭(오늘·교재)으로
    $app().querySelectorAll('[data-who]').forEach(b => b.onclick = () => { who = b.dataset.who; draw(); });
    $app().querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; draw(); });
    if (tab === 'cal') return drawCal(document.getElementById('hcal'), { kids, who, rv });
    const list = () => {
      const mine = books.filter(w => (!who || w.child_id === who) && (!q || key(w.title).includes(key(q))));
      document.getElementById('hlist').innerHTML = mine.map(w => bookCard(w, of[w.id] || [], rv, kids)).join('')
        || `<p class="card center muted">${q ? '찾는 교재가 없어요' : '아직 교재가 없어요'}</p>`;
    };
    document.getElementById('hq').oninput = e => { q = e.target.value; list(); }; // 목록만 다시 그려 적는 칸은 그대로
    list();
  };
  draw();
});

function bookCard(w, ts, rv, kids) {
  const main = ts.filter(t => t.task_type === 'MAIN_STUDY'), done = main.filter(t => t.status === 'APPROVED');
  const left = main.some(t => ['PENDING', 'REJECTED'].includes(t.status));
  // stopped: ⏸ 그만하기(남은 일정은 지워짐). finished_on 이 있으면 ✅ 끝냈어요로 넣은 것 (한 기록이 0개여도 끝냄)
  const st = w.stopped || (w.is_done && left && !w.finished_on) ? '⏸ 중간에 멈춤'
    : w.finished_on ? `✅ 끝냄 · ${md(w.finished_on)}` : w.is_done || (!left && done.length) ? '✅ 끝냄' : '📖 하는 중';
  const days = done.map(t => kst(t.submitted_at)).filter(Boolean).sort();
  const sec = done.reduce((n, t) => n + (t.active_seconds || 0), 0);
  const name = t => t.title.replace(/^다시 풀기 · /, '').replace(`${w.title} - `, '');
  const graded = done.filter(t => t.wrong_count != null); // 채점 안 함(null)은 0개로 세지 않음
  const top = graded.filter(t => t.wrong_count > 0).sort((a, b) => b.wrong_count - a.wrong_count).slice(0, 5);
  const hard = ts.filter(t => t.task_type === 'REVIEW' && t.status === 'APPROVED' && t.review_step === 3 && t.wrong_count > 0);
  const line = (t, n) => `<div class="row small"><span>${esc(name(t))}${t.wrong_note || t.review_what ? ` <span class="muted">· ${esc(t.wrong_note || t.review_what)}</span>` : ''}</span><b>❌ ${n}</b></div>`;
  const kid = kids.find(k => k.id === w.child_id);
  return `<details class="card set hbook" style="border-left:6px solid ${esc(w.subjects?.color_hex || '#999')}">
    <summary style="min-height:48px"><span class="muted small">${kid ? named(kid, kids) : ''} · ${esc(w.subjects?.name || '')} · ${st}</span><br>
      <b>${esc(w.title)}</b><br>
      <span class="small">${days.length ? `${md(days[0])} ~ ${md(days.at(-1))} · ` : ''}한 것 ${done.length}개 · ⏱ ${hm(sec)}</span></summary>
    ${!rv ? '<p class="muted small">Supabase 에서 update_review.sql 을 실행하면 채점 기록이 보여요</p>'
      : !graded.length ? '<p class="muted small">채점 기록이 아직 없어요</p>'
      : `<p class="small">채점한 것 ${graded.length}개 · 틀린 문제 모두 ${graded.reduce((n, t) => n + t.wrong_count, 0)}개</p>
        ${top.length ? `<p class="small"><b>많이 틀린 곳</b></p>${top.map(t => line(t, t.wrong_count)).join('')}` : '<p class="small">⭕ 모두 맞았어요</p>'}`}
    ${hard.length ? `<p class="small warn"><b>아직 어려워요</b> (세 번 다시 풀어도 틀림)</p>${hard.map(t => line(t, t.wrong_count)).join('')}` : ''}
  </details>`;
}

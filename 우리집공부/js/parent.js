// 부모 홈: 아래 탭 5개 [오늘][승인][교재][일정][설정]. 고른 탭은 기억(sessionStorage). 승인 숫자는 실시간
// 탭 내용: 승인 parent-inbox.js, 교재 parent-booktab.js(+목록 parent-books.js), 일정 parent-plan.js, 설정 parent-set.js
import { sb, byOrder, me, $app, esc, check, today, route, go } from './db.js';
import { navHtml } from './home-path.js';
import { drawInbox } from './parent-inbox.js';
import { drawPlan } from './parent-plan.js';
import { drawBookTab } from './parent-booktab.js';
import { drawSet } from './parent-set.js';
import { face } from './face.js';
import { reviewReady, REVIEW_COLS } from './review.js';
import { movePanel, moveAttr, bindMove } from './parent-move.js';
import { cleanOld } from './proof.js';

const TABS = [['🏠', '오늘', 'today'], ['✅', '승인', 'approve'], ['📚', '교재', 'wb'], ['📅', '일정', 'plan'], ['⚙️', '설정', 'set']];
const STAT = { PENDING: '아직', SUBMITTED: '⏳ 확인 대기', APPROVED: '✅ 완료', REJECTED: '↩️ 다시' };
let ch = null; // 실시간 구독
const ctx = { kids: [], fam: null, tasks: [] };

route('parent', async tab => {
  tab = tab || sessionStorage.getItem('ptab') || 'today';
  if (!TABS.some(t => t[2] === tab)) tab = 'today';
  sessionStorage.setItem('ptab', tab);
  const p = me.profile;
  ctx.tab = tab;
  ctx.leave = (name, arg) => { stopListen(); go(name, arg); };
  ctx.redraw = () => go('parent', ctx.tab);
  ctx.stop = stopListen;
  ctx.fam = await sb.from('families').select('*').eq('id', p.family_id).single().then(check);
  ctx.kids = await sb.from('profiles').select('*').eq('family_id', p.family_id).eq('role', 'CHILD').then(check).then(byOrder);

  $app().innerHTML = `
    <header class="top">
      ${face(p)}<b class="who">${esc(p.nickname)}</b>
      <span class="muted small" style="margin-left:auto">${TABS.find(t => t[2] === tab)[1]}</span>
    </header>
    <div id="ptab"></div>
    ${navHtml(TABS, tab)}`;
  $app().querySelectorAll('[data-tab]').forEach(b => b.onclick = () => go('parent', b.dataset.tab));
  await refresh(true);
  listen();
  cleanOld(); // 하루 한 번, 30일 지난 인증 사진 지우기 (실패하면 조용히 다음 날)
});

// 아이 현황·승인 대기 다시 불러와 숫자와 지금 탭을 고침 (실시간으로도 불림)
async function refresh(first) {
  const el = document.getElementById('ptab');
  if (!el) return stopListen(); // 다른 화면으로 갔으면 그만
  const fid = me.profile.family_id, d = today();
  ctx.rv = await reviewReady(); // update_review.sql 을 했으면 틀린 것 칸도 읽음
  const [kids, tasks] = await Promise.all([
    sb.from('profiles').select('id,nickname,avatar,streak_days,total_points,level_type,grade')
      .eq('family_id', fid).eq('role', 'CHILD').then(check).then(byOrder),
    sb.from('study_tasks')
      .select(`id,child_id,workbook_id,title,status,due_date,task_type,carried_over,active_seconds,away_seconds,child_note,photo_path,submitted_at${ctx.rv ? REVIEW_COLS : ''},subjects(name,color_hex),workbooks(has_lecture)`)
      // 오늘 것 + 승인 기다리는 것 + 밀린 공부(지난 날 PENDING·REJECTED, 공부만)
      .eq('family_id', fid).or(`due_date.eq.${d},status.eq.SUBMITTED,and(due_date.lt.${d},status.in.(PENDING,REJECTED),task_type.eq.MAIN_STUDY)`)
      .order('submitted_at').then(check),
  ]);
  ctx.now = kids; ctx.tasks = tasks;
  const wait = tasks.filter(t => t.status === 'SUBMITTED').length;
  const nav = $app().querySelector('[data-tab="approve"]');
  nav?.querySelector('.badge')?.remove();
  if (wait) nav?.insertAdjacentHTML('beforeend', `<b class="badge">${wait}</b>`);
  if (ctx.tab === 'today') drawToday(el, kids, tasks, wait);
  if (ctx.tab === 'approve') drawInbox(el, ctx, refresh);
  if (first && ctx.tab === 'wb') drawBookTab(el, ctx);
  if (first && ctx.tab === 'plan') drawPlan(el, ctx);
  if (first && ctx.tab === 'set') drawSet(el, ctx);
}

function drawToday(el, kids, tasks, wait) {
  const d = today();
  const was = new Set([...el.querySelectorAll('details[open]')].map(x => x.dataset.kid)); // 다시 그려도 펼친 아이 그대로
  el.innerHTML = kids.map(k => {
    const mine = tasks.filter(t => t.child_id === k.id && t.due_date === d);
    const done = mine.filter(t => ['SUBMITTED', 'APPROVED'].includes(t.status)).length;
    const late = tasks.filter(t => t.child_id === k.id && t.due_date < d && t.task_type === 'MAIN_STUDY' && ['PENDING', 'REJECTED'].includes(t.status))
      .sort((a, b) => a.due_date.localeCompare(b.due_date));
    const row = (t, mv) => `<div class="row small"${mv ? moveAttr(t) : ''}><span>${esc(t.subjects?.name || '')} · ${esc(t.title)}</span>
        <span class="muted">${STAT[t.status] || ''}</span></div>${mv ? movePanel(t) : ''}`;
    // 누르면 오늘 할 일 목록과 상태가 펼쳐짐
    return `<details class="card kid-today" data-kid="${k.id}" ${was.has(k.id) ? 'open' : ''}><summary class="row">
      <span>${face(k, kids)} <b>${esc(k.nickname)}</b></span>
      <span class="small">${late.length ? `<b class="warn">밀린 ${late.length}개</b> · ` : ''}오늘 ${done}/${mine.length} · 🔥${k.streak_days} · ⭐${k.total_points}</span></summary>
      ${mine.map(t => row(t)).join('') || '<p class="muted small">오늘 할 일이 없어요</p>'}
      ${late.length ? `<p class="small" style="margin:8px 0 2px"><b class="warn">밀린 공부 ${late.length}개</b> <span class="muted">· 공부를 누르면 옮길 수 있어요</span></p>${late.map(t => row({ ...t, title: `${t.due_date.slice(5)} ${t.title}` }, true)).join('')}` : ''}
    </details>`;
  }).join('') + `
    ${wait ? `<button class="btn big" id="goApprove" data-img="ok"><i class="ico">✅</i> 승인 기다리는 것 ${wait}개</button>` : ''}
    <button class="btn ghost big" id="money" data-img="money"><i class="ico">💰</i> 용돈 <span id="chores"></span></button>
    <button class="btn ghost big" id="reward" data-img="star" hidden><i class="ico">🎁</i> 별로 바꾸기 <span id="rwn"></span></button>
    <button class="btn ghost big" id="autoBk" data-img="backup" hidden></button>
    <button class="btn ghost big" id="hist" data-img="workbook"><i class="ico">📚</i> 공부 내역</button>`;
  bindMove(el, tasks, () => refresh()); // 밀린 공부를 누르면 옮기기 단추
  document.getElementById('goApprove')?.addEventListener('click', () => go('parent', 'approve'));
  document.getElementById('money').onclick = () => ctx.leave('moneyp');
  document.getElementById('hist').onclick = () => ctx.leave('history');
  // 확인할 집안일 숫자 (용돈 SQL 이 없으면 그냥 넘어감)
  sb.from('chore_logs').select('id', { count: 'exact', head: true }).eq('status', 'SUBMITTED').then(({ count }) => {
    const c = document.getElementById('chores');
    if (c && count) c.textContent = `· 확인할 집안일 ${count}개`;
  });
  // 🎁 별로 바꾸기: update_reward.sql 전(표 없음)에는 단추를 안 보임
  sb.from('reward_logs').select('id', { count: 'exact', head: true }).eq('status', 'SUBMITTED').then(({ count, error }) => {
    const b = document.getElementById('reward');
    if (!b || error) return;
    b.hidden = false;
    b.onclick = () => ctx.leave('rewardp');
    if (count) document.getElementById('rwn').textContent = `· 확인할 것 ${count}개`;
  });
  // 💾 자동 백업이 한 번이라도 된 뒤 3일 넘게 안 됐을 때만 (표가 없거나 읽기 실패면 아무것도 안 함)
  sb.from('backup_status').select('last_at').maybeSingle().then(({ data, error }) => {
    const b = document.getElementById('autoBk');
    const days = data && Math.floor((Date.now() - Date.parse(data.last_at)) / 864e5);
    if (!b || error || !(days >= 3)) return;
    b.innerHTML = `<i class="ico">💾</i> 자동 백업이 ${days}일째 안 됐어요`;
    b.hidden = false;
    b.onclick = () => ctx.leave('backup');
  }, () => {});
}

function listen() {
  stopListen();
  ch = sb.channel('parent-tasks')
    .on('postgres_changes',
      { event: '*', schema: 'public', table: 'study_tasks', filter: `family_id=eq.${me.profile.family_id}` },
      () => refresh())
    .subscribe();
}
function stopListen() {
  if (ch) sb.removeChannel(ch);
  ch = null;
}

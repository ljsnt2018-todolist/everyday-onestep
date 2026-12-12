// 아이: 오늘의 학습 (홈)
import { sb, me, $app, esc, check, today, route, go } from './db.js';
import { logout } from './app.js';

const STATUS = {
  PENDING: '', SUBMITTED: '⏳ 확인 기다리는 중', APPROVED: '✅ 완료', REJECTED: '↩️ 다시 해볼까요?',
};

route('today', async () => {
  const p = me.profile;
  const d = today();
  // 나를 다시 불러와 별·연속일을 최신으로
  const fresh = await sb.from('profiles').select('streak_days,total_points').eq('id', p.id).single().then(check);
  const fam = await sb.from('families').select('carryover_limit').eq('id', p.family_id).single().then(check);

  const tasks = await sb.from('study_tasks')
    .select('*, workbooks(has_lecture,site_url), subjects(name,color_hex)')
    .eq('child_id', p.id)
    .or(`due_date.eq.${d},and(carried_over.eq.true,status.in.(PENDING,REJECTED))`)
    .order('due_date').order('created_at')
    .then(check);

  const todays = tasks.filter(t => t.due_date === d);
  const late = tasks.filter(t => t.due_date < d).slice(0, fam.carryover_limit);
  const doneCnt = todays.filter(t => ['SUBMITTED', 'APPROVED'].includes(t.status)).length;
  const pct = todays.length ? Math.round(doneCnt / todays.length * 100) : 0;

  $app().innerHTML = `
    <header class="top">
      <span class="avatar">${esc(p.avatar)}</span>
      <b>${esc(p.nickname)}</b>
      <span class="chips"><span>🔥 ${fresh.streak_days}일</span><span>⭐ ${fresh.total_points}</span></span>
      <button class="link" id="out">나가기</button>
    </header>
    <div class="card">
      <div class="row"><b>오늘 ${doneCnt}/${todays.length}</b><span class="muted">${pct}%</span></div>
      <div class="bar"><i style="width:${pct}%"></i></div>
    </div>
    ${late.length ? `
      <details class="card late">
        <summary>📦 밀린 학습 ${late.length}개</summary>
        ${late.map(card).join('')}
      </details>` : ''}
    <h2>오늘 할 일</h2>
    ${todays.length ? todays.map(card).join('') : '<p class="card center muted">오늘은 할 일이 없어요 🎉</p>'}
  `;

  document.getElementById('out').onclick = logout;
  $app().querySelectorAll('[data-start]').forEach(b =>
    b.onclick = () => go('timer', tasks.find(t => t.id === b.dataset.start)));
});

function card(t) {
  const color = t.subjects?.color_hex || '#999';
  const canDo = ['PENDING', 'REJECTED'].includes(t.status);
  const lecture = t.workbooks?.has_lecture && t.workbooks?.site_url;
  return `
    <div class="card task" style="border-left-color:${esc(color)}">
      <div class="muted small">${esc(t.subjects?.name || '')}${t.due_date < today() ? ' · ' + t.due_date.slice(5) : ''}</div>
      <div class="title">${esc(t.title)}</div>
      ${t.status === 'REJECTED' && t.parent_note ? `<div class="note">💬 ${esc(t.parent_note)}</div>` : ''}
      ${STATUS[t.status] ? `<div class="status">${STATUS[t.status]}</div>` : ''}
      ${canDo ? `<div class="actions">
        ${lecture ? `<a class="btn ghost" href="${esc(t.workbooks.site_url)}" target="_blank" rel="noopener">🎬 강의실 열기</a>` : ''}
        <button class="btn" data-start="${t.id}">${me.profile.level_type === 'KINDER' ? '▶️ 시작' : '학습 시작'}</button>
      </div>` : ''}
    </div>`;
}

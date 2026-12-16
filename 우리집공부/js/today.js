// 아이: 오늘의 학습 (홈)
import { sb, me, $app, esc, check, today, route, go } from './db.js';
import { logout } from './app.js';

// 과목 이름 → 과목 그림 자리 (img/theme/<테마>/subj-*.png). 목록에 없으면 etc
const SUBJ = [['국어', 'kor'], ['수학', 'math'], ['영어', 'eng'], ['과학', 'sci'], ['사회', 'soc'], ['역사', 'soc'], ['한국사', 'soc'], ['미술', 'art']];
const subjKey = n => (SUBJ.find(([k]) => (n || '').includes(k)) || [, 'etc'])[1];

const STATUS = {
  PENDING: '', SUBMITTED: '⏳ 확인 기다리는 중', APPROVED: '✅ 완료', REJECTED: '↩️ 다시 해볼까요?',
};

route('today', async () => {
  const p = me.profile;
  const d = today();
  // 나를 다시 불러와 별·연속일을 최신으로
  const fresh = await sb.from('profiles').select('streak_days,total_points').eq('id', p.id).single().then(check);
  const fam = await sb.from('families').select('carryover_limit').eq('id', p.family_id).single().then(check);
  const kinder = p.level_type === 'KINDER';
  if (kinder) await sb.rpc('ensure_play_task'); // 매일 오늘의 놀이 학습 만들기 (SQL 이 없으면 그냥 넘어감)
  if (p.jp_enabled) await sb.rpc('ensure_jp_task'); // 일본어 켠 아이: 오늘의 일본어 할 일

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
      <span class="avatar" data-img="avatar"><i class="ico">${esc(p.avatar)}</i></span>
      <b>${esc(p.nickname)}</b>
      <span class="chips"><span>🔥 ${fresh.streak_days}일</span><span>⭐ ${fresh.total_points}</span></span>
      <button class="link" id="out">나가기</button>
    </header>
    <div class="card">
      <div class="row"><b>오늘 ${doneCnt}/${todays.length}</b><span class="muted">${pct}%</span></div>
      <div class="bar"><i style="width:${pct}%"></i></div>
    </div>
    ${p.money_enabled ? '<button class="btn ghost big" id="money" data-img="money"><i class="ico">💰</i> 내 용돈</button>' : ''}
    ${p.jp_enabled ? '<button class="btn ghost big" id="jp" data-img="jp"><i class="ico">🇯🇵</i> 일본어</button>' : ''}
    ${todays.length && doneCnt === todays.length
      ? '<div class="card center" data-img="party"><i class="ico" style="font-size:48px">🎉</i><div><b>오늘 할 일 끝! 최고예요</b></div></div>' : ''}
    ${kinder ? `<div class="grid2">
      <button class="btn tile" id="play" data-img="play"><i class="ico">🎈</i> 놀이 학습</button>
      <button class="btn tile ghost" id="color" data-img="color"><i class="ico">🎨</i> 색칠 놀이</button>
      <button class="btn tile ghost wide" id="book" data-img="book"><i class="ico">📖</i> 동화책</button>
    </div>` : ''}
    ${late.length ? `
      <details class="card late">
        <summary>📦 밀린 학습 ${late.length}개</summary>
        ${late.map(card).join('')}
      </details>` : ''}
    <h2>오늘 할 일</h2>
    ${todays.length ? todays.map(card).join('') : '<p class="card center muted">오늘은 할 일이 없어요 🎉</p>'}
  `;

  document.getElementById('out').onclick = logout;
  document.getElementById('money')?.addEventListener('click', () => go('money'));
  document.getElementById('jp')?.addEventListener('click', () => go('jp'));
  if (kinder) {
    document.getElementById('play').onclick = () => go('play');
    document.getElementById('color').onclick = () => go('color');
    document.getElementById('book').onclick = () => go('books');
  }
  $app().querySelectorAll('[data-start]').forEach(b => b.onclick = () => {
    const t = tasks.find(x => x.id === b.dataset.start);
    go(t.task_type === 'KINDER_PLAY' ? 'play' : t.task_type === 'JAPANESE' ? 'jp' : 'timer', t);
  });
});

function card(t) {
  const color = t.subjects?.color_hex || '#999';
  const canDo = ['PENDING', 'REJECTED'].includes(t.status);
  const lecture = t.workbooks?.has_lecture && t.workbooks?.site_url;
  return `
    <div class="card task" style="border-left-color:${esc(color)}">
      <div class="muted small" data-img="subj-${subjKey(t.subjects?.name)}">${esc(t.subjects?.name || '')}${t.due_date < today() ? ' · ' + t.due_date.slice(5) : ''}</div>
      <div class="title">${esc(t.title)}</div>
      ${t.status === 'REJECTED' && t.parent_note ? `<div class="note">💬 ${esc(t.parent_note)}</div>` : ''}
      ${STATUS[t.status] ? `<div class="status">${STATUS[t.status]}</div>` : ''}
      ${canDo ? `<div class="actions">
        ${lecture ? `<a class="btn ghost" href="${esc(t.workbooks.site_url)}" target="_blank" rel="noopener">🎬 강의실 열기</a>` : ''}
        <button class="btn" data-start="${t.id}" data-img="start">${me.profile.level_type === 'KINDER' ? '<i class="ico">▶️</i> 시작' : '학습 시작'}</button>
      </div>` : ''}
    </div>`;
}

// 부모: 집안 활동(HOME_ACTIVITY) 등록 — 주로 셋째용 (장난감 정리, 양치 등)
import { sb, byOrder, me, $app, esc, check, toast, today, route, go } from './db.js';
import { planDates, dayPicker, pickedDays, restSet } from './workbook.js';

route('activity', async () => {
  const fid = me.profile.family_id;
  const [kids, rest] = await Promise.all([
    sb.from('profiles').select('id,nickname,avatar,level_type,grade').eq('family_id', fid).eq('role', 'CHILD')
      .then(check).then(byOrder),
    restSet(),
  ]);

  $app().innerHTML = `
    <header class="top"><button class="link" id="back">← 부모 홈</button></header>
    <h1>🧸 집안 활동</h1>
    <div class="card" id="form">
      <label class="f">아이</label>
      <select id="kid">${kids.map(k => `<option value="${k.id}" ${k.level_type === 'KINDER' ? 'selected' : ''}>${esc(k.avatar)} ${esc(k.nickname)}</option>`).join('')}</select>
      <label class="f">활동 이름 (그림 이모지를 앞에 붙이면 셋째가 알아보기 쉬워요)</label>
      <input id="title" placeholder="예: 🧸 장난감 정리하기">
      <label class="f">시작일</label>
      <input id="start" type="date" value="${today()}">
      <label class="f">하는 요일</label>
      ${dayPicker([0, 1, 2, 3, 4, 5, 6])}
      <label class="f">몇 주 동안</label>
      <input id="weeks" type="number" min="1" max="52" value="4">
      <button class="btn big" id="save">등록</button>
    </div>
    <h2>하고 있는 활동</h2><div id="list"></div>`;

  const $ = id => document.getElementById(id);
  $('back').onclick = () => go('parent');
  $('list').onclick = onStop;
  $('save').onclick = async e => {
    const title = $('title').value.trim();
    const days = pickedDays($('form'));
    const weeks = Math.min(Math.max(parseInt($('weeks').value) || 0, 1), 52);
    if (!title) return toast('활동 이름을 적어 주세요');
    if (!days.length) return toast('요일을 골라 주세요');
    const ds = planDates($('start').value, days, weeks * days.length, 1, rest);
    e.target.disabled = true;
    await sb.from('study_tasks').insert(ds.map(d => ({
      family_id: fid, child_id: $('kid').value, title, task_type: 'HOME_ACTIVITY', due_date: d,
    }))).then(check).catch(err => { e.target.disabled = false; throw err; });
    toast(`${ds.length}일 등록했어요`);
    go('activity');
  };

  drawList(kids);
});

// 아직 안 한 활동을 아이·이름별로 묶어서 보여 주기
async function drawList(kids) {
  const kid = Object.fromEntries(kids.map(k => [k.id, k]));
  const rows = await sb.from('study_tasks').select('child_id,title,due_date')
    .eq('family_id', me.profile.family_id).eq('task_type', 'HOME_ACTIVITY').eq('status', 'PENDING')
    .gte('due_date', today()).order('due_date').then(check);
  const groups = {};
  for (const r of rows) {
    const g = groups[r.child_id + '|' + r.title] ||= { ...r, n: 0 };
    g.n++;
    g.last = r.due_date; // 날짜순이라 마지막이 끝나는 날
  }
  const el = document.getElementById('list');
  if (!el) return;
  const gs = Object.values(groups);
  el.innerHTML = gs.length ? gs.map(g => `
    <div class="card row">
      <span>
        <span class="muted small">${esc(kid[g.child_id]?.avatar)} ${esc(kid[g.child_id]?.nickname)} · ${g.last.slice(5)}까지 ${g.n}번 남음</span><br>
        <b>${esc(g.title)}</b>
      </span>
      <button class="link" data-kid="${g.child_id}" data-title="${esc(g.title)}">그만하기</button>
    </div>`).join('') : '<p class="card center muted">아직 없어요</p>';
}

async function onStop(e) {
  const { kid, title } = e.target.dataset;
  if (!kid) return;
  if (!confirm(`'${title}' 의 남은 날을 모두 지울까요?`)) return;
  await sb.from('study_tasks').delete()
    .eq('child_id', kid).eq('title', title).eq('task_type', 'HOME_ACTIVITY').eq('status', 'PENDING')
    .gte('due_date', today()).then(check);
  toast('그만했어요');
  go('activity');
}

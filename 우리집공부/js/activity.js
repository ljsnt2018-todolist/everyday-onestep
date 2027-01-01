// 부모: ✅ 매일 하는 것(HOME_ACTIVITY) 등록 — 밀크T 처럼 진도 없이 "했어요" 만 하는 공부, 셋째 집안 활동(장난감 정리, 양치 등)
// 과목을 고르면 아이 길에 과목 이름·색이 나오고, 쉬는 날이면 그날 것은 지워짐(밀지 않음). 한 날·안 한 날은 activity-rec.js
import { sb, byOrder, me, $app, esc, check, toast, today, route, go } from './db.js';
import { planDates, dayPicker, pickedDays, restSet } from './workbook.js';
import { who } from './face.js';
import { drawRec } from './activity-rec.js';

route('activity', async () => {
  const fid = me.profile.family_id;
  const [kids, rest, subs] = await Promise.all([
    sb.from('profiles').select('id,nickname,avatar,level_type,grade').eq('family_id', fid).eq('role', 'CHILD')
      .then(check).then(byOrder),
    restSet(),
    sb.from('subjects').select('id,name').eq('family_id', fid).eq('is_active', true).then(check),
  ]);

  $app().innerHTML = `
    <header class="top"><button class="link" id="back">← 일정</button></header>
    <h1>✅ 매일 하는 것 <span class="small muted">(밀크T·집안 활동)</span></h1>
    <div class="card" id="form">
      <label class="f">아이</label>
      <select id="kid">${kids.map(k => `<option value="${k.id}" ${k.level_type === 'KINDER' ? 'selected' : ''}>${esc(k.nickname)}</option>`).join('')}</select>
      <label class="f">이름 (그림 이모지를 앞에 붙이면 셋째가 알아보기 쉬워요)</label>
      <input id="title" placeholder="예: 밀크T 아침 학습, 🧸 장난감 정리하기">
      <label class="f">과목 (선택, 고르면 평일만)</label>
      <select id="sub"><option value="">없음</option>${subs.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select>
      <label class="f">시작일</label>
      <input id="start" type="date" value="${today()}">
      <label class="f">하는 요일</label>
      ${dayPicker([0, 1, 2, 3, 4, 5, 6])}
      <label class="f">몇 주 동안</label>
      <input id="weeks" type="number" min="1" max="52" value="4">
      <button class="btn big" id="save">등록</button>
    </div>
    <h2>하고 있는 것</h2><div id="list"></div>
    <h2>한 날 · 안 한 날</h2><div id="rec"></div>`;

  const $ = id => document.getElementById(id);
  $('back').onclick = () => go('parent', 'plan');
  $('list').onclick = onStop;
  // 과목을 고르면 요일은 월~금 (공부는 보통 평일), 없음이면 매일
  $('sub').onchange = () => $('form').querySelectorAll('.days input').forEach(i => { i.checked = $('sub').value ? i.value >= 1 && i.value <= 5 : true; });
  $('save').onclick = async e => {
    const title = $('title').value.trim();
    const days = pickedDays($('form'));
    const weeks = Math.min(Math.max(parseInt($('weeks').value) || 0, 1), 52);
    if (!title) return toast('활동 이름을 적어 주세요');
    if (!days.length) return toast('요일을 골라 주세요');
    const ds = planDates($('start').value, days, weeks * days.length, 1, rest);
    e.target.disabled = true;
    await sb.from('study_tasks').insert(ds.map(d => ({
      family_id: fid, child_id: $('kid').value, title, task_type: 'HOME_ACTIVITY', due_date: d, subject_id: $('sub').value || null,
    }))).then(check).catch(err => { e.target.disabled = false; throw err; });
    toast(`${ds.length}일 등록했어요`);
    go('activity');
  };

  drawList(kids);
  drawRec(document.getElementById('rec'), kids, true);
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
        <span class="muted small">${who(kid[g.child_id], kids)} · ${g.last.slice(5)}까지 ${g.n}번 남음</span><br>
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

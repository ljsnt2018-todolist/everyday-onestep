// ✅ 매일 하는 것의 한 날·안 한 날: 아이·이름마다 이번 달 "✅ 한 날 N · ❌ 안 한 날 N", 펼치면 날짜별 ✅·❌·⏳(확인 기다림). ◀ 지난달 ▶
// 오늘 아직 안 한 것·앞날은 ❌ 로 세지 않음. 진도 숫자는 없음 (밀크T 는 했는지만)
import { sb, me, esc, check, today } from './db.js';
import { who } from './face.js';
import { pfBtn } from './proof.js';

const WD = '일월화수목금토';
let month = null; // 'YYYY-MM', 화면을 새로 열면(fresh) 이번 달

// 줄 하나의 표시: 승인 ✅, 낸 것 ⏳, 지난 날 안 한 것(다시 하라고 돌려보낸 것 포함) ❌, 오늘·앞날은 빈칸
const day = t => `${+t.due_date.slice(8)}(${WD[new Date(t.due_date + 'T00:00:00Z').getUTCDay()]})`;
const mark = (t, d = today()) => t.status === 'APPROVED' ? '✅' : t.status === 'SUBMITTED' ? '⏳' : t.due_date < d ? '❌' : '';

export async function drawRec(el, kids, fresh) {
  if (fresh || !month) month = today().slice(0, 7);
  const [y, m] = month.split('-').map(Number), end = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  const rows = await sb.from('study_tasks').select('child_id,title,due_date,status,child_note,photo_path')
    .eq('family_id', me.profile.family_id).eq('task_type', 'HOME_ACTIVITY')
    .gte('due_date', `${month}-01`).lte('due_date', end).order('due_date').then(check);
  const kid = Object.fromEntries(kids.map(k => [k.id, k])), groups = {};
  for (const t of rows) (groups[t.child_id + '|' + t.title] ||= { ...t, rows: [] }).rows.push(t);
  const gs = Object.values(groups).sort((a, b) => kids.indexOf(kid[a.child_id]) - kids.indexOf(kid[b.child_id]) || a.title.localeCompare(b.title));
  el.innerHTML = `<div class="row"><button class="btn ghost small" data-m="-1">◀ 지난달</button><b>${y}년 ${m}월</b>
      <button class="btn ghost small" data-m="1" ${month >= today().slice(0, 7) ? 'disabled' : ''}>다음달 ▶</button></div>
    ${gs.length ? gs.map(g => {
      const n = s => g.rows.filter(t => mark(t) === s).length;
      return `<details class="card set"><summary style="min-height:48px"><span class="muted small">${who(kid[g.child_id], kids)}</span><br>
        <b>${esc(g.title)}</b><br><span class="small">✅ 한 날 ${n('✅')} · ❌ 안 한 날 ${n('❌')}${n('⏳') ? ` · ⏳ 확인 기다림 ${n('⏳')}` : ''}</span></summary>
        <div class="acrec">${g.rows.map(t => `<span>${day(t)} ${mark(t) || '·'}</span>`).join('')}</div>
        ${g.rows.filter(t => t.child_note || t.photo_path).map(t => `<div class="row small" style="margin-top:6px"><span style="white-space:pre-wrap">${day(t)} ${mark(t)} ${esc(t.child_note || '')}</span>${pfBtn(t.photo_path)}</div>`).join('')}</details>`;
    }).join('') : '<p class="card center muted">이 달에는 기록이 없어요</p>'}`;
  el.onclick = e => {
    const b = e.target.closest('[data-m]');
    if (!b) return;
    const d = new Date(Date.UTC(y, m - 1 + +b.dataset.m, 1));
    month = d.toISOString().slice(0, 7);
    drawRec(el, kids);
  };
}

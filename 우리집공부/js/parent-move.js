// 부모: 할 일 하나만 옮기기 (일정 탭 "이번 주"·오늘 탭 "밀린 공부" 가 같이 씀). 교재 공부·다시 풀기 중 안 했거나 돌려보낸 것만
// [오늘로](밀린 것만) [내일로] [다음 공부하는 날로] [날짜 고르기]. 그 하나만 움직이고 뒤 일정은 그대로
import { sb, check, toast, today } from './db.js';
import { planDates } from './plan.js';
import { restSet } from './workbook.js';

const open = new Set(); // 펼친 할 일 (실시간으로 다시 그려도 닫히지 않게)
const addDay = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const movable = t => ['MAIN_STUDY', 'REVIEW'].includes(t.task_type) && ['PENDING', 'REJECTED'].includes(t.status);

// 할 일 줄 아래에 붙일 펼침 칸 (펼쳐 둔 것이면 단추까지)
export function movePanel(t) {
  if (!movable(t) || !open.has(t.id)) return '';
  const late = t.due_date < today();
  return `<div class="actions mv" style="flex-wrap:wrap;--h:48px" data-mvbox="${t.id}">
    ${late ? `<button class="btn ghost small" style="min-height:48px" data-mvto="today" data-id="${t.id}">오늘로</button>` : ''}
    <button class="btn ghost small" style="min-height:48px" data-mvto="tomorrow" data-id="${t.id}">내일로</button>
    <button class="btn ghost small" style="min-height:48px" data-mvto="next" data-id="${t.id}">다음 공부하는 날로</button>
    <label class="small" style="flex:1 1 100%">날짜 고르기 <input type="date" min="${today()}" data-mvday="${t.id}" aria-label="옮길 날짜"></label>
  </div>`;
}
export const moveAttr = t => movable(t) ? ` data-mv="${t.id}" role="button" tabindex="0" style="cursor:pointer;min-height:48px"` : '';

// root 안의 할 일 줄 누르기·단추 누르기. rows: 지금 보이는 할 일, redraw: 다시 그리기
export function bindMove(root, rows, redraw, moved) {
  const find = id => rows.find(t => t.id === id);
  root.onclick = async e => {
    const b = e.target.closest('[data-mvto]'), row = e.target.closest('[data-mv]');
    if (b) return go(find(b.dataset.id), b.dataset.mvto, null, b, redraw, moved);
    if (row && !e.target.closest('.mv')) { const id = row.dataset.mv; open.has(id) ? open.delete(id) : open.add(id); redraw(); }
  };
  root.onchange = e => {
    const i = e.target.closest('[data-mvday]');
    if (i?.value) go(find(i.dataset.mvday), 'day', i.value, i, redraw, moved);
  };
}

async function go(t, how, day, btn, redraw, moved) {
  if (!t) return;
  const rest = await restSet();
  if (how === 'today') day = today();
  if (how === 'tomorrow') day = addDay(today(), 1);
  if (how === 'next') {
    const w = t.workbook_id ? await sb.from('workbooks').select('*').eq('id', t.workbook_id).maybeSingle().then(check) : null;
    const from = addDay(t.due_date > today() ? t.due_date : today(), 1);
    day = planDates(from, w?.study_days?.length ? w.study_days : [1, 2, 3, 4, 5], 1, 1, rest)[0];
    if (!day) return toast('다음 공부하는 날을 찾지 못했어요');
  }
  if (!day || day < today()) return toast('지난 날은 고를 수 없어요');
  if (how !== 'next' && rest.has(day) && !confirm('쉬는 날이에요. 그래도 옮길까요?')) return;
  btn.disabled = true;
  try {
    const rows = await sb.from('study_tasks').update({ due_date: day, carried_over: false })
      .eq('id', t.id).in('status', ['PENDING', 'REJECTED']).select('id').then(check);
    open.delete(t.id);
    toast(rows?.length ? `옮겼어요: ${day.slice(5).replace('-', '/')}` : '그사이 아이가 냈어요');
  } finally { btn.disabled = false; }
  redraw();
  moved?.();
}

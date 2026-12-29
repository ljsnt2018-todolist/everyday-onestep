// 부모 📅 일정 탭 맨 아래 📦 보관함: 끝나서 보관한 교재(workbooks.is_done = true)
// 기록 보기(한 날짜·별), 다시 꺼내기, 지우기(보관함 안에서만, 확인 창. 공부 기록·별은 남음)
import { sb, esc, check, toast } from './db.js';
import { who } from './face.js';
import { md, onDelete, hasStopped } from './parent-books.js';

export function drawArchive(el, list, ctx) {
  if (!list.length) return;
  el.innerHTML = `<details class="card set"><summary><b>📦 보관함</b> <span class="muted small">${list.length}권</span></summary>
    ${list.map(w => `<div class="arcwb" data-w="${w.id}">
      <div class="row"><span><span class="small">${who(ctx.kids.find(k => k.id === w.child_id), ctx.kids)} · ${esc(w.subjects?.name || '')}</span><br><b>${esc(w.title)}</b>${w.stopped ? ' <span class="small muted">⏸ 중간에 멈춤</span>' : ''}</span></div>
      <div class="actions">
        <button class="btn ghost small" data-rec>📖 기록 보기</button>
        <button class="btn ghost small" data-out>다시 꺼내기</button>
        <button class="link" data-rm>지우기</button>
      </div>
      <div class="rec"></div>
    </div>`).join('')}</details>`;
  el.onclick = async e => {
    const b = e.target.closest('button'), box = b?.closest('.arcwb');
    if (!box) return;
    e.stopPropagation(); // 교재 목록 클릭 처리와 섞이지 않게
    const w = list.find(x => x.id === box.dataset.w);
    if (b.dataset.rm !== undefined) return onDelete(w, ctx);
    if (b.dataset.out !== undefined) {
      await sb.from('workbooks').update({ is_done: false, ...(await hasStopped() ? { stopped: false } : {}) }).eq('id', w.id).then(check);
      toast('교재 목록으로 꺼냈어요');
      return ctx.redraw();
    }
    const rec = box.querySelector('.rec');
    if (rec.innerHTML) { rec.innerHTML = ''; return; }
    const rows = await sb.from('study_tasks').select('title,status,due_date,approved_at,points')
      .eq('workbook_id', w.id).order('due_date').then(check);
    const done = rows.filter(t => t.status === 'APPROVED');
    rec.innerHTML = `<p class="small">한 것 ${done.length}개 · ⭐ ${done.reduce((s, t) => s + (t.points || 0), 0)}개</p>`
      + rows.map(t => `<div class="row small"><span>${md(t.approved_at ? new Date(t.approved_at).toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' }) : t.due_date)} ${esc(t.title.replace(`${w.title} - `, ''))}</span>
        <span>${t.status === 'APPROVED' ? `⭐${t.points || 0}` : t.status === 'SUBMITTED' ? '⏳' : '-'}</span></div>`).join('');
  };
}

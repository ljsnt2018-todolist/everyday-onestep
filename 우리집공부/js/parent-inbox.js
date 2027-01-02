// 부모 ✅ 승인 탭: 아이 칩(전체/아이별), 한 줄 카드 + 바로 [⭐ 승인], 누르면 펼쳐서 별·한마디·다시 하기, 보이는 것 모두 승인
import { sb, esc, check, toast } from './db.js';
import { face, who as named } from './face.js';
import { approveStudy, isStudy, gradeText } from './review.js';
import { pfImg, fill } from './proof.js';

let who = '';               // 고른 아이 칩 ('' = 전체)
const open = new Set();     // 펼친 카드 (실시간으로 다시 그려도 유지)

export function drawInbox(el, ctx, refresh) {
  if (el.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return; // 적고 있는 한마디가 지워지지 않게
  const star = ctx.fam.star_per_task ?? 1;
  const all = ctx.tasks.filter(t => t.status === 'SUBMITTED');
  const kid = Object.fromEntries(ctx.now.map(k => [k.id, k]));
  if (who && !kid[who]) who = '';
  const wait = all.filter(t => !who || t.child_id === who);
  // 펼친 카드에 적던 값(틀린 것·별·한마디)은 다시 그려도 남게
  const typed = [...el.querySelectorAll('[data-card] input')].map(i => [i.closest('[data-card]').dataset.card, i.className, i.value]);
  const chip = (id, label, n) => `<button class="chip ${who === id ? 'on' : ''}" data-who="${id}">${label} <b>${n}</b></button>`;

  el.innerHTML = `
    <div class="chiprow">${chip('', '전체', all.length)}${ctx.now.map(k =>
      chip(k.id, named(k, ctx.now), all.filter(t => t.child_id === k.id).length)).join('')}</div>
    ${wait.length > 1 ? `<button class="btn big" id="okAll" data-img="ok"><i class="ico">⭐</i> 보이는 것 모두 승인 (별 ${star}개씩)</button>` : ''}
    ${wait.length ? wait.map(t => {
      const k = kid[t.child_id] || {}, min = Math.round(t.active_seconds / 60), away = Math.round(t.away_seconds / 60), g = ctx.rv && isStudy(t);
      return `<div class="card task ap ${open.has(t.id) ? 'open' : ''}" data-card="${t.id}" style="border-left-color:${esc(t.subjects?.color_hex || '#999')}">
        <div class="aprow">
          ${face(k, ctx.now)}
          <span class="apt"><span class="muted small">${esc(t.subjects?.name || '')} · ${t.due_date.slice(5)} · ⏱${min}분${g ? ` · ${gradeText(t.wrong_count)}` : ''}${t.photo_path ? ' · 📷' : ''}${t.child_note ? ' · 💬' : ''}</span><br><b>${esc(t.title)}</b></span>
          <button class="btn small" data-act="ok" data-id="${t.id}" data-img="star"><i class="ico">⭐</i> 승인</button>
        </div>
        <div class="apmore">
          ${away ? `<p class="muted small">${t.workbooks?.has_lecture ? `강의 보느라 앱 밖에 있던 ${away}분 포함` : `앱 밖에 있던 ${away}분은 뺐어요`}</p>` : ''}
          ${pfImg(t.photo_path)}
          ${t.child_note ? `<div class="note" style="white-space:pre-wrap">${t.task_type === 'HOME_ACTIVITY' && t.photo_path ? '✏️ 오늘 배운 것<br>' : '💬 '}${esc(t.child_note)}</div>` : ''}
          ${g && t.review_what ? `<p class="small">🔁 다시 풀 곳: ${esc(t.review_what)}</p>` : ''}
          ${g ? `<label class="f small">틀린 개수 (비우면 채점 안 함, 0 = 다 맞음)</label>
          <div class="actions">
            <input type="number" class="wn" min="0" max="999" value="${t.wrong_count ?? ''}" style="flex:0 0 80px" aria-label="틀린 개수">
            <input class="ww" maxlength="200" value="${esc(t.wrong_note || '')}" placeholder="틀린 쪽·번호 (예: 35쪽 3번)">
          </div>` : ''}
          <div class="actions">
            <input type="number" class="pts" min="0" value="${star}" style="flex:0 0 80px" aria-label="별 개수">
            <input class="pnote" placeholder="한마디 (다시 하기는 꼭 적어요)">
          </div>
          <div class="actions">
            <button class="btn" data-act="ok" data-id="${t.id}">⭐ 별 주고 승인</button>
            <button class="btn ghost" data-act="no" data-id="${t.id}" data-img="redo"><i class="ico">↩️</i> 다시 하기</button>
          </div>
        </div>
      </div>`;
    }).join('') : '<p class="card center muted">기다리는 것이 없어요 👍</p>'}`;

  for (const [id, cls, v] of typed) { const i = el.querySelector(`[data-card="${id}"] input.${cls}`); if (i) i.value = v; }
  el.querySelectorAll('.ap.open').forEach(fill); // 펼친 카드만 사진을 불러옴 (잠깐 열리는 주소)
  el.onclick = async e => {
    const c = e.target.closest('[data-who]');
    if (c) { who = c.dataset.who; open.clear(); return drawInbox(el, ctx, refresh); }
    if (e.target.id === 'okAll' || e.target.closest('#okAll')) return okAll(wait, star, refresh, ctx.rv);
    const b = e.target.closest('button[data-id]');
    const card = e.target.closest('[data-card]');
    if (!b) { // 카드를 누르면 펼치기·접기 (입력칸 누를 때는 그대로)
      if (card && !e.target.closest('.apmore')) { card.classList.toggle('open'); open[card.classList.contains('open') ? 'add' : 'delete'](card.dataset.card); fill(card); }
      return;
    }
    const pts = card.querySelector('.pts'), note = card.querySelector('.pnote').value.trim();
    if (b.dataset.act === 'no' && !note) { card.classList.add('open'); card.querySelector('.pnote').focus(); return toast('다시 해야 하는 이유를 적어 주세요'); }
    b.disabled = true;
    try {
      if (b.dataset.act === 'ok') {
        const p = Math.max(0, parseInt(pts.value) || 0), wn = card.querySelector('.wn'), ww = card.querySelector('.ww');
        if (wn) { // 틀린 것: 비우면 채점 안 함, 0 이면 다 맞음, 1 이상이면 쪽·번호가 있어야 다시 풀기를 만듦
          const n = wn.value.trim() === '' ? null : Math.min(999, Math.max(0, parseInt(wn.value) || 0)), w = ww.value.trim();
          if (n > 0 && !w) { card.classList.add('open'); ww.focus(); return toast('틀린 쪽·번호를 적어 주세요'); }
          await approveStudy({ p_task: b.dataset.id, p_points: p, p_note: note || null, p_wrong: n, p_wrong_note: n > 0 ? w : null }).then(check);
        } else await sb.rpc('approve_task', { p_task: b.dataset.id, p_points: p, p_note: note || null }).then(check);
        toast(p ? `승인! 별 ${p}개 ⭐` : '승인했어요');
      } else {
        await sb.rpc('reject_task', { p_task: b.dataset.id, p_note: note }).then(check);
        toast('다시 하기로 돌려보냈어요');
      }
    } finally { b.disabled = false; }
    open.delete(b.dataset.id);
    document.activeElement?.blur();
    refresh();
  };
}

// 아이가 적은 틀린 것 그대로 승인 (고치려면 카드를 펼쳐 하나씩)
async function okAll(list, star, refresh, rv) {
  const none = rv ? list.filter(t => isStudy(t) && t.wrong_count == null).length : 0, pics = list.filter(t => t.photo_path).length;
  if (!confirm(`보이는 ${list.length}개를 모두 별 ${star}개씩 주고 승인할까요?${none ? `\n(채점 안 한 것 ${none}개)` : ''}${pics ? `\n(사진 있는 것 ${pics}개)` : ''}`)) return;
  let n = 0;
  for (const t of list) { // 하나씩 차례로 (중간에 실패하면 거기서 멈추고 알림)
    if (rv && isStudy(t)) await approveStudy({ p_task: t.id, p_points: star, p_note: null, p_wrong: t.wrong_count ?? null, p_wrong_note: t.wrong_note || null }).then(check);
    else await sb.rpc('approve_task', { p_task: t.id, p_points: star, p_note: null }).then(check);
    n++;
  }
  toast(`${n}개 승인! ⭐`);
  open.clear();
  refresh();
}

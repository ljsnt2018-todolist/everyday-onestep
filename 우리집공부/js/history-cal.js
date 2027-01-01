// 부모 📚 공부 내역 [📅 날짜별]: 달력 한 달(한 날에 점), 날을 누르면 아이별로 한 공부(과목·제목·시간·틀린 개수·별·한마디)와 승인된 집안일
// "한 날" = submitted_at 의 한국 날짜. 달마다 따로 불러오고 1000줄이 넘으면 나눠 받음(pages)
import { sb, me, esc, today } from './db.js';
import { who as named } from './face.js';
import { kst, md, hm, pages } from './history.js';
import { gradeText } from './review.js';
import { pfBtn } from './proof.js';

let ym = null, pick = null, gen = 0; // 보는 달 'YYYY-MM', 고른 날, 늦게 온 답 버리기
const WD = ['일', '월', '화', '수', '목', '금', '토'];
const add = (y, m) => { const d = new Date(Date.UTC(y, m - 1, 1)); return d.toISOString().slice(0, 7); }; // m 은 넘쳐도 됨

export async function drawCal(el, o) {
  ym ||= today().slice(0, 7);
  const [y, m] = ym.split('-').map(Number), next = add(y, m + 1), fid = me.profile.family_id, my = ++gen;
  el.innerHTML = '<p class="card center muted">불러오는 중…</p>';
  let tasks, chores = [];
  try {
    [tasks, chores] = await Promise.all([
      pages(() => sb.from('study_tasks')
        .select(`id,child_id,title,task_type,status,active_seconds,submitted_at,points,child_note,photo_path${o.rv ? ',wrong_count' : ''},subjects(name)`)
        .eq('family_id', fid).in('status', ['SUBMITTED', 'APPROVED'])
        .gte('submitted_at', `${ym}-01T00:00:00+09:00`).lt('submitted_at', `${next}-01T00:00:00+09:00`).order('id')),
      pages(() => sb.from('chore_logs').select('id,child_id,chore_name,amount,done_date').eq('family_id', fid).eq('status', 'APPROVED')
        .gte('done_date', `${ym}-01`).lt('done_date', `${next}-01`).order('id')).catch(() => []), // 용돈 SQL 전이면 없음
    ]);
  } catch (e) {
    if (my === gen) el.innerHTML = `<p class="card center warn">불러오지 못했어요. 조금 뒤 다시 눌러 주세요</p>`;
    return;
  }
  if (my !== gen || !el.isConnected) return; // 그사이 다른 달·칩을 눌렀으면 그만
  const mine = r => !o.who || r.child_id === o.who;
  const byDay = {};
  for (const t of tasks.filter(mine)) (byDay[kst(t.submitted_at)] ||= { t: [], c: [] }).t.push(t);
  for (const c of chores.filter(mine)) (byDay[c.done_date] ||= { t: [], c: [] }).c.push(c);
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cell = n => {
    const d = `${ym}-${String(n).padStart(2, '0')}`, x = byDay[d];
    return `<button class="hday${d === pick ? ' on' : ''}" data-day="${d}" style="min-height:48px;border-radius:10px;border:1px solid ${d === pick ? '#4338CA' : '#E5E7EB'};background:${x ? '#EEF2FF' : '#fff'};font:inherit;padding:2px">
      <b>${n}</b><br><span class="small">${x ? `${x.t.length ? '📖' + x.t.length : ''}${x.c.length ? '🧹' : ''}` : ''}</span></button>`;
  };
  el.innerHTML = `
    <div class="row" style="margin:8px 0"><button class="btn ghost" data-mon="-1" aria-label="지난달" style="flex:0 0 64px;width:64px">◀</button>
      <b>${y}년 ${m}월</b><button class="btn ghost" data-mon="1" aria-label="다음 달" style="flex:0 0 64px;width:64px">▶</button></div>
    <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:3px;text-align:center">
      ${WD.map(w => `<span class="small muted">${w}</span>`).join('')}
      ${'<span></span>'.repeat(first)}${Array.from({ length: last }, (_, i) => cell(i + 1)).join('')}
    </div>
    <div id="hdaybox">${pick?.startsWith(ym) ? dayBox(pick, byDay[pick], o.kids) : '<p class="muted small center">날짜를 누르면 그날 한 것이 보여요</p>'}</div>`;
  el.onclick = e => {
    const mon = e.target.closest('[data-mon]'), day = e.target.closest('[data-day]');
    if (mon) { ym = add(y, m + +mon.dataset.mon); pick = null; return drawCal(el, o); }
    if (day) {
      pick = day.dataset.day;
      el.querySelectorAll('.hday').forEach(b => { const on = b === day; b.classList.toggle('on', on); b.style.borderColor = on ? '#4338CA' : '#E5E7EB'; });
      el.querySelector('#hdaybox').innerHTML = dayBox(pick, byDay[pick], o.kids);
    }
  };
}

function dayBox(d, x, kids) {
  if (!x) return `<p class="card center muted small">${md(d)} 에는 한 것이 없어요</p>`;
  const ids = [...new Set([...x.t, ...x.c].map(r => r.child_id))];
  return ids.map(id => {
    const k = kids.find(z => z.id === id), t = x.t.filter(r => r.child_id === id), c = x.c.filter(r => r.child_id === id);
    return `<div class="card"><b>${k ? named(k, kids) : ''}</b> <span class="muted small">${md(d)}</span>
      ${t.map(r => `<div class="small" style="margin-top:6px">${esc(r.subjects?.name || '')} · ${esc(r.title)} ${pfBtn(r.photo_path)}<br>
        <span class="muted">⏱ ${hm(r.active_seconds || 0)}${'wrong_count' in r && ['MAIN_STUDY', 'REVIEW'].includes(r.task_type) ? ` · ${gradeText(r.wrong_count)}` : ''}
        · ${r.status === 'APPROVED' ? `⭐ ${r.points || 0}` : '⏳ 확인 기다림'}${r.child_note ? ` · 💬 ${esc(r.child_note)}` : ''}</span></div>`).join('')}
      ${c.map(r => `<div class="small" style="margin-top:6px">🧹 ${esc(r.chore_name)} <span class="muted">+${(r.amount || 0).toLocaleString()}원</span></div>`).join('')}
    </div>`;
  }).join('');
}

// 아이: 내 용돈 (남은 돈, 모으는 목표, 집안일 했어요, 용돈 기입장). 셋째(KINDER)는 그림 화면 money-kid.js
// 실제 돈은 부모가 직접 주고, 앱은 기록만 함. 쓰기는 SQL 함수(report_chore)로만
import { sb, me, $app, esc, toast, route, go } from './db.js';
import { drawKinder } from './money-kid.js';

export const won = n => `${(n || 0).toLocaleString('ko-KR')}원`;
export const KIND = { ALLOWANCE: '💵 기본 용돈', CHORE: '🧹 집안일', SPEND: '🛒 쓴 돈', EXTRA: '🎁 더 받은 돈' };
// 기입장 한 줄 글 (아이·부모 같이 씀). 부모가 총 금액을 맞춘 줄은 종류 대신 ✏️ 금액 맞추기
export const lineText = r => String(r.reason || '').startsWith('금액 맞추기') ? '✏️ ' + r.reason : `${KIND[r.kind]} · ${r.reason}`;
const LOG = { SUBMITTED: '⏳ 확인 기다리는 중', APPROVED: '✅ 받았어요', REJECTED: '↩️ 다시 해 볼까요?' };

route('money', async () => {
  const p = me.profile;
  const [prof, led, chores, logs] = await Promise.all([
    sb.from('profiles').select('goal_name,goal_amount,monthly_allowance,allowance_day').eq('id', p.id).single(),
    sb.from('money_ledger').select('*').eq('child_id', p.id).order('created_at', { ascending: false }),
    sb.from('chores').select('*').eq('is_active', true).order('amount', { ascending: false }),
    sb.from('chore_logs').select('*').eq('child_id', p.id).order('created_at', { ascending: false }).limit(10),
  ]);
  if (led.error || chores.error) {
    $app().innerHTML = `<div class="card"><p>용돈 기능이 아직 준비되지 않았어요.<br>엄마·아빠에게 알려 주세요.</p>
      <button class="btn" id="home">처음으로</button></div>`;
    document.getElementById('home').onclick = () => go('today');
    return;
  }
  const g = prof.data || {}, rows = led.data, total = rows.reduce((n, r) => n + r.delta, 0);
  // 이 아이 집안일만 (for_kids 가 비어 있으면 모두, update_money2.sql 전에는 열이 없어서 모두)
  chores.data = chores.data.filter(c => !c.for_kids?.length || c.for_kids.includes(p.id));
  if (p.level_type === 'KINDER') return drawKinder({ total, goal: g, chores: chores.data, logs: logs.data || [] });
  const pct = g.goal_amount ? Math.min(100, Math.round(Math.max(total, 0) / g.goal_amount * 100)) : 0;

  $app().innerHTML = `
    <header class="top">
      <button class="btn ghost small" id="home" aria-label="처음 화면">🏠</button>
      <b>💰 내 용돈</b>
    </header>
    <div class="card center">
      <div class="muted">지금 모은 돈</div>
      <div class="money-big">${won(total)}</div>
      ${g.monthly_allowance ? `<div class="muted small">매달 ${g.allowance_day}일에 기본 용돈 ${won(g.monthly_allowance)}</div>` : ''}
    </div>
    ${g.goal_name && g.goal_amount ? `<div class="card">
      <div class="row"><b>🎯 ${esc(g.goal_name)}</b><span class="muted">${won(g.goal_amount)}</span></div>
      <div class="bar"><i style="width:${pct}%"></i></div>
      <div class="muted small">${pct >= 100 ? '목표 달성! 🎉' : `${won(g.goal_amount - Math.max(total, 0))} 더 모으면 돼요`}</div>
    </div>` : ''}

    <h2>🧹 집안일 했어요</h2>
    <div class="grid2">
      ${chores.data.map(c => `<button class="btn ghost chore" data-c="${c.id}">${esc(c.name)}<br><b>+${won(c.amount)}</b></button>`).join('')
        || '<p class="muted">아직 집안일 목록이 없어요</p>'}
    </div>
    ${logs.data.length ? `<div class="card">
      ${logs.data.map(l => `<div class="row small"><span>${esc(l.done_date.slice(5))} ${esc(l.chore_name)} ${won(l.amount)}</span>
        <span>${LOG[l.status]}</span></div>${l.parent_note ? `<div class="muted small">💬 ${esc(l.parent_note)}</div>` : ''}`).join('')}
    </div>` : ''}

    <h2>📒 용돈 기입장</h2>
    <div class="card">
      ${rows.slice(0, 30).map(r => `<div class="row small">
        <span>${esc(r.created_at.slice(5, 10))} ${esc(lineText(r))}</span>
        <b class="${r.delta < 0 ? 'minus' : 'plus'}">${r.delta > 0 ? '+' : ''}${won(r.delta)}</b></div>`).join('')
        || '<p class="muted">아직 기록이 없어요</p>'}
    </div>`;

  document.getElementById('home').onclick = () => go('today');
  $app().querySelectorAll('[data-c]').forEach(b => b.onclick = async () => {
    b.disabled = true;
    const { error } = await sb.rpc('report_chore', { p_chore: b.dataset.c });
    if (error) { b.disabled = false; return toast(error.message); }
    toast('엄마·아빠가 확인하면 용돈이 들어와요 👍');
    go('money');
  });
});

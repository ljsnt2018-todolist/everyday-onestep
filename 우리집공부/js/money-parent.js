// 부모: 용돈 관리 (집안일 승인, 아이별 설정·쓴 돈/더 준 돈 기록·기입장, 집안일 목록)
// 기입장·승인은 SQL 함수(review_chore, money_record, money_delete)로만. 설정·집안일 목록은 부모 권한으로 직접
import { sb, byOrder, me, $app, esc, check, toast, route, go } from './db.js';
import { won, lineText } from './money.js';
import { who } from './face.js';

route('moneyp', async () => {
  const fid = me.profile.family_id;
  const [kids, led, chores, logs, col] = await Promise.all([
    sb.from('profiles').select('*').eq('family_id', fid).eq('role', 'CHILD'),
    sb.from('money_ledger').select('*').order('created_at', { ascending: false }),
    sb.from('chores').select('*').eq('is_active', true).order('amount', { ascending: false }),
    sb.from('chore_logs').select('*').eq('status', 'SUBMITTED').order('created_at'),
    sb.from('chores').select('for_kids').limit(1), // 아이별 집안일 열(update_money2.sql)이 있는지
  ]);
  const perKid = !col.error;
  if (led.error || chores.error) {
    $app().innerHTML = `<div class="card"><b>용돈 기능을 쓰려면</b>
      <p class="small">Supabase → SQL Editor 에서 <b>update_money.sql</b> 을 한 번 실행해 주세요.</p>
      <p class="muted small">${esc(led.error?.message || chores.error?.message)}</p>
      <button class="btn" id="back">⬅️ 부모 홈</button></div>`;
    document.getElementById('back').onclick = () => go('parent');
    return;
  }
  const K = byOrder(kids.data || []), nick = id => { const k = K.find(x => x.id === id); return k ? who(k, K) : ''; };
  const sum = id => led.data.filter(r => r.child_id === id).reduce((n, r) => n + r.delta, 0);
  // 누가 하는지 고르기: 비어 있으면 모두. 세 명 다 고르면 비워서 저장, 아무도 안 고르면 막음
  const pick = c => perKid ? `<div class="row small chkids">${K.map(k => `<label><input type="checkbox" data-k="${k.id}"
    ${!c?.for_kids?.length || c.for_kids.includes(k.id) ? 'checked' : ''}> ${nick(k.id)}</label>`).join(' ')}</div>` : '';
  const kidsOf = el => {
    if (!perKid) return {};
    const on = [...el.querySelectorAll('[data-k]')].filter(x => x.checked).map(x => x.dataset.k);
    return on.length === K.length ? { for_kids: null } : on.length ? { for_kids: on } : false;
  };

  $app().innerHTML = `
    <header class="top">
      <button class="btn ghost small" id="back">⬅️ 부모 홈</button>
      <b>💰 용돈 관리</b>
    </header>
    <p class="muted small">실제 돈은 직접 주고, 여기에는 기록만 해요. 기본 용돈은 지급일이 지나고 앱을 열면 저절로 적혀요.</p>

    <h2>집안일 확인 ${logs.data.length ? `<span class="muted">${logs.data.length}건</span>` : ''}</h2>
    ${logs.data.map(l => `<div class="card">
      <div class="row"><b>${nick(l.child_id)} · ${esc(l.chore_name)}</b><span>${won(l.amount)}</span></div>
      <div class="muted small">${esc(l.done_date)}${l.child_note ? ' · ' + esc(l.child_note) : ''}</div>
      <div class="actions">
        <button class="btn" data-ok="${l.id}">✅ 승인</button>
        <button class="btn ghost" data-no="${l.id}">↩️ 다시</button>
      </div></div>`).join('') || '<p class="card muted">확인할 집안일이 없어요</p>'}

    <h2>아이별 용돈</h2>
    ${K.map(k => `<div class="card" data-kid="${k.id}">
      <div class="row"><b>${who(k, K)}</b><b class="money-mid" data-total>${won(sum(k.id))}</b></div>
      <button class="btn ghost small" data-fix>✏️ 총 금액 고치기</button>
      <div data-fixbox data-shown="${sum(k.id)}" hidden>
        <div class="row small"><span>실제로 가지고 있는 돈</span><input type="number" min="0" step="1" inputmode="numeric" data-real value="${sum(k.id)}" style="width:130px"></div>
        <div class="row small"><span>메모 (선택)</span><input data-memo maxlength="40" placeholder="예: 지난달 심부름 빠짐" style="width:180px"></div>
        <p class="small" data-prev></p>
        <div class="actions"><button class="btn" data-fixsave>저장</button><button class="btn ghost" data-fixno>취소</button></div>
      </div>
      <label class="row small"><span>용돈 기능 쓰기</span><input type="checkbox" data-f="money_enabled" ${k.money_enabled ? 'checked' : ''}></label>
      <div class="row small"><span>매달 기본 용돈</span><input type="number" min="0" step="1000" data-f="monthly_allowance" value="${k.monthly_allowance}" style="width:120px"></div>
      <div class="row small"><span>지급일 (매달)</span><input type="number" min="1" max="31" data-f="allowance_day" value="${k.allowance_day}" style="width:90px"></div>
      <div class="row small"><span>모으는 목표</span><input data-f="goal_name" value="${esc(k.goal_name || '')}" placeholder="예: 레고" style="width:140px"></div>
      <div class="row small"><span>목표 금액</span><input type="number" min="0" step="1000" data-f="goal_amount" value="${k.goal_amount ?? ''}" style="width:120px"></div>
      <button class="btn ghost small" data-save="${k.id}">설정 저장</button>
      <div class="actions" style="margin-top:10px">
        <input type="number" min="1" placeholder="금액" data-amt style="width:110px">
        <input placeholder="내용 (예: 과자)" data-why>
      </div>
      <div class="actions">
        <button class="btn" data-rec="SPEND">🛒 쓴 돈</button>
        <button class="btn ghost" data-rec="EXTRA">🎁 더 주기</button>
      </div>
      <details><summary class="small">📒 기입장 최근 20개</summary>
        ${led.data.filter(r => r.child_id === k.id).slice(0, 20).map(r => `<div class="row small">
          <span>${esc(r.created_at.slice(5, 10))} ${esc(lineText(r))}</span>
          <span><b class="${r.delta < 0 ? 'minus' : 'plus'}">${r.delta > 0 ? '+' : ''}${won(r.delta)}</b>
          <button class="link" data-del="${r.id}" aria-label="지우기">🗑</button></span></div>`).join('') || '<p class="muted small">기록 없음</p>'}
      </details>
    </div>`).join('')}

    <h2>집안일 목록</h2>
    <div class="card">
      <p class="muted small">${perKid ? '집안일마다 누가 하는지 골라요.' : 'update_money2.sql 을 실행하면 집안일마다 누가 하는지 고를 수 있어요.'} 셋째용은 이름 앞에 이모지를 붙이면 그림으로 보여요 (예: 🧸 장난감 정리)</p>
      ${chores.data.map(c => `<div data-ch="${c.id}"><div class="row small">
        <input data-n value="${esc(c.name)}" style="flex:1">
        <input type="number" min="0" step="100" data-a value="${c.amount}" style="width:100px">
        <button class="btn ghost small" data-chsave>저장</button>
        <button class="link" data-choff aria-label="빼기">🗑</button></div>${pick(c)}</div>`).join('')}
      <div id="newChore"><div class="row small">
        <input id="newName" placeholder="새 집안일 (예: 신발 정리)" style="flex:1">
        <input type="number" min="0" step="100" id="newAmt" placeholder="금액" style="width:100px">
        <button class="btn small" id="addChore">추가</button>
      </div>${pick(null)}</div>
    </div>`;

  const app = $app(), again = () => go('moneyp');
  document.getElementById('back').onclick = () => go('parent');

  const review = async (id, ok) => {
    const note = ok ? null : prompt('아이에게 한마디 (선택)') || null;
    await sb.rpc('review_chore', { p_log: id, p_ok: ok, p_note: note }).then(check);
    toast(ok ? '승인했어요. 기입장에 적었어요' : '다시 하도록 돌려보냈어요');
    again();
  };
  app.querySelectorAll('[data-ok]').forEach(b => b.onclick = () => review(b.dataset.ok, true));
  app.querySelectorAll('[data-no]').forEach(b => b.onclick = () => review(b.dataset.no, false));

  app.querySelectorAll('[data-save]').forEach(b => b.onclick = async () => {
    const card = b.closest('[data-kid]'), f = n => card.querySelector(`[data-f="${n}"]`);
    const day = Math.min(31, Math.max(1, +f('allowance_day').value || 25));
    await sb.from('profiles').update({
      money_enabled: f('money_enabled').checked,
      monthly_allowance: Math.max(0, +f('monthly_allowance').value || 0),
      allowance_day: day,
      goal_name: f('goal_name').value.trim() || null,
      goal_amount: +f('goal_amount').value || null,
    }).eq('id', card.dataset.kid).then(check);
    toast('저장했어요');
    again();
  });

  app.querySelectorAll('[data-rec]').forEach(b => b.onclick = async () => {
    const card = b.closest('[data-kid]');
    const amt = Math.abs(Math.round(+card.querySelector('[data-amt]').value || 0));
    const why = card.querySelector('[data-why]').value.trim();
    if (!amt || !why) return toast('금액과 내용을 적어 주세요');
    await sb.rpc('money_record', { p_child: card.dataset.kid, p_delta: amt, p_kind: b.dataset.rec, p_reason: why }).then(check);
    toast('기입장에 적었어요');
    again();
  });

  // 총 금액 고치기: 숫자를 덮어쓰지 않고 차이만큼 기입장에 한 줄(금액 맞추기). 잘못 맞추면 그 줄만 🗑
  const real = box => { const v = box.querySelector('[data-real]').value.trim(); return /^\d{1,9}$/.test(v) ? +v : null; };
  const preview = box => {
    const now = +box.dataset.shown, v = real(box), d = v === null ? 0 : v - now;
    box.querySelector('[data-prev]').textContent = v === null ? '0원 이상 숫자로 적어 주세요'
      : d === 0 ? '이미 같은 금액이에요' : `지금 ${won(now)} → ${won(v)} (${d > 0 ? '+' : '−'}${won(Math.abs(d))}을 기입장에 적어요)`;
  };
  const total = async id => { // 기입장을 다시 읽어 합계 (한 번에 1000줄까지라 나눠 읽음)
    let n = 0;
    for (let from = 0; ; from += 1000) {
      const { data, error } = await sb.from('money_ledger').select('delta').eq('child_id', id).order('id').range(from, from + 999);
      if (error) throw error;
      data.forEach(r => { n += r.delta; });
      if (data.length < 1000) return n;
    }
  };
  app.querySelectorAll('[data-fix]').forEach(b => b.onclick = () => {
    const box = b.closest('[data-kid]').querySelector('[data-fixbox]');
    box.hidden = false; b.hidden = true; preview(box);
  });
  app.querySelectorAll('[data-fixno]').forEach(b => b.onclick = () => {
    const card = b.closest('[data-kid]'), box = card.querySelector('[data-fixbox]');
    box.hidden = true; card.querySelector('[data-fix]').hidden = false;
    box.querySelector('[data-real]').value = box.dataset.shown; box.querySelector('[data-memo]').value = '';
  });
  app.querySelectorAll('[data-real]').forEach(i => i.oninput = () => preview(i.closest('[data-fixbox]')));
  app.querySelectorAll('[data-fixsave]').forEach(b => b.onclick = async () => {
    const card = b.closest('[data-kid]'), box = card.querySelector('[data-fixbox]'), v = real(box);
    if (v === null) return toast(box.querySelector('[data-real]').value.trim() ? '0원 이상 숫자로 적어 주세요' : '실제로 가지고 있는 돈을 적어 주세요');
    if (b.disabled) return;
    b.disabled = true;
    try {
      const now = await total(card.dataset.kid);
      if (now !== +box.dataset.shown) { // 화면을 연 사이 승인·기본 용돈이 들어옴 → 새 금액 보고 다시 확인
        box.dataset.shown = now; card.querySelector('[data-total]').textContent = won(now); preview(box);
        return toast(`그 사이 금액이 ${won(now)}으로 바뀌었어요. 다시 보고 저장해 주세요`);
      }
      const d = v - now, memo = box.querySelector('[data-memo]').value.trim();
      if (!d) return toast('이미 같은 금액이에요');
      const { error } = await sb.rpc('money_record', { p_child: card.dataset.kid, p_delta: Math.abs(d), p_kind: d > 0 ? 'EXTRA' : 'SPEND',
        p_reason: memo ? `금액 맞추기 (${memo})` : '금액 맞추기' });
      if (error) throw error;
      toast(`${won(v)}으로 맞췄어요`);
      again();
    } catch (e) {
      toast('저장하지 못했어요. 인터넷을 보고 다시 눌러 주세요');
    } finally { b.disabled = false; }
  });

  app.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    if (!confirm('이 기록을 지울까요? 되돌릴 수 없어요')) return;
    await sb.rpc('money_delete', { p_id: b.dataset.del }).then(check);
    again();
  });

  app.querySelectorAll('[data-chsave]').forEach(b => b.onclick = async () => {
    const r = b.closest('[data-ch]'), name = r.querySelector('[data-n]').value.trim();
    if (!name) return toast('이름을 적어 주세요');
    const sel = kidsOf(r);
    if (!sel) return toast('누가 하는지 한 명 이상 골라 주세요');
    await sb.from('chores').update({ name, amount: Math.max(0, +r.querySelector('[data-a]').value || 0), ...sel })
      .eq('id', r.dataset.ch).then(check);
    toast('저장했어요');
  });
  app.querySelectorAll('[data-choff]').forEach(b => b.onclick = async () => {
    if (!confirm('이 집안일을 목록에서 뺄까요? (지난 기록은 남아요)')) return;
    await sb.from('chores').update({ is_active: false }).eq('id', b.closest('[data-ch]').dataset.ch).then(check);
    again();
  });
  document.getElementById('addChore').onclick = async () => {
    const name = document.getElementById('newName').value.trim(), amount = Math.max(0, +document.getElementById('newAmt').value || 0);
    if (!name) return toast('집안일 이름을 적어 주세요');
    const sel = kidsOf(document.getElementById('newChore'));
    if (!sel) return toast('누가 하는지 한 명 이상 골라 주세요');
    await sb.from('chores').insert({ family_id: fid, name, amount, ...sel }).then(check);
    again();
  };
});

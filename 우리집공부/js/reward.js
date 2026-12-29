// 아이: 🎁 별로 바꾸기. 부모가 켠 상을 별로 신청 → 부모가 승인하면 그때 별이 줄어듦 (SQL request_reward)
// 쓸 수 있는 별 = 모은 별 − 확인 기다리는 신청의 별. 셋째(KINDER)는 큰 그림 칸 + 읽어 주기
import { sb, me, $app, esc, toast, route, go, nav, offline, NET_MSG } from './db.js';
import { say, hush } from './play-gen.js';
import { split } from './money-kid.js';

const MARK = { SUBMITTED: '⏳', APPROVED: '✅', REJECTED: '↩️' };
const LOG = { SUBMITTED: '⏳ 기다리는 중', APPROVED: '✅ 받았어요', REJECTED: '↩️ 다음에 해요' };
const mine = (r, id) => !r.for_kids?.length || r.for_kids.includes(id);
const emo = name => { const [e, n] = split(name); return n === String(name || '') ? ['🎁', n] : [e, n]; }; // 이모지가 없으면 🎁
let busy = false; // 보내는 중에는 다른 상도 안 눌림

// 홈 [내 기록]·[놀이방]에 단추를 보일지: 내가 바꿀 수 있는 켜진 상이나 지난 신청이 있을 때만. 표가 없으면(SQL 전) false
export async function rewardShown(p) {
  try {
    const [r, l] = await Promise.all([
      sb.from('rewards').select('for_kids').eq('is_active', true),
      sb.from('reward_logs').select('id').eq('child_id', p.id).limit(1),
    ]);
    return !r.error && !l.error && (r.data.some(x => mine(x, p.id)) || l.data.length > 0);
  } catch { return false; }
}

async function load(p) {
  const [prof, rw, logs, wait] = await Promise.all([
    sb.from('profiles').select('total_points').eq('id', p.id).single(),
    sb.from('rewards').select('*').eq('is_active', true).order('cost'),
    sb.from('reward_logs').select('*').eq('child_id', p.id).order('created_at', { ascending: false }).limit(10),
    sb.from('reward_logs').select('reward_id,cost').eq('child_id', p.id).eq('status', 'SUBMITTED'),
  ]);
  const err = prof.error || rw.error || logs.error || wait.error;
  if (err) return { err };
  const waiting = wait.data.reduce((n, l) => n + l.cost, 0);
  return { total: prof.data.total_points, waiting, free: prof.data.total_points - waiting,
    pend: new Set(wait.data.map(l => l.reward_id)), list: rw.data.filter(r => mine(r, p.id)), logs: logs.data };
}

route('reward', async () => {
  const p = me.profile, d = await load(p);
  if (nav.name !== 'reward') return; // 읽는 사이 홈으로 나갔으면 그리지 않음
  if (d.err) {
    $app().innerHTML = `<div class="card center"><p>${offline(d.err) ? NET_MSG : '별로 바꾸기가 아직 준비되지 않았어요.<br>엄마·아빠에게 알려 주세요.'}</p>
      <button class="btn" id="home">처음으로</button></div>`;
    document.getElementById('home').onclick = () => go('today', p.level_type === 'KINDER' ? 'room' : 'me');
    return;
  }
  draw(p, d);
});

function draw(p, d) {
  const kinder = p.level_type === 'KINDER', need = r => Math.max(0, r.cost - d.free);
  const pct = r => Math.min(100, Math.round(Math.max(d.free, 0) / r.cost * 100));
  busy = false;
  $app().innerHTML = `${CSS}
    <header class="top">
      <button class="btn ghost small" id="home" aria-label="${kinder ? '놀이방' : '내 기록'}">🏠</button>
      <b>🎁 별로 바꾸기</b>
    </header>
    <div class="card center rstar">
      <span data-img="star" style="--img:${kinder ? 72 : 48}px"><i class="ico">⭐</i></span>
      <div class="money-big">${Math.max(d.free, 0)}</div>
      ${kinder ? '' : '<div class="muted small">쓸 수 있는 별</div>'}
      ${d.waiting ? `<div class="muted small">⏳ ${kinder ? d.waiting : `확인 기다리는 별 ${d.waiting}개`}</div>` : ''}
    </div>
    ${kinder ? `<div class="kchores">${d.list.map(r => {
      const [e, n] = emo(r.name), can = !need(r) && !d.pend.has(r.id);
      return `<button class="btn ghost kchore${can ? '' : ' rdim'}" data-r="${r.id}">
        ${d.pend.has(r.id) ? '<span class="kmark">⏳</span>' : ''}<span class="kemo">${e}</span>
        <span>${esc(n)}</span><b>⭐ ${r.cost}</b><span class="bar" style="width:80%"><i style="width:${pct(r)}%"></i></span></button>`;
    }).join('') || '<p class="card center muted" style="grid-column:1/-1">아직 없어요</p>'}</div>`
    : d.list.map(r => `<div class="card">
      <div class="row"><b>${esc(r.name)}</b><b>⭐ ${r.cost}</b></div>
      <div class="bar"><i style="width:${pct(r)}%"></i></div>
      ${d.pend.has(r.id) ? '<p class="small">⏳ 엄마·아빠가 확인하고 있어요</p>'
        : need(r) ? `<p class="muted small">${need(r)}개 더 모으면 돼요</p>`
        : `<button class="btn" data-r="${r.id}" style="margin-top:8px">바꾸기</button>`}
    </div>`).join('') || '<p class="card muted">아직 바꿀 수 있는 것이 없어요</p>'}
    ${d.logs.length ? (kinder
      ? `<div class="card kdone" aria-label="바꾼 것">${d.logs.map(l => `<span>${emo(l.reward_name)[0]}${MARK[l.status]}</span>`).join('')}</div>`
      : `<h2>지난 신청</h2><div class="card">${d.logs.map(l => `<div class="row small">
          <span>${esc(l.created_at.slice(5, 10))} ${esc(l.reward_name)} ⭐${l.cost}</span><span>${LOG[l.status]}</span></div>
          ${l.parent_note ? `<div class="muted small">💬 ${esc(l.parent_note)}</div>` : ''}`).join('')}</div>`) : ''}`;

  document.getElementById('home').onclick = () => { hush(); go('today', kinder ? 'room' : 'me'); };
  $app().querySelectorAll('[data-r]').forEach(b => b.onclick = () => {
    if (busy) return;
    const r = d.list.find(x => x.id === b.dataset.r), [e, n] = emo(r.name);
    if (kinder) {
      if (d.pend.has(r.id)) return say(`${n}. 엄마 아빠가 확인하고 있어요`, 'ko-KR');
      if (need(r)) return say(`${n}. 별을 조금 더 모아요`, 'ko-KR');
      say(`${n} 바꿀까요?`, 'ko-KR');
    }
    ask(kinder ? `<span style="font-size:72px">${e}</span><br>${esc(n)}` : `별 ${r.cost}개로 ${esc(r.name)}, 바꿀까요?`,
      yes => yes && send(p, r, b));
  });
}

async function send(p, r, b) {
  if (busy) return;
  busy = true; b.disabled = true;
  const { error } = await sb.rpc('request_reward', { p_reward: r.id });
  const here = nav.name === 'reward'; // 답이 늦게 와 그 사이 나갔으면 알림만, 화면은 그대로
  if (!error) { toast('엄마·아빠가 확인하면 받을 수 있어요 👍'); return here && go('reward'); }
  toast(offline(error) ? NET_MSG : error.message);
  if (!here) return;
  const d = await load(p); // 실제로 신청됐는지 다시 읽어 보여 줌 (못 읽으면 지금 화면에서 다시 누를 수 있게)
  if (nav.name !== 'reward') return;
  if (!d.err) return draw(p, d);
  busy = false; b.disabled = false;
}

// 바꿀까요? 네·아니요 (두 번 눌러도 한 번만)
function ask(q, done) {
  document.getElementById('ask-rw')?.remove();
  document.body.insertAdjacentHTML('beforeend', `<div class="sheet-bg" id="ask-rw"><div class="card center sheet ask">
    <div class="ask-q">${q}</div>
    <div class="actions"><button class="btn" id="rw-yes"><i class="ico">✅</i> 네</button>
      <button class="btn ghost" id="rw-no"><i class="ico">❌</i> 아니요</button></div></div></div>`);
  const box = document.getElementById('ask-rw');
  let once = false;
  const end = yes => { if (once) return; once = true; hush(); box.remove(); done(yes); };
  box.onclick = e => (e.target === box || e.target.closest('#rw-no')) && end(false);
  document.getElementById('rw-yes').onclick = () => end(true);
}

const CSS = `<style>
.rstar .money-big { margin: 2px 0; }
.kchores { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; }
.kchore { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 14px 6px; margin: 0; position: relative; }
.kchore .kemo { font-size: 64px; line-height: 1.1; }
.kchore .kmark { position: absolute; top: 6px; right: 10px; font-size: 32px; }
.kchore .bar { display: block; }
.kchore.rdim { opacity: .45; }
.kdone { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; font-size: 34px; }
</style>`;

// 셋째(유치원) 💰 용돈: 글 대신 그림. 저금통 + 모은 돈 크게 + 돈 모양(1만 원까지), 목표 막대,
// 집안일 큰 버튼(이름 앞 이모지 크게) → 이름 읽어 주고 "했어요?" ✅·❌ → report_chore. 기입장은 안 보임
import { sb, $app, esc, toast, today, go } from './db.js';
import { say, hush } from './play-gen.js';
import { won } from './money.js';

const LEAD = /^(\p{Extended_Pictographic}|\p{Regional_Indicator})[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F\u200D]*/u;
// 이름 앞 이모지와 나머지 이름 ("🧸 장난감 정리" → ["🧸", "장난감 정리"]), 이모지가 없으면 🧹
export const split = name => { const m = String(name || '').match(LEAD); return m ? [m[0], name.slice(m[0].length).trim()] : ['🧹', String(name || '')]; };
// 모은 돈 → 돈 모양 개수 (1000·500·100원), 1만 원이 넘으면 그리지 않음
export const coins = total => {
  if (total <= 0 || total > 10000) return null;
  const a = Math.floor(total / 1000), b = Math.floor(total % 1000 / 500), c = Math.floor(total % 500 / 100);
  return [...Array(a).fill(1000), ...Array(b).fill(500), ...Array(c).fill(100)];
};
let busy = false; // 보내는 중에는 다른 집안일도 안 눌림
const MARK = { SUBMITTED: '⏳', APPROVED: '✅', REJECTED: '↩️' };

const CSS = `<style>
.kmoney { text-align: center; }
.kmoney .money-big { font-size: 56px; margin: 4px 0; }
.kcoins { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; margin-top: 8px; }
.kbill { width: 64px; height: 34px; border-radius: 6px; background: #86C98A; border: 2px solid #3F8F4A; color: #1F5E2A; font: 800 14px/30px sans-serif; }
.kcoin { width: 40px; height: 40px; border-radius: 50%; font: 800 12px/36px sans-serif; border: 2px solid; }
.kcoin.c500 { background: #F2D46B; border-color: #B8962A; color: #6B5310; }
.kcoin.c100 { background: #D9DDE3; border-color: #8C939C; color: #3F4650; width: 34px; height: 34px; line-height: 30px; }
.kchores { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; }
.kchore { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 14px 6px; margin: 0; position: relative; }
.kchore .kemo { font-size: 64px; line-height: 1.1; }
.kchore .kmark { position: absolute; top: 6px; right: 10px; font-size: 32px; }
.kdone { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; font-size: 34px; }
</style>`;

export function drawKinder({ total, goal, chores, logs }) {
  const d = today(), pct = goal.goal_amount ? Math.min(100, Math.round(Math.max(total, 0) / goal.goal_amount * 100)) : 0;
  const todayLog = id => logs.find(l => l.chore_id === id && l.done_date === d); // 가장 최근 것 (시간 역순)
  const c = coins(total);
  $app().innerHTML = `${CSS}
    <header class="top">
      <button class="btn ghost small" id="home" aria-label="놀이방">🏠</button>
      <b>💰 내 용돈</b>
    </header>
    <div class="card kmoney">
      <span data-img="money" style="--img:120px"><i class="ico" style="font-size:80px">🐷</i></span>
      <div class="money-big">${won(total)}</div>
      ${c ? `<div class="kcoins">${c.map(v => v === 1000 ? '<span class="kbill">1000</span>' : `<span class="kcoin c${v}">${v}</span>`).join('')}</div>` : ''}
    </div>
    ${goal.goal_name && goal.goal_amount ? `<div class="card">
      <div class="row"><b>🎯 ${esc(goal.goal_name)}</b><b>${pct >= 100 ? '🎉' : ''}</b></div>
      <div class="bar"><i style="width:${pct}%"></i></div></div>` : ''}
    <div class="kchores">${chores.map(ch => {
      const [emo, name] = split(ch.name), st = todayLog(ch.id)?.status;
      return `<button class="btn ghost kchore" data-c="${ch.id}" data-st="${st || ''}">
        ${MARK[st] ? `<span class="kmark">${MARK[st]}</span>` : ''}<span class="kemo">${emo}</span>
        <span>${esc(name)}</span><b>+${won(ch.amount)}</b></button>`;
    }).join('') || '<p class="card center muted" style="grid-column:1/-1">아직 집안일이 없어요</p>'}</div>
    ${logs.length ? `<div class="card kdone" aria-label="한 것">${logs.slice(0, 10).map(l =>
      `<span>${split(l.chore_name)[0]}${MARK[l.status] || ''}</span>`).join('')}</div>` : ''}`;

  document.getElementById('home').onclick = () => { hush(); go('today', 'room'); };
  busy = false;
  $app().querySelectorAll('[data-c]').forEach(b => b.onclick = () => {
    const ch = chores.find(x => x.id === b.dataset.c), [emo, name] = split(ch.name);
    if (busy) return;
    if (b.dataset.st === 'SUBMITTED') { say('엄마 아빠가 확인하고 있어요', 'ko-KR'); return toast('⏳ 엄마·아빠가 확인하고 있어요'); }
    say(`${name} 했어요?`, 'ko-KR');
    ask(emo, name, async yes => {
      if (!yes || busy) return;
      busy = true;
      const { error } = await sb.rpc('report_chore', { p_chore: ch.id });
      if (error) { busy = false; return toast(error.message); }
      toast('⏳ 엄마·아빠가 확인하면 들어와요');
      go('money');
    });
  });
}

// "했어요?" 큰 ✅·❌ (두 번 눌러도 한 번만)
function ask(emo, name, done) {
  document.getElementById('ask-chore')?.remove();
  document.body.insertAdjacentHTML('beforeend', `<div class="sheet-bg" id="ask-chore"><div class="card center sheet ask">
    <div class="ask-q"><span style="font-size:72px">${emo}</span><br>${esc(name)} 했어요?</div>
    <div class="actions"><button class="btn" id="ch-yes"><i class="ico">✅</i> 네</button>
      <button class="btn ghost" id="ch-no"><i class="ico">❌</i> 아니요</button></div></div></div>`);
  const box = document.getElementById('ask-chore');
  let once = false;
  const end = yes => { if (once) return; once = true; hush(); box.remove(); done(yes); };
  box.onclick = e => (e.target === box || e.target.closest('#ch-no')) && end(false);
  document.getElementById('ch-yes').onclick = () => end(true);
}

// node 검사: 이모지 나누기, 돈 모양 개수
export function selfTest() {
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const ok = eq(split('🧸 장난감 정리'), ['🧸', '장난감 정리']) && eq(split('설거지'), ['🧹', '설거지'])
    && eq(split('👩‍🍳요리 돕기'), ['👩‍🍳', '요리 돕기']) && eq(coins(2700), [1000, 1000, 500, 100, 100])
    && coins(0) === null && coins(10001) === null && coins(10000).length === 10 && eq(coins(150), [100]);
  return ok ? 'ok' : 'fail';
}

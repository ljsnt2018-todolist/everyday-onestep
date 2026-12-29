// 일본어 문제 화면: 한 문제씩, 틀리면 그 보기를 못 누르고 다시, 틀린 문제는 마지막에 한 번 더
// 맞히면 답의 일본어 소리를 끝까지 → "맞았어요!" → 다음 (그동안 다른 단추는 안 받음, 소리가 안 끊기게)
import { esc } from './db.js';
import { speak } from './sound.js';
import { spoken } from './jp-data.js';
import { fromId } from './jp-quiz.js';

const JA = 'ja-JP', BASE = 'audio/jp/', SLOW = 0.7;
const W = ms => new Promise(r => setTimeout(r, ms));
const say = (x, rate = 1) => x ? speak([[x.path, spoken(x.text), 0, JA]], BASE, rate) : Promise.resolve(true);
const ASK = { mean: '듣고 알맞은 뜻을 골라요', word: '이 뜻의 일본어는? (한 번 누르면 듣기, 한 번 더 누르면 고르기)', kana: '듣고 알맞은 글자를 골라요',
  answer: '알맞은 대답은? (한 번 누르면 듣기, 한 번 더 누르면 고르기)', order: '듣고 순서대로 눌러요', pic: '' };

// box: 문제를 그릴 곳, alive(): 화면을 떠났으면 false. 끝나면 { total, first, missed:[문제] }
export function runQuiz(box, qs, k, alive) {
  const list = qs.map(q => ({ q, retry: false })), c = k === 'c';
  let i = 0, total = qs.length, first = 0;
  const missed = [];
  return new Promise(done => {
    const show = () => {
      if (!alive()) return;
      if (i >= list.length) return done({ total, first, missed });
      const { q, retry } = list[i];
      let busy = false, armed = -1, ok1 = true, got = 0;
      const opt = (o, j) => q.kind === 'pic'
        ? `<button class="choice jpic" data-o="${j}" aria-label="그림 ${j + 1}"><span class="in">${esc(o.pic)}</span></button>`
        : `<button class="choice jopt${q.kind === 'kana' ? ' jk' : ''}" data-o="${j}"><b class="jjp">${esc(o.label)}</b>
            ${q.kind === 'answer' ? `<span class="jko">${esc(o.sub)}</span><span class="jmean">${esc(o.mean)}</span>` : ''}
            ${q.kind === 'kana' || q.kind === 'word' ? `<span class="jko" hidden>${esc(q.kind === 'kana' ? q.reveal : o.sub)}</span>` : ''}</button>`;
      box.innerHTML = `<p class="muted small">${c ? '' : `문제 ${Math.min(i + 1, total)} / ${total}${retry ? ' · 한 번 더' : ''} — `}${esc(q.ask || ASK[q.kind])}</p>
        ${q.show ? `<div class="card"><b class="jjp">${esc(q.show[1])}</b><span class="jko">${esc(q.show[3])}</span></div>` : ''}
        ${q.mean ? `<div class="card center jkey"><span class="jmean" style="font-size:24px">${esc(q.mean)}</span></div>` : ''}
        ${q.prompt ? `<div class="jrec"><button class="btn ghost${c ? ' jsay' : ''}" id="qsay" aria-label="듣기">🔊${c ? '' : ' 듣기'}</button>
          ${c ? '' : '<button class="btn ghost" id="qslow" aria-label="천천히">🐢 천천히</button>'}</div>` : ''}
        ${q.pieces ? `<div class="card jrow" id="row" aria-label="고른 순서">&nbsp;</div>` : ''}
        <div class="${q.kind === 'pic' ? 'choices' : 'jopts'}">${q.opts.map(opt).join('')}</div>`;
      const btns = [...box.querySelectorAll('[data-o]')];
      document.getElementById('qsay')?.addEventListener('click', () => busy || say(q.prompt));
      document.getElementById('qslow')?.addEventListener('click', () => busy || say(q.prompt, SLOW));
      const miss = b => { ok1 = false; b?.classList.add('wrong'); speak([['say/wrong1', '다시 해 볼까?']]); };
      const right = async b => {
        busy = true;
        btns.forEach(x => { x.disabled = true; });
        b?.classList.add('right');
        b?.querySelector('.jko[hidden]')?.removeAttribute('hidden'); // 한글 발음은 맞힌 뒤에
        await say(q.after); // 답 소리를 끝까지
        if (!alive()) return;
        await speak([['say/right2', '맞았어요!']]);
        await W(400);
        if (!alive()) return;
        if (!retry) { if (ok1) first++; else { missed.push(q); list.push({ q: fromId(q.id, k) || q, retry: true }); } }
        i++;
        show();
      };
      btns.forEach(b => b.onclick = () => {
        if (busy || b.disabled) return;
        const j = +b.dataset.o;
        if (q.pieces) { // 순서 맞추기: 다음 조각이 맞으면 줄에 붙임
          if (q.opts[j].label !== q.pieces[got]) return miss(b);
          b.classList.remove('wrong'); b.disabled = true; b.style.visibility = 'hidden';
          const row = document.getElementById('row');
          row.textContent = q.pieces.slice(0, ++got).join(' ');
          return got === q.pieces.length ? right(null) : null;
        }
        if (q.listen && armed !== j) { // 처음 누르면 듣기
          armed = j;
          btns.forEach(x => x.classList.toggle('armed', x === b));
          return say(q.opts[j]);
        }
        b.classList.remove('armed'); armed = -1;
        if (j !== q.answer) { b.disabled = true; return miss(b); }
        right(b);
      });
      if (q.prompt) say(q.prompt);
    };
    show();
  });
}
// 끝 화면: 오늘 틀렸던 말 다시 듣기
export const missedHtml = missed => missed.length ? `<div class="card"><b>🔁 오늘 틀렸던 말 다시 듣기</b>
  <div class="jopts">${missed.map((q, j) => `<button class="btn ghost" data-miss="${j}">🔊 ${esc(q.after.text)}</button>`).join('')}</div></div>` : '';
export const bindMissed = (root, missed) => root.querySelectorAll('[data-miss]').forEach(b => b.onclick = () => say(missed[+b.dataset.miss].after));

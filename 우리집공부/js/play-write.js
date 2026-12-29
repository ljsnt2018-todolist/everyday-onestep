// 셋째: ✏️ 글자 만들기 화면. 빈 글자 칸에 자음 → 모음 → (받침) 조각을 눌러 글자를 완성
// 문제는 play-gen2.js makeWrite, 소리·칭찬·다음 문제는 play.js 가 넘겨줌
import { $app, esc } from './db.js';
import { join, pieceVoice, charVoice } from './play-gen2.js';

// t: { head(위쪽 html), face(그림 카드), speak(녹음 이어 읽기), win(firstTry) }
export function writeScreen(p, t) {
  const fill = p.chars.map((_, i) => p.slots.some(s => s.i === i) ? [] : null); // null: 처음부터 보이는 글자
  let si = 0, step = 0, firstTry = true;
  const shown = i => fill[i] === null ? p.chars[i] : fill[i].length ? join(...fill[i]) : '';

  $app().innerHTML = `${t.head}
    <button class="prompt" id="again" aria-label="다시 듣기">${t.face(p.prompt)}<span class="say-text">🔊 ${esc(p.say)}</span></button>
    <div class="wslots" id="slots"></div>
    <div class="muted center" id="what"></div>
    <div class="choices" id="pieces"></div>`;

  const draw = () => {
    const s = p.slots[si], st = s?.steps[step];
    document.getElementById('slots').innerHTML = p.chars.map((_, i) =>
      `<span class="wslot${s?.i === i ? ' on' : ''}${fill[i] === null ? ' given' : ''}">${esc(shown(i))}</span>`).join('');
    document.getElementById('what').textContent = st ? `${st[0]}을 골라요` : '';
    document.getElementById('pieces').innerHTML = st
      ? st[2].map((c, k) => `<button class="choice" data-k="${k}"><span class="in">${esc(c)}</span></button>`).join('') : '';
  };
  draw();

  document.getElementById('pieces').onclick = e => {
    const b = e.target.closest('.choice');
    if (!b || b.disabled) return;
    const s = p.slots[si], [, ans, list] = s.steps[step], c = list[+b.dataset.k];
    if (c !== ans) { // 틀린 조각: 이름을 읽고 흔들림, 다시 고르기
      t.speak([pieceVoice(c)]);
      b.classList.add('wrong');
      b.disabled = true;
      firstTry = false;
      return;
    }
    fill[s.i].push(c);
    if (++step < s.steps.length) { draw(); return t.speak([pieceVoice(c)]); }
    // 글자 완성 → 글자 읽기, 단어 완성 → 단어 두 번 읽고 칭찬
    si++; step = 0;
    draw();
    const parts = [pieceVoice(c), [...charVoice(p.chars[s.i]), 300]];
    if (si < p.slots.length) return t.speak(parts);
    document.getElementById('slots').classList.add('done');
    document.getElementById('again').onclick = null; // 완성한 낱말을 읽는 동안 🔊 막음 (답이 끊기고 칭찬부터 나오지 않게)
    t.speak([...parts, ...p.done.map(([a, b, g = 0]) => [a, b, g || 500])]).then(() => t.win(firstTry));
  };
}

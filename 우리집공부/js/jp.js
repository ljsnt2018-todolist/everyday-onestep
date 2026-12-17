// 아이: 🇯🇵 일본어 회화 놀이. 회 고르기 → 대화 듣기 → 따라 말하기(마이크, 기기 안에만) → 대답 고르기 → 히라가나 → 완료
// 회 처음과 끝에 "오늘의 표현" 카드. 모든 칸은 일본어 + 한글 발음 + 뜻 세 줄. 🐢 = 같은 녹음을 0.7배로
// 셋째: 큰 포포 그림(회 데이터 c.img 가 있으면 img/jp/<img>.jpg) + 세 줄(옆의 부모가 읽어 줌) + 듣기 + 따라 하기. 대본은 jp-data.js
import { sb, me, $app, esc, today, toast, route, go } from './db.js';
import { EPS, WHO, WORLD, spoken } from './jp-data.js';
import { speak, quiet } from './sound.js';

const kidKey = p => p.level_type === 'KINDER' ? 'c' : p.grade >= 6 ? 'a' : 'b'; // 첫째 a, 둘째 b, 셋째 c
const doneKey = n => `jp_${me.profile.id}_${n}`; // 다 한 회 (기기 저장)
const JA = 'ja-JP', BASE = 'audio/jp/';
const W = ms => new Promise(r => setTimeout(r, ms));
const SLOW = 0.7;
let view = 0;

// 캐릭터 그림: img/jp/<이름>.jpg (file 을 주면 그 파일), 받는 동안 빈칸, 없으면 이모지
function face(who, big, file) {
  const emoji = who === 'me' ? me.profile.avatar : WHO[who][1];
  return who === 'me' ? `<span class="jface${big ? ' big' : ''}">${esc(emoji)}</span>`
    : `<span class="jface${big ? ' big' : ''}" data-pic="${esc(file || who)}" data-e="${esc(emoji)}"></span>`;
}
function loadFaces() {
  $app().querySelectorAll('[data-pic]').forEach(el => {
    const img = new Image();
    img.onload = () => el.replaceChildren(img);
    img.onerror = () => { el.textContent = el.dataset.e; };
    img.src = `img/jp/${el.dataset.pic}.jpg`;
  });
}
const named = s => s.replaceAll('○○', me.profile.nickname); // 화면에서는 이름 자리에 아이 별명

route('jp', () => {
  view++; quiet();
  const k = kidKey(me.profile), c = k === 'c';
  $app().innerHTML = `
    <header class="top">
      <button class="btn ghost small" id="home" aria-label="처음 화면">🏠</button>
      <b>🇯🇵 ${c ? '' : '일본어 회화 · '}${WORLD[k]}</b>
    </header>
    <div class="${c ? 'grid2' : ''}">
      ${EPS.map(e => `<button class="btn ${c ? 'tile' : 'big'} jep" data-n="${e.n}">
        <i class="ico">${e.icon}</i> ${e.n}${c ? '' : `회 ${esc(e.title)}`} ${localStorage.getItem(doneKey(e.n)) ? '⭐' : ''}</button>`).join('')}
    </div>`;
  document.getElementById('home').onclick = () => go('today');
  $app().querySelectorAll('[data-n]').forEach(b => b.onclick = () => go('jpep', +b.dataset.n));
});

route('jpep', n => {
  const my = ++view, alive = () => my === view;
  quiet();
  const ep = EPS.find(e => e.n === n), k = kidKey(me.profile), d = ep[k], t0 = Date.now();
  const lines = k === 'c' ? [d.line] : d.lines;
  const path = i => `${n}-${k}-${i}`;
  const say1 = (i, rate = 1) => speak([[path(i + 1), spoken(lines[i][1]), 0, JA]], BASE, rate);
  // 오늘의 표현: d.key = [일본어, 히라가나, 한글 발음, 뜻], 녹음 <회>-<아이>-key.mp3. 없으면 첫 줄로 (임시)
  const K = d.key ? { l: [lines[0][0], ...d.key], path: `${n}-${k}-key` } : { l: lines[0], path: path(1) };
  const sayKey = (rate = 1) => speak([[K.path, spoken(K.l[1]), 0, JA]], BASE, rate);
  const three = (jp, hira, ko, mean) => `<b class="jjp">${esc(named(jp))}</b>
        ${k === 'a' && hira && hira !== jp ? `<span class="jhira">${esc(named(hira))}</span>` : ''}
        <span class="jko">${esc(named(ko))}</span><span class="jmean">${esc(named(mean))}</span>`;
  const keyCard = title => `<div class="card center jkey"><div class="muted">${title}</div>${three(...K.l.slice(1))}
      <div class="jrec"><button class="btn ghost" id="ksay">🔊 듣기</button><button class="btn ghost" id="kslow">🐢 천천히</button></div></div>`;
  const steps = k === 'c' ? ['repeat', 'done'] : ['key', 'listen', 'repeat', 'answer', 'kana', 'done'];
  const mine = lines.map((l, i) => i).filter(i => k === 'c' || lines[i][0] === 'me'); // 따라 말할 줄
  let s = 0, r = 0, drawn = 0; // 지금 단계, 따라 말하기 몇 번째 줄, 화면을 다시 그린 횟수(읽기 예약 취소용)
  let rec = null, myUrl = null; // 마이크 녹음 (기기 메모리에만, 화면을 떠나면 지움)

  const stopRec = () => { if (rec?.state === 'recording') rec.stop(); };
  const forget = () => { stopRec(); if (myUrl) URL.revokeObjectURL(myUrl); myUrl = null; };
  const head = () => `<header class="top">
      <button class="btn ghost small" id="back" aria-label="회 고르기">⬅️</button>
      <b class="small">${k === 'c' ? ep.icon : `${n}회 ${esc(ep.title)}`}</b>
      <span class="muted small">${steps.map((_, i) => i <= s ? '●' : '○').join('')}</span></header>`;
  const lineCard = (l, i, opt = {}) => `
    <button class="card jline${l[0] === 'me' ? ' me' : ''}" data-l="${i}">
      ${face(l[0])}<span class="jtxt">
        ${three(l[1], l[2], l[3], l[4])}
        ${l[1].includes('○○') && !opt.noHint ? '<span class="jhint">✋ 여기는 내 이름을 넣어 말해요</span>' : ''}
      </span></button>`;

  const draw = () => {
    if (!alive()) return;
    drawn++;
    const st = steps[s];
    let body = '';
    if (st === 'key') body = keyCard('오늘의 표현') + '<p class="muted center">이 말을 오늘 배워요. 🔊 로 듣고 🐢 로 천천히 들어 봐요</p>';
    if (st === 'listen') body = `<p class="muted">${esc(d.scene)} — 줄을 누르면 읽어 줘요</p>
      ${d.tip ? `<p class="card small">💡 ${esc(d.tip)}</p>` : ''}
      ${lines.map((l, i) => lineCard(l, i)).join('')}
      <div class="jrec"><button class="btn ghost" id="all">▶️ 처음부터 모두 듣기</button>
        <button class="btn ghost" id="allslow">🐢 천천히 모두 듣기</button></div>`;
    if (st === 'repeat') {
      const i = mine[r], l = lines[i];
      body = k === 'c' ? `<button class="jbig" data-l="${i}">${face(l[0], true, d.img)}</button><div class="card center jkey">${three(l[1], l[2], l[3], l[4])}</div>`
        : `<p class="muted">따라 말하기 ${r + 1} / ${mine.length} — 듣고, 녹음하고, 번갈아 들어 봐요</p>${lineCard(l, i)}`;
      body += `<div class="jrec">
        <button class="btn ghost" id="orig" aria-label="원래 소리">🔊${k === 'c' ? '' : ' 듣기'}</button>
        <button class="btn ghost" id="slow" aria-label="천천히">🐢${k === 'c' ? '' : ' 천천히'}</button>
        <button class="btn" id="mic" aria-label="녹음">${rec?.state === 'recording' ? '⏹' : '🎤'}${k === 'c' ? '' : rec?.state === 'recording' ? ' 그만' : ' 녹음'}</button>
        <button class="btn ghost" id="mine" aria-label="내 목소리" ${myUrl ? '' : 'disabled'}>🙂${k === 'c' ? '' : ' 내 목소리'}</button>
        <button class="btn ghost" id="both" aria-label="번갈아 듣기" ${myUrl ? '' : 'disabled'}>🔁${k === 'c' ? '' : ' 번갈아'}</button>
      </div>`;
    }
    if (st === 'answer') body = `<p class="muted">${esc(d.q[2] || '알맞은 대답은? (한 번 누르면 듣기, 한 번 더 누르면 고르기)')}</p>
      ${lineCard(lines[d.q[0] - 1], d.q[0] - 1, { noHint: true })}
      <div class="jopts">${order.map(o => `<button class="choice jopt" data-o="${o}">${three(d.q[1][o][0], '', d.q[1][o][1], d.q[1][o][2])}</button>`).join('')}</div>
      <button class="btn ghost" id="qslow">🐢 천천히 다시 듣기</button>`;
    if (st === 'kana') body = `<p class="muted">히라가나 — 누르면 읽어 줘요</p><div class="grid2">
      ${(d.w || []).map((w, i) => `<button class="card center jkana" data-w="${i}">${three(w[0], '', w[1], w[2])}</button>`).join('')}</div>
      <button class="btn ghost" id="wslow">🐢 천천히 모두 듣기</button>`;
    if (st === 'done') body = `<div class="card center" data-img="party"><i class="ico" style="font-size:56px">🎉</i>
      <div><b>${k === 'c' ? '' : '오늘 일본어 끝! '}おつかれさま!</b></div></div>
      ${keyCard('오늘 배운 표현')}
      <button class="btn big" id="list">${k === 'c' ? '🇯🇵' : '다른 회 고르기'}</button>`;
    $app().innerHTML = head() + body + (st === 'done' ? '' : `<button class="btn big" id="next">${k === 'c' ? '▶️' : '다음 ▶️'}</button>`);
    loadFaces();
    document.getElementById('back').onclick = () => { forget(); quiet(); go('jp'); };
    document.getElementById('next')?.addEventListener('click', onNext);
    document.getElementById('list')?.addEventListener('click', () => go('jp'));
    $app().querySelectorAll('[data-l]').forEach(b => b.onclick = () => mark(+b.dataset.l, say1(+b.dataset.l)));
    document.getElementById('ksay')?.addEventListener('click', () => sayKey());
    document.getElementById('kslow')?.addEventListener('click', () => sayKey(SLOW));
    document.getElementById('qslow')?.addEventListener('click', () => mark(d.q[0] - 1, say1(d.q[0] - 1, SLOW)));
    document.getElementById('wslow')?.addEventListener('click', () =>
      speak((d.w || []).map((w, i) => [`${n}-${k}-w${i + 1}`, w[0], i ? 600 : 0, JA]), BASE, SLOW));
    if (st === 'key') sayKey();
    if (st === 'listen') {
      document.getElementById('all').onclick = () => playAll();
      document.getElementById('allslow').onclick = () => playAll(SLOW);
    }
    if (st === 'repeat') bindRec(mine[r]);
    if (st === 'answer') bindAnswer();
    $app().querySelectorAll('[data-w]').forEach(b => b.onclick = () =>
      speak([[`${n}-${k}-w${+b.dataset.w + 1}`, d.w[+b.dataset.w][0], 0, JA]], BASE));
  };

  // 읽는 줄 색칠, 다 읽으면 지움
  const mark = (i, p) => {
    $app().querySelectorAll('[data-l]').forEach(b => b.classList.toggle('on', +b.dataset.l === i));
    return p.then(ok => { if (alive()) $app().querySelector(`[data-l="${i}"]`)?.classList.remove('on'); return ok; });
  };
  const playAll = async (rate = 1) => {
    const d0 = drawn; // 다음 단계로 가면 멈춤
    for (let i = 0; i < lines.length; i++) {
      if (drawn !== d0 || !await mark(i, say1(i, rate)) || drawn !== d0) return;
      await W(lines[i + 1]?.[0] !== lines[i][0] ? 800 : 500); // 말하는 사람이 바뀌면 조금 더 쉬기
    }
  };
  const playMine = () => new Promise(res => {
    if (!myUrl) return res();
    quiet();
    const a = new Audio(myUrl);
    a.onended = a.onerror = res;
    a.play().catch(res);
  });

  const bindRec = i => {
    document.getElementById('orig').onclick = () => say1(i);
    document.getElementById('slow').onclick = () => say1(i, SLOW);
    document.getElementById('mine').onclick = playMine;
    document.getElementById('both').onclick = async () => { if (await say1(i) && alive()) { await W(400); playMine(); } };
    document.getElementById('mic').onclick = async () => {
      if (rec?.state === 'recording') return stopRec();
      quiet();
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const chunks = [];
        rec = new MediaRecorder(stream);
        rec.ondataavailable = e => chunks.push(e.data);
        rec.onstop = () => {
          stream.getTracks().forEach(x => x.stop());
          if (myUrl) URL.revokeObjectURL(myUrl);
          myUrl = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType }));
          draw();
        };
        rec.start();
        setTimeout(() => rec?.state === 'recording' && stopRec(), 8000); // 길어야 8초
        draw();
      } catch {
        toast('마이크를 쓸 수 없어요. 원래 소리를 듣고 소리 내어 말해 봐요');
      }
    };
  };

  let order = [0, 1, 2].sort(() => Math.random() - 0.5), armed = -1, solved = false;
  const bindAnswer = () => {
    say1(d.q[0] - 1);
    $app().querySelectorAll('[data-o]').forEach(b => b.onclick = () => {
      const o = +b.dataset.o;
      if (solved || b.disabled) return;
      if (armed !== o) { // 처음 누르면 듣기
        armed = o;
        $app().querySelectorAll('.jopt').forEach(x => x.classList.toggle('armed', x === b));
        return speak([[`${n}-${k}-q${o + 1}`, spoken(d.q[1][o][0]), 0, JA]], BASE);
      }
      b.classList.remove('armed');
      if (o !== 0) { b.classList.add('wrong'); b.disabled = true; armed = -1; return speak([['say/wrong1', '다시 해 볼까?']]); }
      solved = true;
      b.classList.add('right');
      speak([['say/right2', '맞았어요!']]);
    });
  };

  function onNext() {
    quiet();
    if (steps[s] === 'repeat' && r < mine.length - 1) { r++; forget(); return draw(); }
    if (steps[s] === 'answer' && !solved) return toast('알맞은 대답을 골라 봐요');
    forget();
    s++;
    if (steps[s] === 'done') finish();
    draw();
  }

  async function finish() {
    localStorage.setItem(doneKey(n), '1');
    const sent = `jp_${me.profile.id}_sent_${today()}`; // 하루 한 번만 부모 승인함으로
    if (localStorage.getItem(sent)) return;
    const { data: id, error } = await sb.rpc('ensure_jp_task'); // 추가분 SQL 이 없거나 꺼져 있으면 기기 기록만
    if (error || !id) return;
    const res = await sb.rpc('submit_task', { p_task: id, p_active: Math.round((Date.now() - t0) / 1000), p_away: 0,
      p_note: `일본어 ${n}회 ${ep.title}` });
    if (!res.error || res.error.code === 'P0001') localStorage.setItem(sent, '1');
  }

  if (steps[0] === 'repeat' && k === 'c') say1(0); // 셋째: 들어가면 바로 들려줌
  draw();
});

// 아이: 🇯🇵 일본어 회화 놀이. 회 고르기 → 오늘의 표현 → 대화 듣기 → 따라 말하기(마이크, 기기 안에만) → 히라가나 → 문제(jp-ask.js) → 완료
// 듣고 풀어야 넘어감: 표현·모든 줄·따라 할 줄을 끝까지 한 번씩 들음(🐢 도, 소리가 안 나는 기기도 speak 가 끝나면), 문제는 모두 맞힘
// 회는 차례대로 하루에 새 회 하나(jp-prog.js), 다 하면 🔁 섞어서 복습. 셋째: 큰 그림 + 듣기 → 그림 고르기. 대본은 jp-data.js + jp-data2.js
import { sb, me, $app, esc, today, toast, route, go, nav } from './db.js';
import { WHO, WORLD, spoken } from './jp-data.js';
import { speak, quiet } from './sound.js';
import { ALL, todaySet, reviewSet, REVIEW, MIX } from './jp-quiz.js';
import { runQuiz, missedHtml, bindMissed } from './jp-ask.js';
import { syncDone, isDone, states, allDone, markDone, wrongList, settle, usedToday, addUsed } from './jp-prog.js';

const kidKey = p => p.level_type === 'KINDER' ? 'c' : p.grade >= 6 ? 'a' : 'b'; // 첫째 a, 둘째 b, 셋째 c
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

const MARK = { done: '⭐', next: '👉 오늘 할 것', tomorrow: '🔒 내일 열려요', lock: '🔒' };
route('jp', () => {
  const my = ++view; quiet();
  const here = () => my === view && nav.name === 'jp'; // 🏠 로 나간 뒤 늦게 온 답이 홈 위에 그리지 않게
  const k = kidKey(me.profile), c = k === 'c';
  const draw = () => {
    const st = states();
    $app().innerHTML = `
    <header class="top">
      <button class="btn ghost small" id="home" aria-label="처음 화면">🏠</button>
      <b>🇯🇵 ${c ? '' : '일본어 회화 · '}${WORLD[k]}</b>
    </header>
    ${allDone() ? `<button class="btn big" data-n="mix">🔁 ${c ? '' : '섞어서 복습'}</button>` : ''}
    <div class="${c ? 'grid2' : ''}">
      ${ALL.map(e => `<button class="btn ${c ? 'tile' : 'big'} jep${['lock', 'tomorrow'].includes(st[e.n]) ? ' dim' : ''}" data-n="${e.n}">
        <i class="ico">${e.icon}</i> ${e.n}${c ? '' : `회 ${esc(e.title)}`} <span class="small">${c && st[e.n] === 'next' ? '👉' : MARK[st[e.n]]}</span></button>`).join('')}
    </div>`;
    document.getElementById('home').onclick = () => go('today');
    $app().querySelectorAll('[data-n]').forEach(b => b.onclick = () => {
      const n = b.dataset.n, s = st[n];
      if (s === 'lock') return toast('앞 회를 먼저 해요');
      if (s === 'tomorrow') return toast('오늘 새 회를 끝냈어요. 이 회는 내일 열려요');
      go('jpep', n === 'mix' ? 'mix' : +n);
    });
    // 오늘 할 회가 보이게 (show() 의 scrollTo(0,0) 뒤에)
    const to = [...$app().querySelectorAll('[data-n]')].find(b => st[b.dataset.n] === 'next' || st[b.dataset.n] === 'tomorrow');
    setTimeout(() => { if (here() && to && !allDone()) to.scrollIntoView({ block: 'center' }); }, 0);
    return JSON.stringify(st);
  };
  const was = draw(); // 기기 기록으로 먼저 그림
  syncDone().then(() => { if (here() && JSON.stringify(states()) !== was) draw(); }); // 낸 기록(폰을 바꿔도)으로 바뀐 것이 있을 때만 다시
});

route('jpep', n => {
  const my = ++view, alive = () => my === view;
  quiet();
  const mix = n === 'mix', k = kidKey(me.profile), t0 = Date.now();
  const ep = mix ? { title: '섞어서 복습', icon: '🔁', [k]: { lines: [] } } : ALL.find(e => e.n === n), d = ep[k];
  const lines = k === 'c' && !mix ? [d.line] : d.lines;
  const path = i => `${n}-${k}-${i}`;
  const say1 = (i, rate = 1) => speak([[path(i + 1), spoken(lines[i][1]), 0, JA]], BASE, rate);
  // 오늘의 표현: d.key = [일본어, 히라가나, 한글 발음, 뜻], 녹음 <회>-<아이>-key.mp3. 없으면 첫 줄로 (임시)
  const K = mix ? null : d.key ? { l: [lines[0][0], ...d.key], path: `${n}-${k}-key` } : { l: lines[0], path: path(1) };
  const sayKey = (rate = 1) => speak([[K.path, spoken(K.l[1]), 0, JA]], BASE, rate);
  const three = (jp, hira, ko, mean) => `<b class="jjp">${esc(named(jp))}</b>
        ${k === 'a' && hira && hira !== jp ? `<span class="jhira">${esc(named(hira))}</span>` : ''}
        <span class="jko">${esc(named(ko))}</span><span class="jmean">${esc(named(mean))}</span>`;
  const keyCard = title => `<div class="card center jkey"><div class="muted">${title}</div>${three(...K.l.slice(1))}
      <div class="jrec"><button class="btn ghost" id="ksay">🔊 듣기</button><button class="btn ghost" id="kslow">🐢 천천히</button></div></div>`;
  const steps = mix ? ['quiz', 'done'] : k === 'c' ? ['repeat', 'quiz', 'done'] : ['key', 'listen', 'repeat', 'kana', 'quiz', 'done'];
  const mine = lines.map((l, i) => i).filter(i => k === 'c' || lines[i][0] === 'me'); // 따라 말할 줄
  let s = 0, r = 0, drawn = 0; // 지금 단계, 따라 말하기 몇 번째 줄, 화면을 다시 그린 횟수(읽기 예약 취소용)
  let rec = null, myUrl = null; // 마이크 녹음 (기기 메모리에만, 화면을 떠나면 지움)
  let keyOk = false, res = null; // 오늘의 표현을 끝까지 들음, 문제 결과
  const heard = new Set(); // 끝까지 들은 줄 ('listen3', 'repeat3')
  const left = () => { // 넘어가려면 남은 것 (없으면 '')
    const st = steps[s];
    if (st === 'key' && !keyOk) return '오늘의 표현을 끝까지 한 번 들어 봐요';
    if (st === 'listen') { const m = lines.filter((_, i) => !heard.has('listen' + i)).length; return m ? `${m}줄 더 들어 봐요` : ''; }
    if (st === 'repeat' && !heard.has('repeat' + mine[r])) return '먼저 🔊 로 들어 봐요';
    return '';
  };
  const hear = (i, p) => { const st = steps[s]; return p.then(ok => { if (ok && alive()) { heard.add(st + i); tick(); } return ok; }); }; // 단계마다 따로 셈
  const tick = () => { // 들은 줄 ✓ · [다음] 흐림
    $app().querySelectorAll('[data-l]').forEach(b => { const m = b.querySelector('.jok'); if (m) m.textContent = steps[s] === 'listen' && heard.has('listen' + b.dataset.l) ? '✓' : ''; });
    document.getElementById('next')?.classList.toggle('dim', !!left());
  };

  const stopRec = () => { if (rec?.state === 'recording') rec.stop(); };
  const forget = () => { stopRec(); if (myUrl) URL.revokeObjectURL(myUrl); myUrl = null; };
  const head = () => `<header class="top">
      <button class="btn ghost small" id="back" aria-label="회 고르기">⬅️</button>
      <b class="small">${k === 'c' ? ep.icon : mix ? esc(ep.title) : `${n}회 ${esc(ep.title)}`}</b>
      <span class="muted small">${steps.map((_, i) => i <= s ? '●' : '○').join('')}</span></header>`;
  const lineCard = (l, i, opt = {}) => `
    <button class="card jline${l[0] === 'me' ? ' me' : ''}" data-l="${i}">
      ${face(l[0])}<span class="jok" aria-label="들음"></span><span class="jtxt">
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
    if (st === 'quiz') body = '<div id="quiz"></div>';
    if (st === 'kana') body = `<p class="muted">히라가나 — 누르면 읽어 줘요</p><div class="grid2">
      ${(d.w || []).map((w, i) => `<button class="card center jkana" data-w="${i}">${three(w[0], '', w[1], w[2])}</button>`).join('')}</div>
      <button class="btn ghost" id="wslow">🐢 천천히 모두 듣기</button>`;
    if (st === 'done') body = `<div class="card center" data-img="party"><i class="ico" style="font-size:56px">🎉</i>
      <div><b>${k === 'c' ? '' : '오늘 일본어 끝! '}おつかれさま!</b></div>
      ${res && k !== 'c' ? `<div class="small">${res.total}문제 중 ${res.first}개 한 번에</div>` : ''}</div>
      ${K ? keyCard('오늘 배운 표현') : ''}${res ? missedHtml(res.missed) : ''}
      <button class="btn big" id="list">${k === 'c' ? '🇯🇵' : '다른 회 고르기'}</button>`;
    $app().innerHTML = head() + body + (st === 'done' || st === 'quiz' ? '' : `<button class="btn big" id="next">${k === 'c' ? '▶️' : '다음 ▶️'}</button>`);
    loadFaces();
    tick();
    if (res) bindMissed($app(), res.missed);
    document.getElementById('back').onclick = () => { forget(); quiet(); go('jp'); };
    document.getElementById('next')?.addEventListener('click', onNext);
    document.getElementById('list')?.addEventListener('click', () => go('jp'));
    $app().querySelectorAll('[data-l]').forEach(b => b.onclick = () => hear(+b.dataset.l, mark(+b.dataset.l, say1(+b.dataset.l))));
    const keyHeard = p => p.then(ok => { if (ok && alive() && st === 'key') { keyOk = true; tick(); } });
    document.getElementById('ksay')?.addEventListener('click', () => keyHeard(sayKey()));
    document.getElementById('kslow')?.addEventListener('click', () => keyHeard(sayKey(SLOW)));
    document.getElementById('wslow')?.addEventListener('click', () =>
      speak((d.w || []).map((w, i) => [`${n}-${k}-w${i + 1}`, w[0], i ? 600 : 0, JA]), BASE, SLOW));
    if (st === 'key') keyHeard(sayKey());
    if (st === 'listen') {
      document.getElementById('all').onclick = () => playAll();
      document.getElementById('allslow').onclick = () => playAll(SLOW);
    }
    if (st === 'repeat') bindRec(mine[r]);
    if (st === 'quiz') quiz();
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
      if (drawn !== d0 || !await hear(i, mark(i, say1(i, rate))) || drawn !== d0) return;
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
    document.getElementById('orig').onclick = () => hear(i, say1(i));
    document.getElementById('slow').onclick = () => hear(i, say1(i, SLOW));
    document.getElementById('mine').onclick = playMine;
    document.getElementById('both').onclick = async () => { if (await hear(i, say1(i)) && alive()) { await W(400); playMine(); } };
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

  // 문제: 복습(앞서 한 회, 틀린 것 먼저) + 오늘 회. 섞어서 복습은 모든 회에서, 같은 날 같은 문제 없이
  const quiz = async () => {
    const prev = ALL.filter(e => e.n !== n && isDone(e.n)).map(e => e.n), wrong = wrongList();
    let qs;
    if (mix) qs = reviewSet(ALL.map(e => e.n), k, MIX[k], wrong, usedToday());
    else {
      const rv = reviewSet(prev, k, REVIEW[k], wrong), td = todaySet(n, k);
      qs = k === 'c' ? [...td, ...rv] : [...rv, ...td];
    }
    const r1 = await runQuiz(document.getElementById('quiz'), qs, k, alive);
    const pv = await pvP;
    if (!alive()) return;
    if (!pv) { qs.forEach(q => settle(q.id, !r1.missed.includes(q))); if (mix) addUsed(qs.map(q => q.id)); }
    res = r1; s++; finish(pv); draw();
  };
  // 부모의 👀 미리보기면 기록·제출 안 함
  const pvP = sb.auth.getSession().then(({ data }) => data?.session?.user.id !== me.profile.id, () => false);

  function onNext() {
    const why = left();
    if (why) return toast(why); // 듣던 소리는 그대로 (끊으면 다시 들어야 함)
    quiet();
    if (steps[s] === 'repeat' && r < mine.length - 1) { r++; forget(); return draw(); }
    forget();
    s++;
    draw();
  }

  async function finish(pv) {
    if (pv) return;
    if (!mix) markDone(n);
    const sent = `jp_${me.profile.id}_sent_${today()}`; // 하루 한 번만 부모 승인함으로
    if (localStorage.getItem(sent)) return;
    const { data: id, error } = await sb.rpc('ensure_jp_task'); // 추가분 SQL 이 없거나 꺼져 있으면 기기 기록만
    if (error || !id) return;
    const out = await sb.rpc('submit_task', { p_task: id, p_active: Math.round((Date.now() - t0) / 1000), p_away: 0,
      p_note: `일본어 ${mix ? '' : `${n}회 `}${ep.title} · ${res.total}문제 중 ${res.first}개 한 번에` });
    if (!out.error || out.error.code === 'P0001') localStorage.setItem(sent, '1');
  }

  if (steps[0] === 'repeat' && k === 'c') hear(0, say1(0)); // 셋째: 들어가면 바로 들려줌
  draw();
});

// 셋째: ☝️ 따라 쓰기 화면. 흐린 큰 글자 위를 손가락으로 획 순서·방향대로 따라 쓰기 (점수 없음, 틀림 소리 없음)
// 획 자료·판정은 trace-data.js, 소리·칭찬·다음 문제는 play.js 가 넘겨줌. 쓴 글씨는 저장·업로드하지 않음
import { me, $app, esc } from './db.js';
import { strokesOf, resample, advance, doneAt, voiceOf, makeName } from './trace-data.js';
import { sfx } from './sfx.js';

const NS = 'http://www.w3.org/2000/svg';
const line = pts => pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

// t: { head(위쪽 html), speak(녹음 이어 읽기), win(firstTry) }
export function traceScreen(p, t) {
  const name = makeName(me.profile.nickname);
  $app().innerHTML = `${t.head}
    <div class="tpage">
      <div class="tboard"><svg id="tsv" viewBox="-4 -4 108 108" aria-label="따라 쓰기 칸"></svg></div>
      <div class="ttools">
        <button class="btn ghost ctool" id="again" aria-label="다시 듣기">🔊</button>
        <button class="btn ghost ctool" id="redo" aria-label="이 글자 다시 쓰기">↩️</button>
        <button class="btn ghost ctool" id="myname" data-img="avatar" aria-label="내 이름 쓰기" ${name ? '' : 'hidden'}><i class="ico">${esc(me.profile.avatar || '🙂')}</i></button>
        <div class="tname" id="tname"></div>
      </div>
    </div>`;
  const svg = document.getElementById('tsv');
  let chars = p.chars, ci = 0, ss, k, st, busy, hintT, pid = null, last = null, gen = 0, next = null; // gen: 글자를 새로 시작하면 늘어남 → 앞 글자의 예약은 무효

  const el = (tag, attrs, parent = svg) => {
    const e = document.createElementNS(NS, tag);
    for (const [a, v] of Object.entries(attrs)) e.setAttribute(a, v);
    return parent.appendChild(e);
  };
  // 글자 하나 시작: 흐린 글자 전체 + 지금 획 진하게 + 시작점 번호·방향 화살표
  let held = null; // 마지막 글자를 읽는 동안 떼어 둔 🔊 (↩️·내 이름으로 다시 쓰면 돌려놓음)
  function start() {
    if (held) { document.getElementById('again').onclick = held; held = null; }
    const ch = chars[ci];
    gen++;
    ss = strokesOf(ch).map(s => resample(s));
    k = 0; st = { i: 0, on: false }; busy = false;
    const w = ch >= '가' && ch <= '힣' ? 6 : 10;
    svg.innerHTML = `<defs><marker id="tarr" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3" markerHeight="3" orient="auto">
      <path d="M0 0 L10 5 L0 10z" fill="#6366F1"/></marker></defs>`;
    svg.style.setProperty('--tw', w);
    ss.forEach(s => el('polyline', { points: line(s), class: 'tfaint' }));
    el('g', { id: 'tdone' });
    el('polyline', { id: 'tnow', class: 'tnow', points: '' });
    el('polyline', { id: 'tink', class: 'tink', points: '' });
    el('polyline', { id: 'tarrow', class: 'tarrow', points: '', 'marker-end': 'url(#tarr)' });
    const g = el('g', { id: 'tdot', class: 'tdot' });
    el('circle', { r: 5.5 }, g);
    el('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central' }, g);
    el('text', { id: 'thand', class: 'thand', 'font-size': 16 }).textContent = '☝️';
    document.getElementById('tname').innerHTML = p.name ? chars.map((c, i) => `<b class="${i === ci ? 'on' : i < ci ? 'ok' : ''}">${esc(c)}</b>`).join('') : '';
    stroke();
  }
  function stroke() {
    const s = ss[k];
    document.getElementById('tnow').setAttribute('points', line(s));
    document.getElementById('tink').setAttribute('points', '');
    document.getElementById('tarrow').setAttribute('points', line(s.slice(0, Math.min(s.length, 16))));
    paint();
    wait();
  }
  // 채운 만큼 굵은 선, 이어 쓸 자리에 번호 동그라미 (화살표는 처음 시작할 때만)
  function paint() {
    const s = ss[k], [x, y] = s[st.i];
    document.getElementById('tink').setAttribute('points', st.i ? line(s.slice(0, st.i + 1)) : '');
    document.getElementById('tarrow').style.display = st.i ? 'none' : '';
    const g = document.getElementById('tdot');
    g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    g.lastChild.textContent = k + 1;
  }
  // 5초 동안 못 하면: 이어 쓸 자리가 커졌다 작아졌다 + 손가락이 남은 길을 한 번 지나감
  function wait() {
    clearTimeout(hintT);
    hintT = setTimeout(() => {
      if (!svg.isConnected || busy) return;
      const g = document.getElementById('tdot'), hand = document.getElementById('thand'), s = ss[k].slice(st.i), t0 = performance.now();
      g.classList.remove('pulse'); void g.getBBox(); g.classList.add('pulse');
      const step = now => {
        const f = Math.min(1, Math.max(0, (now - t0) / 1800)), [x, y] = s[Math.floor(f * (s.length - 1))];
        hand.setAttribute('x', x - 3); hand.setAttribute('y', y + 14);
        hand.style.display = f < 1 && svg.isConnected ? 'block' : 'none';
        if (f < 1 && svg.isConnected) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
      wait();
    }, 5000);
  }
  // 화면 점 → 칸 좌표, 너그러운 거리 tol (손가락 굵기 약 40px, 판이 작아도 글자 칸의 10% 까지만)
  const at = e => {
    const m = svg.getScreenCTM(), q = m && new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return m && [[q.x, q.y], Math.min(40 / m.a, 10)];
  };
  function feed(e) {
    if (busy) return;
    const a = at(e);
    if (!a) return;
    const [p2, tol] = a;
    const before = st.i;
    // 손가락 사이를 tol/4 간격으로 메워 판정 (빠르게 움직여도 놓치지 않게)
    const n = last ? Math.max(1, Math.ceil(Math.hypot(p2[0] - last[0], p2[1] - last[1]) / (tol / 4))) : 1;
    for (let j = 1; j <= n && !busy; j++) {
      advance(ss[k], st, last ? [last[0] + (p2[0] - last[0]) * j / n, last[1] + (p2[1] - last[1]) * j / n] : p2, tol);
      if (st.i >= doneAt(ss[k], tol)) strokeDone();
    }
    last = p2;
    if (!busy && st.i !== before) { paint(); wait(); }
  }
  // 한 획 끝: 반짝 소리, 다음 획 / 마지막 획이면 글자 톡 튀고 이름 읽기 → 다음 글자 또는 칭찬·다음 문제
  function strokeDone() {
    el('polyline', { points: line(ss[k]), class: 'tink' }, document.getElementById('tdone'));
    sfx('sparkle');
    st = { i: 0, on: false }; last = null;
    if (++k < ss.length) return stroke();
    busy = true;
    clearTimeout(hintT);
    for (const id of ['tnow', 'tink', 'tarrow', 'tdot']) document.getElementById(id).style.display = 'none';
    svg.classList.remove('tpop'); void svg.getBBox(); svg.classList.add('tpop');
    // 다 읽으면 다음 글자 또는 칭찬. ↩️·내 이름을 누르면 gen 이 바뀌어 아무것도 안 함
    // 🔊 로 끊으면 끊긴 소리가 끝났다고 알려 주기까지 오래 걸려(최대 8초) 🔊 를 누를 때 바로 넘어감
    const g = gen;
    next = () => {
      next = null;
      if (g !== gen || !svg.isConnected) return;
      if (++ci < chars.length) return start();
      gen++; // 별은 한 번만
      t.win(true);
    };
    if (ci === chars.length - 1) { // 마지막 글자: 끝까지 읽고 칭찬 (🔊 로 끊지 않게)
      const ag = document.getElementById('again');
      held = ag.onclick || held; ag.onclick = null;
    }
    t.speak([voiceOf(chars[ci])]).then(() => next?.());
  }

  // 쓰는 중이면 그 손가락 하나만 (두 번째 손가락 무시, 쓴 것은 그대로).
  // 쓰는 중이 아닐 때(손바닥이 먼저 닿아 있어도) 이어 쓸 자리 근처에 새로 닿은 손가락이 이어받음
  svg.onpointerdown = e => {
    if (pid !== null) {
      const a = at(e);
      if (st.on || busy || !a) return;
      const [x, y] = ss[k][st.i];
      if (Math.hypot(a[0][0] - x, a[0][1] - y) > a[1]) return;
    }
    pid = e.pointerId;
    try { svg.setPointerCapture(pid); } catch {}
    st.on = false; st.p = null; last = null;
    e.preventDefault();
    feed(e);
  };
  svg.onpointermove = e => {
    if (e.pointerId !== pid) return;
    const list = e.getCoalescedEvents?.(); // 빠른 손가락 사이 점들 (비어 있는 기기도 있음)
    for (const c of list?.length ? list : [e]) feed(c);
  };
  svg.onpointerup = svg.onpointercancel = e => { if (e.pointerId === pid) { pid = null; last = null; } };
  document.getElementById('again').addEventListener('click', () => !held && setTimeout(() => next?.())); // play.js 의 다시 듣기 뒤에 (칭찬이 묻히지 않게), 마지막 글자는 안 함
  document.getElementById('redo').onclick = () => { ci = Math.min(ci, chars.length - 1); start(); };
  document.getElementById('myname').onclick = () => {
    Object.assign(p, name); // 다시 듣기(🔊)도 이름을 읽게
    chars = name.chars; ci = 0;
    start();
    t.speak(name.voice);
  };
  start();
}

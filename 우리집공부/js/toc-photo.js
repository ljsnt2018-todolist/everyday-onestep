// 📷 목차 사진 찍기 → Worker /api/toc(구글 Gemini 무료) → 목차 칸에 글 넣기 → 지금처럼 parseToc → 표(등록)·비교(고치기)
// 자동 등록하지 않음. 버튼은 Worker 에 구글 키가 있을 때만 보임(body.toc-ai). 사진은 기기에서 밝기를 맞추고 다시 그려(위치 정보 빠짐) 보내고 어디에도 저장 안 함
// 한 번에 한 장씩 읽고 순서대로 이어 붙임 (여러 장을 한꺼번에 읽히면 줄을 빠뜨리기 쉬움). 실패한 장만 다시 읽음
import { sb, toast } from './db.js';

const MAX = 6, LIMIT = 1_400_000; // 목차 최대 6장, 한 장 base64 140만 자 이하 (Worker toc.js MAX_IMG 와 같게)

export const PHOTO_BTN = `<div class="tocpic"><button type="button" class="btn small tocb">📷 목차 사진 찍기</button>
  <p class="small muted">목차와 표지만 찍어 주세요. 사진은 구글로 보내져요. 아이 이름·얼굴이 나오지 않게 해 주세요.</p></div>`;

// 등록·고치기 화면을 그릴 때 부름: 준비됐으면 버튼 보이기 (한 번만 물어봄)
let ready = null;
export function photoReady() {
  ready ??= fetch('/api/toc/ready').then(r => r.ok).catch(() => false);
  ready.then(ok => document.body.classList.toggle('toc-ai', ok));
}

// 밝기 분포의 양 끝(1%·99%)을 0~255 로 펴기. 이미 고르게 밝은 사진은 거의 그대로(배율 1 가까이), 많아야 4배
export function levels(hist, total) {
  let lo = 0, hi = 255, n = 0;
  while (lo < 255 && (n += hist[lo]) < total * 0.01) lo++;
  n = 0;
  while (hi > 0 && (n += hist[hi]) < total * 0.01) hi--;
  if (hi - lo < 10) return { lo: 0, g: 1 };
  return { lo, g: Math.min(4, 255 / (hi - lo)) };
}
// 어둡다: 평균 밝기 80 아래 또는 가장 밝은 곳도 120 아래. 흐리다: 뚜렷한 글씨 가장자리가 0.5% 안
// shortcut: 흐림 기준(0.5%)은 실제 사진으로 맞춘 값이 아님, 잘못 물으면 "이대로 읽기"로 넘어가면 됨. 자주 틀리면 값을 고침
export function looksBad({ mean, hi, edge }) { return mean < 80 || hi < 120 || edge < 0.005; }

const luma = (d, i) => (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
// 사진 → { b64, thumb, bad } (rot: 90도 몇 번, 긴 변 2400px 부터 한도 안으로 줄임)
export function prep(file, rot = 0) {
  return new Promise((ok, bad) => {
    if (!/^image\//.test(file.type)) return bad(new Error('notimg'));
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const draw = edge => {
        const k = Math.min(1, edge / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k), side = rot % 2;
        const c = Object.assign(document.createElement('canvas'), { width: side ? h : w, height: side ? w : h }), x = c.getContext('2d');
        x.translate(c.width / 2, c.height / 2); x.rotate(rot * Math.PI / 2); x.drawImage(img, -w / 2, -h / 2, w, h);
        return c;
      };
      // 작은 그림으로 밝기·흐림 재기
      const s = draw(600), sx = s.getContext('2d'), sd = sx.getImageData(0, 0, s.width, s.height).data;
      const hist = new Array(256).fill(0), W = s.width, N = sd.length / 4;
      let sum = 0, edges = 0;
      for (let i = 0; i < sd.length; i += 4) {
        const v = luma(sd, i); hist[v]++; sum += v;
        if ((i / 4) % W < W - 1 && i + 4 * W < sd.length && Math.abs(v - luma(sd, i + 4)) + Math.abs(v - luma(sd, i + 4 * W)) > 60) edges++;
      }
      const L = levels(hist, N);
      let hi = 255; while (hi > 0 && !hist[hi]) hi--;
      const warn = looksBad({ mean: sum / N, hi, edge: edges / N });
      const c = draw(2400), x = c.getContext('2d');
      if (L.g > 1.02 || L.lo > 2) {
        const im = x.getImageData(0, 0, c.width, c.height), d = im.data;
        for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) d[i + j] = Math.max(0, Math.min(255, (d[i + j] - L.lo) * L.g));
        x.putImageData(im, 0, 0);
      }
      const t = Object.assign(document.createElement('canvas'), { width: 96, height: Math.round(96 * c.height / c.width) });
      t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
      const thumb = t.toDataURL('image/jpeg', 0.7);
      // 크면 화질·크기를 조금씩 낮춰 한도 안으로 (작은 글씨가 읽히는 만큼은 남김)
      for (const [edge, q] of [[2400, 0.85], [2400, 0.75], [2000, 0.75], [1800, 0.7], [1600, 0.7], [1400, 0.65]]) {
        let cc = c;
        if (edge < 2400) { cc = Object.assign(document.createElement('canvas'), { width: Math.round(c.width * edge / 2400), height: Math.round(c.height * edge / 2400) }); cc.getContext('2d').drawImage(c, 0, 0, cc.width, cc.height); }
        const b64 = cc.toDataURL('image/jpeg', q).split(',')[1];
        if (b64.length <= LIMIT) return ok({ b64, thumb, bad: warn });
      }
      bad(new Error('big'));
    };
    img.onerror = () => { URL.revokeObjectURL(url); bad(new Error('notimg')); };
    img.src = url;
  });
}

const MSG = {
  401: '로그인이 끝났어요. 나갔다가 다시 로그인해 주세요', 403: '부모 계정에서만 쓸 수 있어요',
  limit: '오늘 사진 읽기를 다 썼어요 (하루 60장). 내일 다시 하거나, 아래 붙여넣기를 써 주세요',
  google_limit: '구글 무료 사용량이 잠깐 끝났어요. 조금 뒤에 다시 눌러 주세요. 읽은 장은 남아 있어요',
  503: '사진 읽기 준비가 아직 안 됐어요. 아래 붙여넣기를 써 주세요',
  400: '사진이 너무 크거나 사진이 아니에요', 413: '사진이 너무 커요',
  net: '인터넷 연결을 확인하고 다시 눌러 주세요. 읽은 장은 남아 있어요',
  unclear: '❌ 표시한 사진은 글씨가 잘 안 보여요. 더 밝은 곳에서 가까이 다시 찍거나(✕ 지우고 📷), 아래 붙여넣기를 써 주세요',
};
// cam: 바로 카메라(뒤 카메라, 한 장씩), 아니면 앨범(multi 면 여러 장)
const pick = (multi, cam) => new Promise(ok => {
  const f = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', multiple: multi && !cam });
  if (cam) f.setAttribute('capture', 'environment');
  f.onchange = () => ok([...f.files]);
  f.click();
});
// 어둡거나 흐리면 물어봄: 확인 = 다시 찍기(이 장 빼기), 취소 = 이대로 읽기
const keep = p => !p.bad || !confirm('사진이 어둡거나 흐려 보여요. 조금 더 밝은 곳에서 다시 찍을까요?\n\n[확인] 다시 찍기 · [취소] 이대로 읽기');

function draw(wrap, st) {
  wrap.querySelector('.tocpanel')?.remove();
  const n = st.pages.length, left = st.pages.filter(p => p.text == null).length;
  wrap.insertAdjacentHTML('beforeend', `<div class="tocpanel">
    <b class="small">목차 사진 ${n}/${MAX}장</b>
    ${n ? `<div class="tocthumbs">${st.pages.map((p, i) => `<span class="tocth" data-i="${i}">
      <img src="${p.thumb}" alt="${i + 1}번째 사진" class="tocbig"><i>${p.text != null ? '✓' : p.err ? '❌' : i + 1}</i>
      <button type="button" class="tocrot" aria-label="돌리기">↻</button><button type="button" class="tocdel" aria-label="지우기">✕</button></span>`).join('')}</div>` : ''}
    <button type="button" class="btn small toccam" ${n >= MAX ? 'disabled' : ''}>📷 찍기</button>
    <button type="button" class="btn ghost small tocadd" ${n >= MAX ? 'disabled' : ''}>🖼 앨범에서 고르기</button>
    <button type="button" class="btn ghost small toccov">＋ 표지 사진 (선택)${st.cover ? ' ✓' : ''}</button>
    ${n || st.cover ? '<button type="button" class="link tocclr">처음부터</button>' : ''}
    <p class="small muted">찍은 순서대로 한 장씩 읽어요. 사진을 누르면 크게 보여요. 옆으로 누웠으면 ↻</p>
    <button type="button" class="btn tocgo" ${left ? '' : 'disabled'}>${left < n ? `📖 남은 ${left}장 다시 읽기` : '📖 사진 읽기'}</button></div>`);
}

document.addEventListener('click', async e => {
  const b = e.target.closest('.tocb, .toccam, .tocadd, .toccov, .tocclr, .tocgo, .tocrot, .tocdel, .tocbig');
  if (!b) return;
  const wrap = b.closest('.tocpic'), st = wrap.st ??= { pages: [], cover: null, book: '' };
  if (st.busy) return;
  const i = +b.closest('.tocth')?.dataset.i;
  if (b.classList.contains('tocbig')) return show(st.pages[i]);
  if (b.classList.contains('tocgo')) return read(wrap, st, b);
  // 사진을 다듬는 동안 두 번 누르기 막음 (고르는 창을 그냥 닫으면 답이 안 오므로 고른 뒤부터)
  const hold = x => { st.busy = true; return x; };
  try {
    if (b.classList.contains('tocadd') || b.classList.contains('toccam')) {
      for (const f of hold(await pick(true, b.classList.contains('toccam'))).slice(0, MAX - st.pages.length)) {
        const p = { file: f, rot: 0, ...await prep(f) };
        if (keep(p)) st.pages.push(p); else toast('다시 찍어 주세요');
      }
    } else if (b.classList.contains('tocrot')) {
      const p = hold(st.pages[i]); p.rot = (p.rot + 1) % 4;
      Object.assign(p, await prep(p.file, p.rot), { text: null, err: null }); // 돌리면 다시 읽음
    } else if (b.classList.contains('tocdel')) st.pages.splice(i, 1);
    else if (b.classList.contains('toccov')) {
      const [f] = hold(await pick(false));
      if (f) { st.cover = (await prep(f)).b64; st.book = ''; }
    } else if (b.classList.contains('tocclr')) { st.pages = []; st.cover = null; st.book = ''; }
  } catch (err) {
    if (err.message === 'notimg') toast('사진 파일만 고를 수 있어요');
    else if (err.message === 'big') toast('사진이 너무 커요. 목차만 보이게 가까이 찍어 주세요');
    else throw err;
  } finally { st.busy = false; }
  draw(wrap, st);
});

// 크게 보기 (누르면 닫힘)
function show(p) {
  document.body.insertAdjacentHTML('beforeend', `<div class="tocview" role="dialog"><img src="data:image/jpeg;base64,${p.b64}" alt="목차 사진"></div>`);
  const v = document.body.lastElementChild;
  v.onclick = () => v.remove();
}

async function readOne(p, cover, token) {
  let r;
  try {
    r = await fetch('/api/toc', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ pages: [p.b64], cover }) });
  } catch { return { stop: 'net' }; }
  const res = await r.json().catch(() => ({}));
  if (r.ok && res.text) return res;
  if (r.status === 502) return { err: 'unclear' }; // 이 장만 안 읽힘: 다음 장은 읽음
  return { stop: res.error === 'limit' || res.error === 'google_limit' ? res.error : r.status };
}

async function read(wrap, st, b) {
  const box = wrap.parentElement, ta = box.querySelector('textarea#toc, textarea.epaste'), title = box.closest('#form')?.querySelector('#title');
  const todo = st.pages.filter(p => p.text == null);
  st.busy = true;
  let stop = null;
  try {
    const { data: { session } } = await sb.auth.getSession();
    for (const [k, p] of todo.entries()) {
      b.disabled = true; b.textContent = `${st.pages.length}장 중 ${st.pages.indexOf(p) + 1}장 읽는 중… (${todo.length - k}장 남음)`;
      const res = await readOne(p, st.cover && !st.book ? st.cover : null, session?.access_token || '');
      if (res.stop) { stop = res.stop; break; }
      p.err = res.err || null;
      if (res.err) continue;
      p.text = res.text;
      if (st.cover && !st.book) st.book = res.book || ' '; // 표지는 한 번만 보냄
    }
  } finally { st.busy = false; }
  draw(wrap, st);
  if (stop) return toast(MSG[stop] || '사진을 잘 못 읽었어요. 아래 붙여넣기를 써 주세요');
  if (st.pages.some(p => p.text == null)) return toast(MSG.unclear);
  // 장마다 온 "총 쪽수" 는 가장 큰 것 하나만 맨 위에
  const tot = Math.max(0, ...st.pages.flatMap(p => p.text.match(/^총 쪽수: (\d+)/m)?.[1] || []).map(Number));
  const text = (tot ? `총 쪽수: ${tot}\n` : '') + st.pages.map(p => p.text.replace(/^총 쪽수: \d+\n?/m, '')).join('\n');
  if (ta.value.trim() && !confirm('지금 적힌 목차를 사진에서 읽은 것으로 바꿀까요?')) return;
  ta.value = text;
  ta.dispatchEvent(new Event('input', { bubbles: true })); // 붙여넣기와 똑같이 표·비교로
  if (title && !title.value.trim() && st.book.trim()) title.value = st.book.trim();
  st.pages = []; st.cover = null; st.book = '';
  wrap.querySelector('.tocpanel')?.remove();
  toast('표에서 틀린 줄이 없는지 봐 주세요 (노란 줄 먼저)');
}

// 📷 목차 사진 찍기 → Worker /api/toc(구글 Gemini 무료) → 목차 칸에 글 넣기 → 지금처럼 parseToc → 표(등록)·비교(고치기)
// 자동 등록하지 않음. 버튼은 Worker 에 구글 키가 있을 때만 보임(body.toc-ai). 사진은 기기에서 줄이고 다시 그려(위치 정보 빠짐) 보내고 어디에도 저장 안 함
import { sb, toast } from './db.js';

const MAX = 6, LIMIT = 420_000; // 목차 최대 6장, 한 장 base64 42만 자 이하 (Worker toc.js MAX_IMG 와 같게)

export const PHOTO_BTN = `<div class="tocpic"><button type="button" class="btn small tocb">📷 목차 사진 찍기</button>
  <p class="small muted">목차와 표지만 찍어 주세요. 사진은 구글로 보내져요. 아이 이름·얼굴이 나오지 않게 해 주세요.</p></div>`;

// 등록·고치기 화면을 그릴 때 부름: 준비됐으면 버튼 보이기 (한 번만 물어봄)
let ready = null;
export function photoReady() {
  ready ??= fetch('/api/toc/ready').then(r => r.ok).catch(() => false);
  ready.then(ok => document.body.classList.toggle('toc-ai', ok));
}

// 사진 → JPEG base64 (긴 변 EDGE 로 줄여 새로 그림: 위치 등 사진 정보는 따라가지 않음)
export function shrink(file) {
  return new Promise((ok, bad) => {
    if (!/^image\//.test(file.type)) return bad(new Error('notimg'));
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      // 긴 변 1600px 부터, 크면 화질·크기를 조금씩 낮춰 한도 안으로 (글씨가 읽히는 만큼은 남김)
      for (const [edge, q] of [[1600, 0.82], [1600, 0.7], [1400, 0.7], [1200, 0.65], [1000, 0.6]]) {
        const k = Math.min(1, edge / Math.max(img.naturalWidth, img.naturalHeight));
        const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.naturalWidth * k), height: Math.round(img.naturalHeight * k) });
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        const b64 = c.toDataURL('image/jpeg', q).split(',')[1];
        if (b64.length <= LIMIT) return ok(b64);
      }
      bad(new Error('big'));
    };
    img.onerror = () => { URL.revokeObjectURL(url); bad(new Error('notimg')); };
    img.src = url;
  });
}

const MSG = {
  401: '로그인이 끝났어요. 나갔다가 다시 로그인해 주세요', 403: '부모 계정에서만 쓸 수 있어요',
  429: '오늘은 사진 읽기를 다 썼어요. 내일 다시 하거나, 아래 붙여넣기를 써 주세요',
  503: '사진 읽기 준비가 아직 안 됐어요. 아래 붙여넣기를 써 주세요',
  400: '사진이 너무 크거나 사진이 아니에요', 413: '사진이 너무 커요. 장 수를 줄여 주세요',
};
// cam: 바로 카메라(뒤 카메라, 한 장씩), 아니면 앨범(multi 면 여러 장)
const pick = (multi, cam) => new Promise(ok => {
  const f = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', multiple: multi && !cam });
  if (cam) f.setAttribute('capture', 'environment');
  f.onchange = () => ok([...f.files]);
  f.click();
});

document.addEventListener('click', async e => {
  const b = e.target.closest('.tocb, .toccam, .tocadd, .toccov, .tocclr, .tocgo');
  if (!b) return;
  const wrap = b.closest('.tocpic'), st = wrap.st ??= { pages: [], cover: null };
  const draw = () => {
    wrap.querySelector('.tocpanel')?.remove();
    wrap.insertAdjacentHTML('beforeend', `<div class="tocpanel">
      <b class="small">목차 사진 ${st.pages.length}/${MAX}장</b>
      <button type="button" class="btn small toccam" ${st.pages.length >= MAX ? 'disabled' : ''}>📷 찍기</button>
      <button type="button" class="btn ghost small tocadd" ${st.pages.length >= MAX ? 'disabled' : ''}>🖼 앨범에서 고르기</button>
      <button type="button" class="btn ghost small toccov">＋ 표지 사진 (선택)${st.cover ? ' ✓' : ''}</button>
      ${st.pages.length || st.cover ? '<button type="button" class="link tocclr">처음부터</button>' : ''}
      <p class="small muted">찍은 순서대로 읽어요. 여러 쪽이면 📷 찍기를 한 장씩 차례로 눌러 주세요.</p>
      <button type="button" class="btn tocgo" ${st.pages.length ? '' : 'disabled'}>📖 사진 읽기</button></div>`);
  };
  try {
    if (b.classList.contains('tocadd') || b.classList.contains('toccam')) {
      for (const f of (await pick(true, b.classList.contains('toccam'))).slice(0, MAX - st.pages.length)) st.pages.push(await shrink(f));
    } else if (b.classList.contains('toccov')) {
      const [f] = await pick(false);
      if (f) st.cover = await shrink(f);
    } else if (b.classList.contains('tocclr')) { st.pages = []; st.cover = null; }
    else if (b.classList.contains('tocgo')) return await read(wrap, st, b);
  } catch (err) {
    if (err.message === 'notimg') toast('사진 파일만 고를 수 있어요');
    else if (err.message === 'big') toast('사진이 너무 커요. 목차만 보이게 가까이 찍어 주세요');
    else throw err;
  }
  draw();
});

async function read(wrap, st, b) {
  const box = wrap.parentElement, ta = box.querySelector('textarea#toc, textarea.epaste'), title = box.closest('#form')?.querySelector('#title');
  b.disabled = true; b.textContent = '읽는 중… (10~30초)';
  let r;
  try {
    const { data: { session } } = await sb.auth.getSession();
    r = await fetch('/api/toc', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token || ''}` },
      body: JSON.stringify({ pages: st.pages, cover: st.cover }),
    });
  } catch { r = null; }
  b.disabled = false; b.textContent = '📖 사진 읽기';
  if (!r) return toast('인터넷 연결을 확인하고 다시 눌러 주세요');
  const res = await r.json().catch(() => ({}));
  if (!r.ok || !res.text) return toast(MSG[r.status] || '사진을 잘 못 읽었어요. 더 밝게 다시 찍거나, 아래 붙여넣기를 써 주세요');
  if (ta.value.trim() && !confirm('지금 적힌 목차를 사진에서 읽은 것으로 바꿀까요?')) return;
  ta.value = res.text;
  ta.dispatchEvent(new Event('input', { bubbles: true })); // 붙여넣기와 똑같이 표·비교로
  if (title && !title.value.trim() && res.book) title.value = res.book;
  st.pages = []; st.cover = null;
  wrap.querySelector('.tocpanel')?.remove();
  toast('표에서 틀린 줄이 없는지 봐 주세요 (노란 줄 먼저)');
}

// 인증 사진 1장: 고르기·줄이기(긴 변 1280px JPEG, 위치 정보 빠짐)·올리기(비공개 보관함 proofs)·잠깐 열리는 주소로 보기·30일 지난 것 지우기
// 지금은 밀크T 처럼 과목이 있는 매일 하는 것만 씀 (timer.js). 사진은 AI 로 보내지 않음. 목차 사진(toc-photo.js)과는 따로
// 경로: 가족ID/아이ID/할일ID-시각.jpg (schema.sql proofs 정책: 아이는 자기 폴더에만 올리고 자기 것만 봄, 부모는 가족 것 보기·지우기)
import { sb, me, esc, toast, today } from './db.js';
import { lateReady } from './review.js';

const BUCKET = 'proofs', KEEP_DAYS = 30;

// cam: 바로 카메라(뒤 카메라), 아니면 앨범(화면 갈무리도 됨). 고르지 않고 닫으면 답이 안 올 수 있음
export const pick = cam => new Promise(ok => {
  const f = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' });
  if (cam) f.setAttribute('capture', 'environment');
  f.onchange = () => ok(f.files[0] || null);
  f.click();
});

// 사진 → 긴 변 1280px JPEG Blob (새로 그려서 사진 정보는 따라가지 않음). 0.45MB 넘으면 화질을 조금씩 낮춤
export function shrink(file, edge = 1280) {
  return new Promise((ok, bad) => {
    if (!/^image\//.test(file?.type)) return bad(new Error('notimg'));
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = async () => {
      URL.revokeObjectURL(url);
      const k = Math.min(1, edge / Math.max(img.naturalWidth, img.naturalHeight));
      const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.naturalWidth * k), height: Math.round(img.naturalHeight * k) });
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      let b = null;
      for (const q of [0.82, 0.7, 0.6]) if ((b = await new Promise(r => c.toBlob(r, 'image/jpeg', q))).size <= 450_000) break;
      ok(b);
    };
    img.onerror = () => { URL.revokeObjectURL(url); bad(new Error('notimg')); };
    img.src = url;
  });
}

// 올리기: 매번 새 이름(덮어쓰기 안 함). 실패하면 오류를 던짐
export async function upload(task, blob) {
  const path = `${me.profile.family_id}/${me.profile.id}/${task.id}-${Date.now()}.jpg`;
  const { error } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  return path;
}

// 잠깐(10분) 열리는 주소. 5분 동안은 같은 주소를 다시 씀. 못 만들면 null
const cache = new Map();
export async function urlOf(path) {
  const c = cache.get(path);
  if (c && Date.now() - c.at < 300_000) return c.url;
  const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(path, 600).catch(e => ({ error: e }));
  if (error || !data?.signedUrl) return null;
  cache.set(path, { url: data.signedUrl, at: Date.now() });
  return data.signedUrl;
}

// 크게 보기 (누르면 닫힘)
export function big(src) {
  document.body.insertAdjacentHTML('beforeend', `<div class="tocview" role="dialog"><img src="${esc(src)}" alt="인증 사진"></div>`);
  const v = document.body.lastElementChild;
  v.onclick = () => v.remove();
}

// 부모 화면: 📷 단추(누르면 크게), 사진 칸(펼칠 때 fill 로 채움). 지워진 사진(photo_path 없음)은 아무것도 안 그림
export const pfBtn = path => path ? `<button type="button" class="link pfbtn" data-pf="${esc(path)}" aria-label="사진 보기">📷</button>` : '';
export const pfImg = path => path ? `<img class="pfimg" data-pfimg="${esc(path)}" alt="인증 사진">` : '';
const fail = el => el.replaceWith(Object.assign(document.createElement('p'), { className: 'small warn', textContent: '사진을 불러오지 못했어요' }));
export function fill(root) {
  root.querySelectorAll('img[data-pfimg]:not([src])').forEach(async i => {
    const u = await urlOf(i.dataset.pfimg);
    if (!u) return fail(i);
    i.onerror = () => fail(i);
    i.src = u;
  });
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-pf], img[data-pfimg][src]');
  if (!b) return;
  e.stopPropagation(); // 카드 접기·펼치기와 섞이지 않게
  if (b.tagName === 'IMG') return big(b.src);
  const u = await urlOf(b.dataset.pf);
  u ? big(u) : toast('사진을 불러오지 못했어요');
}, true);

// 아이 화면 사진 칸: [📷 찍기] [🖼 앨범에서 고르기] → 미리보기(누르면 크게) + [다시 고르기]. st.blob 이 고른 사진, st.path 는 올린 뒤 경로
// canDrop: [✕ 사진 빼기] 도 보임 (사진이 선택인 교재 공부)
export function photoBox(el, st, changed, canDrop = false) {
  const draw = () => {
    el.innerHTML = st.blob
      ? `<img class="pfkid" src="${st.url}" alt="고른 사진"><div class="actions"><button type="button" class="btn ghost small" data-p="again">다시 고르기</button>${canDrop ? '<button type="button" class="btn ghost small" data-p="drop">✕ 사진 빼기</button>' : ''}</div>`
      : `<div class="actions"><button type="button" class="btn" data-p="cam">📷 찍기</button><button type="button" class="btn ghost" data-p="album">🖼 앨범에서 고르기</button></div>`;
  };
  el.onclick = async e => {
    if (e.target.classList.contains('pfkid')) return big(st.url);
    const b = e.target.closest('[data-p]');
    if (!b || st.busy) return;
    if (b.dataset.p === 'again' || b.dataset.p === 'drop') { URL.revokeObjectURL(st.url); Object.assign(st, { blob: null, url: null, path: null }); draw(); return changed(); }
    const f = await pick(b.dataset.p === 'cam');
    if (!f) return;
    try {
      st.blob = await shrink(f); st.url = URL.createObjectURL(st.blob); st.path = null; // 새 사진은 새로 올림
    } catch { return toast('사진 파일만 고를 수 있어요'); }
    draw(); changed();
  };
  draw();
}

// 낸 뒤 사진 보내기 (첫째·둘째 교재 공부, 낸 날 밤까지, update_photo_late.sql): 시트 칸 box 에 [📷 사진 보내기] → 고르기 → [보내기]
// SQL 전·이미 사진 있음·오늘 낸 것 아님·부모 미리보기면 단추 없음. 올린 사진은 실패해도 남겨 다시 누르면 그대로 씀. sent(path) 는 성공 뒤
export async function latePhoto(box, task, sent) {
  const day = task.submitted_at && new Date(task.submitted_at).toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
  if (!box || task.photo_path || day !== today() || document.querySelector('.preview-back') || !await lateReady()) return;
  box.insertAdjacentHTML('beforeend', '<button type="button" class="btn ghost" data-late="open">📷 사진 보내기</button>');
  const st = {};
  box.querySelector('[data-late]').onclick = () => {
    box.innerHTML = '<div class="muted small">📷 다 한 사진 1장</div><div class="pfbox"></div><button type="button" class="btn" data-late="send" disabled>보내기</button>';
    const btn = box.querySelector('[data-late="send"]');
    photoBox(box.querySelector('.pfbox'), st, () => { btn.disabled = !st.blob; });
    btn.onclick = async () => {
      if (st.busy || !st.blob) return;
      st.busy = true; btn.disabled = true; btn.textContent = '보내는 중…';
      try {
        st.path ||= await upload(task, st.blob);
        const { error } = await sb.rpc('add_study_photo', { p_task: task.id, p_photo: st.path });
        if (error) throw error;
        task.photo_path = st.path;
        toast('📷 사진을 보냈어요');
        sent(st.path);
      } catch (e) {
        toast(e?.message && /[가-힣]/.test(e.message) ? e.message : '사진을 못 보냈어요. 인터넷을 확인하고 다시 눌러 주세요');
        btn.disabled = false; btn.textContent = '보내기';
      } finally { st.busy = false; }
    };
  };
}

// 부모가 앱을 열 때 하루 한 번: 올린 지 30일 지난 사진 중 승인된 할 일의 것·어느 할 일에도 안 적힌 것만 지우고 그 할 일의 photo_path 만 비움
// (낸 것·다시 하기인 것은 안 지움. 글·기록·별은 그대로). 실패하면 조용히 다음 날. now 는 검사용
export async function cleanOld(now = Date.now()) {
  const fam = me.profile.family_id, key = 'proofclean_' + fam;
  if (localStorage.getItem(key) === today()) return 0;
  try {
    const kids = (await sb.storage.from(BUCKET).list(fam, { limit: 100 })).data?.filter(x => !x.id) || []; // id 없는 것 = 아이 폴더
    const old = [];
    for (const k of kids) {
      const { data, error } = await sb.storage.from(BUCKET).list(`${fam}/${k.name}`, { limit: 1000, sortBy: { column: 'created_at', order: 'asc' } });
      if (error) throw error;
      old.push(...data.filter(f => f.id && now - Date.parse(f.created_at) > KEEP_DAYS * 864e5).map(f => `${fam}/${k.name}/${f.name}`));
    }
    let n = 0;
    for (let i = 0; i < old.length; i += 100) {
      const part = old.slice(i, i + 100);
      const { data: used, error } = await sb.from('study_tasks').select('id,status,photo_path').in('photo_path', part);
      if (error) throw error;
      const keep = new Set(used.filter(t => t.status !== 'APPROVED').map(t => t.photo_path));
      const gone = part.filter(p => !keep.has(p));
      if (!gone.length) continue;
      const { error: e2 } = await sb.storage.from(BUCKET).remove(gone);
      if (e2) throw e2;
      const ids = used.filter(t => gone.includes(t.photo_path)).map(t => t.id);
      if (ids.length) await sb.from('study_tasks').update({ photo_path: null }).in('id', ids);
      n += gone.length;
    }
    localStorage.setItem(key, today());
    return n;
  } catch { return -1; } // 다음에 열 때 다시
}

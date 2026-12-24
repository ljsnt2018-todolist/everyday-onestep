// 목차 표 편집 (교재 등록·✏️ 고치기 같이 씀): 줄마다 이름·시작 쪽 고치기, ↑↓ 옮기기, ✕ 지우기, ＋ 줄 추가
// 다시 붙여넣은 목차는 diffToc 로 예전 목차와 비교(새 줄 초록·바뀐 줄 노랑·없어진 줄 회색) → 고른 것만 반영
import { esc } from './db.js';

export function tocTable(box, units = []) {
  let rows = units.map(u => ({ ...u }));
  const draw = () => {
    // 노랑: 쪽이 비었거나(다른 줄엔 쪽이 있을 때) 앞 줄보다 작음 → 사진·붙여넣기에서 잘못 읽었을 수 있음
    const anyP = rows.some(u => u.p), warn = rows.map((u, i) => anyP && (!u.p || rows.slice(0, i).some(v => v.p > u.p)));
    box.innerHTML = `<div class="toc">${rows.map((u, i) => `<div class="tocrow${warn[i] ? ' warn' : ''}" data-i="${i}">
        <input class="tn" value="${esc(u.name)}" aria-label="회차 이름">
        <input class="tp" type="number" min="1" value="${u.p ?? ''}" placeholder="쪽" aria-label="시작 쪽">
        <button type="button" class="link" data-mv="-1" aria-label="위로">↑</button><button type="button" class="link" data-mv="1" aria-label="아래로">↓</button><button type="button" class="link" data-rm aria-label="지우기">✕</button>
      </div>`).join('')}</div>
      <button type="button" class="btn ghost small" data-add>＋ 줄 추가</button> <span class="muted small">${rows.length}줄</span>
      ${warn.some(Boolean) ? '<p class="small tocwarn">노란 줄은 쪽이 비었거나 앞 줄보다 작아요. 틀린 줄이 없는지 봐 주세요</p>' : ''}`;
  };
  box.addEventListener('input', e => {
    const r = e.target.closest('.tocrow');
    if (!r) return;
    const u = rows[r.dataset.i];
    if (e.target.classList.contains('tn')) u.name = e.target.value;
    else u.p = parseInt(e.target.value) || null;
  });
  box.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const i = +b.closest('.tocrow')?.dataset.i;
    if (b.dataset.add !== undefined) rows.push({ name: '', p: null });
    else if (b.dataset.rm !== undefined) rows.splice(i, 1);
    else if (b.dataset.mv) { const j = i + +b.dataset.mv; if (j < 0 || j >= rows.length) return; [rows[i], rows[j]] = [rows[j], rows[i]]; }
    else return;
    draw();
    box.dispatchEvent(new Event('input', { bubbles: true })); // 미리보기 다시 계산
  });
  draw();
  return {
    get: () => rows.map(u => ({ name: u.name.trim(), p: u.p || null })).filter(u => u.name),
    set: list => { rows = list.map(u => ({ ...u })); draw(); },
  };
}

// 예전 목차 a 와 새 목차 b 비교 (이름으로 맞춤) → [{ kind: 'same'|'new'|'chg'|'gone', u, old }]
export function diffToc(a, b) {
  const key = s => s.replace(/\s+/g, '');
  const old = new Map(a.map((u, i) => [key(u.name), { u, i }]));
  const out = b.map(u => {
    const o = old.get(key(u.name));
    old.delete(key(u.name));
    return { kind: !o ? 'new' : o.u.p === u.p ? 'same' : 'chg', u, old: o?.u };
  });
  for (const { u, i } of old.values()) out.splice(Math.min(i, out.length), 0, { kind: 'gone', u });
  return out;
}

// 비교 표 그리기 → 고른 것으로 만든 목차를 돌려주는 함수
export function diffView(box, a, b) {
  const d = diffToc(a, b);
  const TXT = { new: '새 줄', chg: '쪽 바뀜', gone: '없어짐' };
  box.innerHTML = d.map((x, i) => `<label class="tocdiff ${x.kind}">
      ${x.kind === 'same' ? '<span class="muted">＝</span>' : `<input type="checkbox" data-d="${i}" checked>`}
      <span>${esc(x.u.name)}${x.u.p ? ` (${x.u.p}쪽)` : ''}${x.kind === 'chg' ? ` <s class="muted">${x.old.p ? x.old.p + '쪽' : '쪽 없음'}</s>` : ''}</span>
      ${TXT[x.kind] ? `<span class="small muted">${TXT[x.kind]}</span>` : ''}</label>`).join('')
    || '<p class="muted small">읽은 목차가 없어요</p>';
  // 체크 = 새 목차대로(새 줄 넣기·쪽 바꾸기·없어진 줄 빼기), 끄면 예전 그대로
  return () => d.flatMap((x, i) => {
    const on = box.querySelector(`[data-d="${i}"]`)?.checked;
    if (x.kind === 'gone') return on ? [] : [x.u];
    if (x.kind === 'new') return on ? [x.u] : [];
    if (x.kind === 'chg') return [on ? x.u : x.old];
    return [x.u];
  });
}

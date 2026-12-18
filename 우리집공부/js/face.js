// 부모 화면 얼굴 그림 img/theme/parent/avatar-*.png
// 아이: byOrder 순서(첫째·둘째·셋째) → kid1·kid2·kid3. 넷째부터, 또는 그림이 안 열리면 원래 이모지
// 부모: 별명에 '엄마'가 있거나 아바타 👩 이면 mom, 아니면 dad (setup_family.sql 별명 '아빠'·'엄마')
import { esc } from './db.js';

const KIDS = ['kid1', 'kid2', 'kid3'];

export function face(p, kids = []) {
  if (!p) return '';
  const i = kids.findIndex(k => k.id === p.id);
  const key = i >= 0 ? KIDS[i] : p.role === 'PARENT' ? (/엄마/.test(p.nickname || '') || p.avatar === '👩' ? 'mom' : 'dad') : null;
  const emo = esc(p.avatar || '');
  if (!key) return `<span class="avatar">${emo}</span>`;
  return `<span class="avatar"><img class="face" src="img/theme/parent/avatar-${key}.png" alt="${emo}" onerror="this.replaceWith(this.alt)"></span>`;
}

// 얼굴 + 별명 (목록·칩에서 씀)
export const who = (p, kids) => p ? `${face(p, kids)} ${esc(p.nickname)}` : '';

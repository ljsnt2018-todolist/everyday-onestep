// 첫째·둘째 교재 공부: 틀린 것 적기·다시 풀기(update_review.sql) 공통 도구
// SQL 을 아직 안 했으면 reviewReady() 가 false → 틀린 것 칸은 안 보이고 예전 submit_task·approve_task 로 냄
import { sb, offline } from './db.js';

let ready = null;
// 칸이 있는지 한 번 물어봄. 인터넷이 끊겨 모르면 이번엔 false (다음에 다시 물음)
export async function reviewReady() {
  if (ready !== null) return ready;
  const { error } = await sb.from('study_tasks').select('wrong_count').limit(1);
  if (!error) return (ready = true);
  if (/wrong_count|42703|PGRST204/.test(`${error.code} ${error.message}`)) ready = false;
  return false;
}
// 교재 사진(update_photo.sql): submit_study 가 p_photo 를 받는지. 없는 할 일로 물어봄(받으면 "제출할 수 없는 할 일" 오류, 아무것도 안 바뀜)
let photo = null;
export async function photoReady() {
  if (photo !== null) return photo;
  if (!await reviewReady()) return false;
  const { error } = await sb.rpc('submit_study', { p_task: '00000000-0000-0000-0000-000000000000', p_active: 0, p_away: 0, p_photo: null });
  if (missing(error)) photo = false;
  else if (error && !offline(error)) photo = true; // 끊겨서 모르면 이번엔 숨김 (다음에 다시 물음)
  return !!photo;
}
// 낸 뒤 사진 보내기(update_photo_late.sql): add_study_photo 가 있는지. 빈 사진으로 물어봄("사진 주소가 맞지 않아요" 오류, 아무것도 안 바뀜)
let late = null;
export async function lateReady() {
  if (late !== null) return late;
  const { error } = await sb.rpc('add_study_photo', { p_task: '00000000-0000-0000-0000-000000000000', p_photo: null });
  if (missing(error)) late = false;
  else if (error && !offline(error)) late = true;
  return !!late;
}
export const REVIEW_COLS = ',wrong_count,wrong_note,review_of,review_step,review_what';

// 함수가 없다는 답 (SQL 전, 또는 칸만 있고 함수가 아직 없을 때)
const missing = e => !!e && (e.code === 'PGRST202' || e.code === '42883' || /Could not find the function/i.test(e.message || ''));

// 아이 제출: { p_task, p_active, p_away, p_note, p_wrong, p_wrong_note } → { error }
export async function submitStudy(a) {
  if (await reviewReady()) {
    const r = await sb.rpc('submit_study', a);
    if (!missing(r.error)) return r;
  }
  const { p_wrong, p_wrong_note, ...old } = a;
  return sb.rpc('submit_task', { p_photo: null, ...old });
}

// 부모 승인: { p_task, p_points, p_note, p_wrong, p_wrong_note } → { error }
export async function approveStudy(a) {
  if (await reviewReady()) {
    const r = await sb.rpc('approve_study', a);
    if (!missing(r.error)) return r;
  }
  const { p_wrong, p_wrong_note, ...old } = a;
  return sb.rpc('approve_task', old);
}

export const isStudy = t => t.task_type === 'MAIN_STUDY' || t.task_type === 'REVIEW';
// 채점 글: null = 채점 안 함, 0 = 다 맞음
export const gradeText = n => n == null ? '채점 안 함' : n > 0 ? `❌ ${n}개` : '⭕ 다 맞음';

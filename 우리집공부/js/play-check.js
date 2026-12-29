// 셋째 놀이 문제 검사 (화면 없음). node 로:
// node -e "globalThis.window={};globalThis.navigator={};import('./js/play-check.js').then(m=>console.log(m.selfTest()))"
import { makeProblem } from './play-gen.js';
import { makeTens } from './play-gen2.js';
import { makeShape, makeClock } from './play-gen3.js';
import { makeNumber } from './play-num.js';
import { makeEnglish } from './play-en.js';

// 고르는 과목 전부 (글자 만들기·따라 쓰기는 이미 읽고 넘어가서 빠짐)
export const MAKE = {
  hangul: lv => makeProblem('hangul', lv), think: lv => makeProblem('think', lv), number: lv => makeNumber(lv),
  english: lv => makeEnglish(lv), tens: lv => makeTens(lv), shape: lv => makeShape(lv), clock: lv => makeClock(lv),
};

export function selfTest() {
  for (const [k, make] of Object.entries(MAKE)) for (const lv of [1, 2, 3]) for (let i = 0; i < 500; i++) {
    const p = make(lv);
    if (!p.after?.length || p.after.some(a => !a[1])) return `${k} ${lv}단계 맞힌 뒤 읽을 답 없음 ${p.say}`;
    if (p.read && p.cv && p.cv.length !== p.choices.length) return `${k} ${lv}단계 보기 소리 수`;
    // 읽는 답이 정답과 맞는지: 숫자 답은 그 숫자, 시계 글자 답은 그 시각
    const c = p.choices[p.answer];
    if (/^\d+$/.test(c) && p.after[0][1] !== c) return `${k} ${lv}단계 답 ${c} ≠ ${p.after[0][1]}`;
    if (k === 'clock' && lv !== 2 && p.after[0][1] !== c) return `시계 답 ${c} ≠ ${p.after[0][1]}`;
    if (k === 'hangul' && lv === 2 && p.after[0][1] !== c) return `한글 첫 글자 ${c} ≠ ${p.after[0][1]}`;
  }
  return 'ok';
}

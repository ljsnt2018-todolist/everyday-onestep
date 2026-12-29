// 셋째 놀이: 틀린 문제 다시 내기(기기 저장 playagain_<아이>) + 같은 문제 이어 안 내기. 화면·DB 없음
import { VARIETY } from './play-gen3.js';

export const AGAIN_V = 1; // 저장 모양이 바뀌면 올림 → 옛 모양은 버림
const KEY = id => `playagain_${id}`;
const back = (day, n) => new Date(Date.parse(day + 'T00:00:00Z') - n * 864e5).toISOString().slice(0, 10);

// 저장된 것 읽기: 7일 지난 것·단계가 바뀐 것·못 읽는 것 버림, 많아야 10개. 지난 날 것은 바로 낼 수 있게(wait 0)
export function loadAgain(id, day, levelOf, store = localStorage) {
  let a;
  try { a = JSON.parse(store.getItem(KEY(id)) || '[]'); } catch { a = []; }
  if (!Array.isArray(a)) a = [];
  return a.filter(x => x && x.v === AGAIN_V && Array.isArray(x.p?.choices) && x.p.choices[x.p.answer] !== undefined
      && typeof x.day === 'string' && x.day > back(day, 7) && x.lv === levelOf(x.k))
    .map(x => x.day < day ? { ...x, wait: 0 } : x).slice(-10);
}
export const saveAgain = (id, a, store = localStorage) => store.setItem(KEY(id), JSON.stringify(a.slice(-10)));

// 다음에 낼 다시 문제: 기다림이 끝났고 그 과목(섞어서면 아무거나)이고 바로 앞 문제와 다르고 단계가 그대로인 것 (바뀐 것은 버림)
export function takeAgain(a, kind, last, levelOf = () => undefined) {
  for (const x of a.filter(x => x.lv !== levelOf(x.k))) a.splice(a.indexOf(x), 1);
  return a.find(x => x.wait <= 0 && (kind === 'mix' || x.k === kind) && x.p.word !== last) || null;
}

// 답한 뒤: 다시 낸 것을 한 번에 맞히면 뺌, 또 틀리면 3문제 뒤 다시. 새 문제를 못 맞혔으면 넣음
export function settleAgain(a, item, ok, add) {
  if (item) { if (!ok) item.wait = 3; else if (a.includes(item)) a.splice(a.indexOf(item), 1); }
  else if (!ok && add) a.push({ v: AGAIN_V, wait: 3, ...add });
  if (a.length > 10) a.splice(0, a.length - 10);
}

// 보기 순서를 새로 섞기: choices·cv·cmp 를 같이, answer·fx 번호도 따라감
export function reshuffle(p, rnd = Math.random) {
  const ord = p.choices.map((_, i) => [rnd(), i]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  const re = arr => arr && ord.map(i => arr[i]);
  return { ...p, choices: re(p.choices), cv: re(p.cv), cmp: re(p.cmp), answer: ord.indexOf(p.answer), fx: p.fx && [ord.indexOf(p.fx[0]), p.fx[1]] };
}

// 십 더하기·도형·시계: 최근 문제(가짓수의 절반, 많아야 5개)를 피해서 만들기
export function avoidRecent(make, k, lv, recent) {
  const n = Math.min(5, Math.floor((VARIETY[k]?.[lv] || 0) / 2)), near = recent.slice(-n);
  let p;
  for (let i = 0; i < 40; i++) { p = make(); if (!n || !near.includes(p.word)) break; }
  return p;
}

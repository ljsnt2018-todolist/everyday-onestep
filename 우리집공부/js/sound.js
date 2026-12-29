// 녹음 이어 틀기 (놀이 학습·일본어 회화). 녹음이 없거나 못 틀면 기기 목소리
import { say, hush } from './play-gen.js';

let snd = null, talk = 0; // talk: 읽던 소리를 멈추면 늘어남
const ends = new Set(); // 읽는 중인 조각의 끝내기: 멈추면 바로 끝냄 (멈춘 소리는 끝 알림이 안 와 시간 상한 8초까지 기다리던 것)

export function quiet() { talk++; snd?.pause(); snd = null; hush(); for (const end of [...ends]) end(); }

// 조각 하나: 녹음을 틀고, 없거나 못 틀면 기기 목소리. 끝 알림이 안 오는 기기 대비로 시간 상한
function one(a, text, lang, rate = 1) {
  return new Promise(done => {
    let over = false, fell = false, t = setTimeout(() => end(), (a ? 8000 : 4000) / rate);
    const end = () => { if (!over) { over = true; clearTimeout(t); ends.delete(end); done(); } };
    ends.add(end);
    const tts = () => {
      if (fell || over) return;
      fell = true; snd = null;
      clearTimeout(t); t = setTimeout(end, 4000 / rate);
      say(text, lang, end, rate);
    };
    if (!a) return tts();
    snd = a;
    a.playbackRate = rate;
    a.preservesPitch = a.webkitPreservesPitch = true; // 느리게 틀어도 목소리 높이는 그대로
    a.onended = end;
    a.onerror = tts;
    a.play().catch(tts);
  });
}

// 조각들을 차례로 이어 읽기 [경로, 기기 목소리 말, 앞에 쉴 ms, 언어]. 미리 다 받아 두어 사이가 덜 끊김
// 끝까지 읽으면 true, 중간에 멈추면(다른 걸 누름) false. rate: 천천히 틀기 배수(0.7 = 🐢)
export function speak(parts, base = 'audio/play/', rate = 1) {
  quiet();
  const t = talk;
  const auds = parts.map(([path]) => {
    if (!path) return null;
    const a = new Audio(`${base}${path}.mp3`);
    a.preload = 'auto';
    return a;
  });
  return new Promise(done => {
    const step = i => {
      if (t !== talk) return done(false);
      if (i >= parts.length) return done(true);
      const [, text, gap = 0, lang = 'ko-KR'] = parts[i];
      setTimeout(() => { if (t !== talk) return done(false); one(auds[i], text, lang, rate).then(() => step(i + 1)); }, gap);
    };
    step(0);
  });
}


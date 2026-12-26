// 효과음 sfx(이름) → 소리가 끝나면 다음으로. FILES 는 audio/fx/<이름>.mp3(이어샷), 나머지(drip·music)와
// 파일을 못 받거나 늦으면 아래 FX 로 기기에서 바로 만듦(Web Audio). stopSfx() = 나던 효과음 멈춤
// 이름 (bird 새소리, chop 나무 찍기, splash 퐁당, magic 신비, sparkle 반짝, gift 선물, tada 끝 …)
const FILES = new Set('bird boom brick buzz chop coins crash flutter gift hammer hop knock magic meow nibble ribbit roar saw scurry snap snore sparkle splash step stream tada warm whoosh wind'.split(' '));
let ctx = null, bus = null; // bus: 모든 효과음이 지나는 길, 끊으면 다 멈춤
const ac = () => {
  ctx ??= new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
};
const out = () => { if (!bus) { bus = ac().createGain(); bus.connect(ctx.destination); } return bus; };

// 맑은 소리 하나: 파형, 처음·끝 높이(Hz), 몇 초 뒤, 길이, 크기
function tone(type, f0, f1, at, dur, vol = 0.3) {
  const c = ac(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out());
  o.start(t); o.stop(t + dur + 0.05);
}

// 쉬익 소리(물·나무·바람): 잡음을 거름망으로 걸러 높이를 정함. f1 로 높이가 변하고, att 만큼 천천히 커짐
function noise(at, dur, freq, vol = 0.3, q = 1, f1 = freq, att = 0.005) {
  const c = ac(), n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at;
  s.buffer = buf; f.type = 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + att);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(out());
  s.start(t);
}

const at = (n, gap, fn) => { for (let i = 0; i < n; i++) fn(i * gap, i); };
const notes = (list, gap, len, vol, type = 'sine') => list.forEach((f, i) => tone(type, f, f, i * gap, len, vol));

// 소리마다 만들고, 몇 초 걸리는지 돌려줌
const FX = {
  bird: () => { [0, 0.18, 0.9, 1.05].forEach(at => tone('sine', 2600, 3800, at, 0.1, 0.12)); return 1.4; },
  chop: () => { [0, 0.5, 1].forEach(at => { noise(at, 0.1, 1200, 0.5, 2); tone('triangle', 220, 80, at, 0.15, 0.45); }); return 1.4; },
  splash: () => { tone('sine', 250, 900, 0, 0.12, 0.45); noise(0.06, 0.8, 1800, 0.35, 0.7); return 1; },
  magic: () => { notes([523, 659, 784, 1047, 1319, 1568], 0.1, 0.7, 0.12); noise(0, 1.2, 6000, 0.05, 0.5); return 1.4; },
  sparkle: () => { notes([2093, 2637, 3136, 2637, 3520], 0.08, 0.25, 0.08, 'triangle'); return 0.8; },
  gift: () => { notes([523, 659, 784], 0.14, 0.3, 0.18, 'triangle'); tone('triangle', 1047, 1047, 0.42, 0.8, 0.2); return 1.4; },
  hop: () => { at(2, 0.35, t => tone('sine', 300, 700, t, 0.15, 0.25)); return 0.8; },
  whoosh: () => { noise(0, 0.6, 400, 0.4, 1, 3000, 0.2); return 0.8; },
  snore: () => { noise(0, 0.7, 500, 0.15, 2, 700, 0.4); tone('sine', 120, 90, 0.9, 0.5, 0.2); return 1.6; },
  step: () => { at(4, 0.35, t => tone('sine', 150, 60, t, 0.1, 0.35)); return 1.3; },
  drip: () => { [0, 0.4, 0.75].forEach(t => tone('sine', 1200, 600, t, 0.08, 0.2)); return 1.1; },
  buzz: () => { tone('sawtooth', 210, 240, 0, 1, 0.05); return 1.1; },
  ribbit: () => { [0, 0.18, 0.6, 0.78].forEach(t => tone('square', 180, 120, t, 0.12, 0.1)); return 1.1; },
  stream: () => { noise(0, 1.4, 2500, 0.2, 0.5, 2000, 0.3); [0.2, 0.6, 1].forEach(t => tone('sine', 900, 1400, t, 0.06, 0.08)); return 1.5; },
  music: () => { notes([392, 440, 494, 587, 494, 440, 392], 0.18, 0.3, 0.07, 'sawtooth'); return 1.5; },
  wind: () => { noise(0, 1.6, 400, 0.4, 1.5, 1200, 0.6); return 1.7; },
  knock: () => { at(3, 0.25, t => { noise(t, 0.06, 800, 0.4, 2); tone('triangle', 180, 120, t, 0.08, 0.4); }); return 0.9; },
  flutter: () => { at(8, 0.08, t => noise(t, 0.05, 1500, 0.15, 2)); return 0.9; },
  saw: () => { at(3, 0.45, (t, i) => noise(t, 0.35, i % 2 ? 4000 : 2500, 0.25, 3, i % 2 ? 2500 : 4000, 0.15)); return 1.4; },
  coins: () => { at(12, 0.06, t => tone('triangle', 2000 + Math.random() * 2000, 2500, t, 0.15, 0.08)); return 1.2; },
  boom: () => { tone('sine', 150, 40, 0, 0.6, 0.5); noise(0, 0.5, 200, 0.4, 0.5); return 0.9; },
  meow: () => { tone('triangle', 500, 900, 0, 0.25, 0.2); tone('triangle', 900, 450, 0.22, 0.4, 0.2); return 0.8; },
  scurry: () => { at(10, 0.07, t => tone('sine', 900, 700, t, 0.03, 0.15)); return 0.9; },
  hammer: () => { at(4, 0.3, (t, i) => { tone('triangle', i % 2 ? 700 : 500, 300, t, 0.08, 0.3); noise(t, 0.05, 2000, 0.2, 2); }); return 1.3; },
  brick: () => { at(3, 0.45, t => { tone('sine', 250, 120, t, 0.12, 0.35); noise(t, 0.1, 600, 0.3, 1); }); return 1.3; },
  crash: () => { noise(0, 1, 500, 0.5, 0.3); [0, 0.15, 0.35].forEach(t => tone('sine', 120, 50, t, 0.3, 0.4)); return 1.3; },
  roar: () => { tone('sawtooth', 110, 70, 0, 1, 0.2); noise(0, 1, 300, 0.3, 1, 200, 0.1); return 1.2; },
  nibble: () => { at(10, 0.09, t => noise(t, 0.03, 3000, 0.2, 3)); return 1; },
  snap: () => { noise(0, 0.08, 2500, 0.5, 1); tone('triangle', 800, 200, 0, 0.1, 0.3); return 0.6; },
  warm: () => { notes([523, 659, 784, 1047], 0.15, 1, 0.08); return 1.4; },
  tada: () => { notes([392, 523], 0.12, 0.2, 0.2, 'triangle'); [659, 784, 1047].forEach(f => tone('triangle', f, f, 0.3, 1, 0.12)); return 1.4; },
};

const bufs = new Map(); // 이름 → 받은 소리(Promise, 못 받으면 null 이고 다음에 다시 받음)
export function preloadSfx(name) {
  if (!FILES.has(name)) return Promise.resolve(null);
  if (!bufs.has(name)) bufs.set(name, fetch(`audio/fx/${name}.mp3`)
    .then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status))
    .then(b => ac().decodeAudioData(b))
    .catch(() => { bufs.delete(name); return null; }));
  return bufs.get(name);
}
// 반짝(색칠·따라 쓰기·스티커)은 연달아 나서 처음 손이 닿을 때 미리 받음
addEventListener('pointerdown', () => preloadSfx('sparkle'), { once: true });

const waiting = new Set();
export function stopSfx() {
  if (bus) { bus.disconnect(); bus = null; }
  waiting.forEach(end => end());
}

export function sfx(name) {
  return new Promise(resolve => {
    let over = false, timer = 0, slow = 0;
    const end = () => { if (over) return; over = true; clearTimeout(timer); clearTimeout(slow); waiting.delete(end); resolve(); };
    waiting.add(end);
    const byCode = () => {
      if (over) return;
      let len = 0;
      try { len = FX[name]?.() ?? 0; } catch { len = 0; } // 소리를 못 내는 기기면 그냥 넘어감
      timer = setTimeout(end, len * 1000);
    };
    if (!FILES.has(name)) return byCode();
    let late = false;
    slow = setTimeout(() => { late = true; byCode(); }, 500); // 0.5초 안에 못 받으면 이번엔 코드 소리 (받기는 계속)
    preloadSfx(name).then(buf => {
      if (late || over) return;
      clearTimeout(slow);
      if (!buf) return byCode();
      try {
        const s = ac().createBufferSource();
        s.buffer = buf; s.connect(out()); s.onended = end; s.start();
        timer = setTimeout(end, buf.duration * 1000 + 500); // 끝 신호가 안 와도 넘어감
      } catch { byCode(); }
    });
  });
}

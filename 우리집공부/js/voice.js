// 부모: 이 기기에서 소리가 나는 읽기 방법 찾기·고르기 (기기에 저장, 아이 계정으로 바꿔도 그대로)
// 기기·브라우저마다 되는 방법이 달라서 직접 눌러 보고 고름
import { $app, esc, toast, route, go } from './db.js';
import { utter, loadVoices } from './play-gen.js';

const SAMPLE = { ko: '안녕! 사과 어디 있지?', en: 'Apple! Where is the apple?' };

route('voice', () => {
  const s = window.speechSynthesis;
  const vs = s ? loadVoices() : [];
  const opts = lang => [
    ['auto', '자동 (처음 설정)'],
    ['plain', '아무 설정 없이 (기기 기본)'],
    ['lang', `언어만 (${lang === 'ko' ? '한국어' : '영어'})`],
    ...vs.filter(v => v.lang.toLowerCase().startsWith(lang))
      .map(v => [`voice:${v.name}`, `${v.name} ${v.localService ? '' : '(인터넷)'}`]),
  ];
  const block = lang => `
    <div class="card">
      <b>${lang === 'ko' ? '한국어' : '영어'} 읽기 방법</b>
      <p class="muted small">하나씩 눌러 보고, 소리가 잘 나는 것에서 "이걸로 쓰기"를 누르세요.</p>
      ${opts(lang).map(([k, t]) => `<div class="row">
        <button class="btn ghost small" data-try="${esc(k)}" data-l="${lang}">▶ ${esc(t)}</button>
        <button class="btn small" data-use="${esc(k)}" data-l="${lang}" ${cur(lang) === k ? 'disabled' : ''}>${cur(lang) === k ? '쓰는 중' : '이걸로 쓰기'}</button>
      </div>`).join('')}
    </div>`;
  $app().innerHTML = `
    <header class="top">
      <button class="btn ghost small" id="back">⬅️ 설정</button>
      <b>🔊 목소리 시험</b>
    </header>
    ${s ? '' : '<p class="card">이 브라우저는 읽어 주기를 못 해요. 크롬으로 열어 주세요.</p>'}
    <div class="card small">
      <div id="log"><b>결과</b>: 버튼을 눌러 보세요</div>
      <div class="muted">목소리 ${vs.length}개 · ${esc(navigator.userAgent.match(/(SamsungBrowser|Chrome|Firefox|Edg)\/[\d.]+/)?.[0] || '')}</div>
      <p class="muted">소리가 하나도 안 나면: 볼륨 버튼으로 <b>미디어 소리</b>를 키우고, 무음·방해 금지가 꺼져 있는지 봐 주세요.</p>
    </div>
    ${block('ko')}${block('en')}`;

  document.getElementById('back').onclick = () => go('parent');
  const log = t => { const l = document.getElementById('log'); if (l) l.innerHTML = '<b>결과</b>: ' + esc(t); };
  $app().querySelectorAll('[data-try]').forEach(b => b.onclick = () => {
    if (!s) return;
    const lang = b.dataset.l, how = b.dataset.try === 'auto' ? null : b.dataset.try;
    s.cancel();
    const u = utter(SAMPLE[lang], lang === 'ko' ? 'ko-KR' : 'en-US', how);
    const t0 = Date.now();
    log('읽는 중…');
    u.onstart = () => log('소리 시작 ✅ (안 들리면 볼륨 확인)');
    u.onend = () => log(`끝 (${((Date.now() - t0) / 1000).toFixed(1)}초)`);
    u.onerror = e => log('실패 ❌ ' + (e.error || ''));
    s.speak(u); // 누른 순간에 바로 (기기에 따라 필요)
    setTimeout(() => { if (document.getElementById('log')?.textContent.includes('읽는 중')) log('3초 동안 반응 없음 ❌'); }, 3000);
  });
  $app().querySelectorAll('[data-use]').forEach(b => b.onclick = () => {
    const key = 'tts_' + b.dataset.l;
    if (b.dataset.use === 'auto') localStorage.removeItem(key); else localStorage.setItem(key, b.dataset.use);
    toast('이 기기에 저장했어요');
    go('voice');
  });
});

const cur = lang => localStorage.getItem('tts_' + lang) || 'auto';

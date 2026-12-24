// 부모 ⚙️ 설정 탭: 항목마다 접기(제목만 보이게). 기본 별, 테마, 일본어, 셋째 놀이 학습·목소리, 백업, 로그아웃
import { sb, me, esc, check, toast } from './db.js';
import { logout, themeOf, preview } from './app.js';
import { who } from './face.js';
import { drawPush } from './push.js';

const THEMES = { block: '⛏️ 블록 세상', racing: '🏁 레이싱', ping: '💖 하트 요정', plain: '기본' };
const box = (img, ico, title, body) => `<details class="card set"><summary data-img="${img}"><i class="ico">${ico}</i> <b>${title}</b></summary>${body}</details>`;

export function drawSet(el, ctx) {
  const { kids, fam } = ctx;
  el.innerHTML = `
    ${box('star', '⭐', '승인할 때 기본 별', `<div class="row"><span>별 개수</span>
      <input type="number" id="star" min="0" value="${fam.star_per_task ?? 1}" style="width:90px"></div>`)}
    ${box('theme', '🎨', '아이 화면 테마', `${kids.map(k => `<div class="row"><span>${who(k, kids)}</span>
        <select data-th="${k.id}" style="width:auto">${Object.entries(THEMES).map(([v, t]) =>
          `<option value="${v}" ${themeOf(k) === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
        <button class="btn ghost small" data-pv="${k.id}" aria-label="미리보기">👀</button></div>`).join('')}
      <p class="muted small">👀 를 누르면 그 아이 화면을 여기서 볼 수 있어요. 아이 기기에서는 앱을 다시 열면 바뀌어요.</p>`)}
    ${box('jp', '🇯🇵', '일본어 회화 놀이', `${kids.map(k => `<label class="row"><span>${who(k, kids)}</span>
        <input type="checkbox" data-jp="${k.id}" ${k.jp_enabled ? 'checked' : ''}></label>`).join('')}
      <p class="muted small">켜면 아이 홈에 🇯🇵 버튼과 "오늘의 일본어" 할 일이 생겨요. 다 하면 승인함으로 와요. 따라 말하기 녹음은 아이 기기 안에만 있고 어디에도 올라가지 않아요.</p>`)}
    ${kids.filter(k => k.level_type === 'KINDER').map(k => box('play', '🎈', `${esc(k.nickname)} 놀이 학습`, `
        <div class="row"><span>하루 문제 수</span>
          <input type="number" min="1" max="50" data-pd="${k.id}" value="${k.play_daily ?? 10}" style="width:90px"></div>
        <div class="row"><span>난이도</span>
          <select data-pl="${k.id}" style="width:auto">${['쉬움', '보통', '어려움'].map((t, i) =>
            `<option value="${i + 1}" ${(k.play_level ?? 1) === i + 1 ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <p class="muted small">쉬움: 듣고 그림 찾기·5까지 세기 / 보통: 첫 글자 찾기·10까지 세기·다음 그림 찾기 /
          어려움: 낱말 읽기·덧셈. 아이 기기에서 앱을 다시 열면 적용돼요. 목표를 채운 뒤에도 아이는 계속 더 할 수 있어요.</p>`)).join('')}
    ${box('voice', '🔊', '이 기기 목소리', `<p class="muted small">놀이 학습 문제를 읽어 주는 목소리를 이 기기에서 시험하고 골라요.</p>
      <button class="btn ghost" data-go="voice">목소리 시험·고르기</button>`)}
    ${box('bell', '🔔', '이 기기 알림', `<div id="push"></div><p class="muted small">저녁 9시 오늘 정리, 집안일 했어요가 오면 알려 줘요. 기기마다 따로 켜요.</p>`)}
    ${box('backup', '💾', '백업', `<p class="muted small">가족 기록을 파일로 내보내거나 다시 넣어요.</p>
      <button class="btn ghost" data-go="backup">백업 화면 열기</button>`)}
    <button class="btn ghost big" id="out" data-img="door"><i class="ico">🚪</i> 로그아웃</button>`;

  const $ = s => el.querySelectorAll(s);
  drawPush(el.querySelector('#push'));
  document.getElementById('out').onclick = () => { if (confirm('로그아웃할까요?')) { ctx.stop(); logout(); } };
  $('[data-go]').forEach(b => b.onclick = () => ctx.leave(b.dataset.go));
  document.getElementById('star').onchange = async e => {
    const v = Math.max(0, parseInt(e.target.value) || 0);
    await sb.from('families').update({ star_per_task: v }).eq('id', me.profile.family_id).then(check);
    fam.star_per_task = v;
    toast(`기본 별을 ${v}개로 바꿨어요`);
  };
  const setPlay = async (id, col, v) => {
    await sb.from('profiles').update({ [col]: v }).eq('id', id).then(check);
    toast('놀이 학습 설정을 바꿨어요');
  };
  $('[data-pd]').forEach(i => i.onchange = () => setPlay(i.dataset.pd, 'play_daily', Math.min(50, Math.max(1, parseInt(i.value) || 10))));
  $('[data-pl]').forEach(i => i.onchange = () => setPlay(i.dataset.pl, 'play_level', +i.value));
  $('[data-jp]').forEach(i => i.onchange = async () => {
    await sb.from('profiles').update({ jp_enabled: i.checked }).eq('id', i.dataset.jp).then(check);
    toast(i.checked ? '일본어를 켰어요. 아이 기기에서 앱을 다시 열면 보여요' : '일본어를 껐어요');
  });
  $('[data-th]').forEach(i => i.onchange = async () => {
    await sb.from('profiles').update({ theme: i.value }).eq('id', i.dataset.th).then(check);
    kids.find(k => k.id === i.dataset.th).theme = i.value;
    toast('테마를 바꿨어요');
  });
  $('[data-pv]').forEach(b => b.onclick = () => { ctx.stop(); preview(kids.find(k => k.id === b.dataset.pv)); });
}

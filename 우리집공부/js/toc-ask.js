// 목차를 사진에서 옮기는 도움 (앱 안 AI 없이): ① Claude 앱에 목차 사진 + 부탁 글 → 받은 목록 붙여넣기 ② 간단한 목차는 렌즈 글자 복사
// 교재 등록(workbook.js)·✏️ 고치기(parent-edit.js) 같이 씀
import { toast } from './db.js';
import { tocTotal } from './plan.js';

const ASK = `첨부한 사진은 아이 문제집(교재)의 목차예요. 사진이 여러 장이면 순서대로 이어서 하나의 목차로 정리해 주세요.

규칙
- 한 줄에 공부 단위 하나: 번호 | 제목 | 시작 쪽
  예) 1강 | 분수의 덧셈 | 12
      3주 2일차 | 큰 수 비교하기 | 48
      5단원 | 날씨와 우리 생활 | 102
- 책에 적힌 순서 그대로 (두 단·표 모양이면 책을 읽는 순서대로)
- 큰 단원 아래 작은 차시가 있으면 작은 차시만 한 줄씩, 제목 앞에 큰 단원 이름을 짧게 붙이기
  예) 2단원 | 곱셈 - 올림이 있는 곱셈 | 30
- 시작 쪽이 안 보이면 마지막 칸을 비우기: 4강 | 소수의 뺄셈 |
- 머리말·차례·정답·부록·평가·광고 같은 줄은 빼기
- 설명이나 인사 없이 목록만, 맨 위 줄에 "총 쪽수: ○○" (모르면 빼기)`;

export const PHOTO_HELP = `<div class="ask"><button type="button" class="btn ghost small askc">📋 Claude에 부탁할 글 복사</button>
  <textarea class="askt" rows="6" readonly hidden></textarea></div>
  <details class="note small"><summary>📷 사진으로 목차 넣기</summary>
  <p><b>Claude 앱으로 (추천)</b></p>
  <ol><li>위 <b>📋 Claude에 부탁할 글 복사</b> 누르기</li>
  <li>Claude 앱에서 목차 사진을 찍거나 고르고(여러 장 가능), 입력 칸에 <b>붙여넣기</b> → 보내기</li>
  <li>받은 목록을 길게 눌러 <b>복사</b> → 여기 칸에 <b>붙여넣기</b> → 표에서 틀린 줄만 고치기</li></ol>
  <p><b>간단한 목차만:</b> 카메라 노란 <b>T</b> 버튼이나 구글 렌즈 <b>텍스트</b> → 모두 선택·복사 → 붙여넣기</p></details>`;

// 부탁 글 복사 (복사가 막힌 기기는 글을 보여 줘서 직접 고르게)
document.addEventListener('click', async e => {
  const b = e.target.closest('.askc');
  if (!b) return;
  const t = b.parentElement.querySelector('.askt');
  try {
    await navigator.clipboard.writeText(ASK);
    toast('복사했어요. Claude 앱에 목차 사진과 함께 붙여 넣으세요');
  } catch {
    t.value = ASK; t.hidden = false; t.select();
    toast('아래 글을 길게 눌러 모두 선택 → 복사해 주세요');
  }
});

// 붙여 넣은 글의 "총 쪽수: 220" → 총 쪽수 칸 (이미 적혀 있으면 덮어쓰지 않고 알려 줌)
export function fillTotal(text, input) {
  const n = tocTotal(text);
  if (!n || +input.value === n) return;
  if (input.value) return toast(`총 쪽수 칸은 그대로 뒀어요 (목차에는 ${n}쪽)`);
  input.value = n;
  toast(`총 쪽수 ${n}쪽을 넣었어요`);
}

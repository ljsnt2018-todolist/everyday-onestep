// 목차를 사진에서 옮기는 도움 (앱 안 AI 없이): ① Claude 앱에 목차 사진 + 부탁 글 → 받은 목록 붙여넣기 ② 간단한 목차는 렌즈 글자 복사
// 교재 등록(workbook.js)·✏️ 고치기(parent-edit.js) 같이 씀
import { toast } from './db.js';
import { tocTotal } from './plan.js';
import { ASK } from './toc-prompt.js';
import { PHOTO_BTN } from './toc-photo.js';

export const PHOTO_HELP = `${PHOTO_BTN}<div class="ask"><button type="button" class="btn ghost small askc">📋 Claude에 부탁할 글 복사</button>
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

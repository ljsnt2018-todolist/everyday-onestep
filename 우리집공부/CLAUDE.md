# 우리집 공부 앱 - Claude Code 작업 안내

이 폴더는 집에서 쓰는 아이 학습 관리 웹앱(PWA)이다. 사용자는 개발자가 아닌 부모다.
설명은 한국어로, 쉬운 말로, 어디서 무엇을 누르는지까지 구체적으로 한다.

## 원칙 (꼭 지킬 것)
- 유지비 0원. 유료 서비스·유료 API(앱 안 AI 포함) 추가 금지
- 빌드 도구·프레임워크 없이 HTML + 바닐라 JS(ES 모듈). npm 의존성 추가 금지
- 파일 하나 300줄 이하. 화면 하나 = 파일 하나
- 수정할 때 필요한 파일만 읽고 고친다 (토큰 절약)
- 바꾸기 쉬운 값(복습 주기, 별 기준, 보상)은 코드가 아니라 부모 설정 화면/DB에서
- 비밀번호·실명 저장 금지(별명만), 강의 사이트 비밀번호 저장 안 함
- 아이 계정은 표를 직접 못 바꿈 → SQL 함수(start_task, submit_task)로만
- 승인·별·일정 변경은 부모만 (approve_task, reject_task, spend_points, push_all_tomorrow)
- 날짜는 항상 한국 시간 (db.js today(), SQL kst_today())
- SQL 을 바꾸면 사용자가 Supabase SQL Editor 에서 실행할 "추가분 SQL"만 따로 준다 (schema.sql 재실행 금지)

## 데이터 지키기 (꼭 지킬 것, 2026-12-14 사용자 요청)
- 가족이 넣은 기록은 모두 Supabase DB 에 있음. 코드 배포(push)는 DB 를 건드리지 않음
- 추가분 SQL 은 여러 번 실행해도 안전하게: if not exists, drop policy if exists, 기본값은 "비어 있을 때만" 넣기. 가족 데이터 delete·update 금지
- schema.sql, setup_family.sql 은 다시 실행 금지 (표가 새로 생기거나 가족이 둘이 됨)
- 새 표를 만들면 js/backup.js 의 ALL(내보내기)에 꼭 추가
- 기기에만 저장(localStorage, 같은 사이트 주소일 때만 남음): 놀이 진도, 색칠 그림, 동화책 ⭐, 타이머 진행, 목소리 고른 것. 사이트 주소를 바꾸면 사라짐
- 코드 안의 내용(동화책 글, 놀이 단어, 그림·녹음 파일)은 코드를 고치면 바뀌는 것이 정상

- 화면: 이 폴더 → Cloudflare Workers 정적 배포. **GitHub main 에 push 하면 자동 배포(약 40초)**. 손으로 업로드하지 않음
  - https://lively-disk-4a82.lhs1945.workers.dev
  - 저장소: github.com/ljsnt2018-todolist/everyday-onestep (비공개). 설정: 상위 폴더 wrangler.jsonc
  - 이 폴더의 .assetsignore 로 CLAUDE.md, *.sql 은 사이트에 안 올라감
  - 배포 확인: index.html 의 app-version 값을 바꿔 push → 사이트 소스에 보이는지
- 데이터·로그인·사진·실시간: Supabase 무료, 서울
  - https://caabergumpihhzkpeiww.supabase.co (공개 키는 js/db.js, service_role 키는 절대 사용·요청 금지)
  - 신규 가입 꺼짐. 계정은 Supabase Authentication > Users 에서 부모가 직접 생성
- 백업(예정): 클라우드 가상 PC(윈도우, 24시간, 작업 스케줄러)가 매일 백업·알림·일시정지 방지
  - 집 시놀로지 DS218+ 는 가상 PC 에서 백업 파일을 "가져오기만". 집 사진·서류가 있으므로 외부 공개 절대 금지
  - 백업 보관: 최근 7일 매일, 4주 매주, 12개월 매달
  - 인증 사진 보관 옵션: 승인된 사진만 나스의 아이별명/연도/월 폴더로

## 가족
- 부모 2명 (권한 동일, 누가 승인했는지 기록)
- 첫째 지: 초6, 갤럭시 폰 / 둘째: 초4, 갤럭시 폰 / 셋째 소: 유치원 만5세, 한글 거의 못 읽음, 갤럭시 탭(level_type=KINDER)
- 각자 자기 기기에 자기 계정 로그인 → 아이 기기에선 부모 기능 없음 (부모 PIN 불필요)

## 파일
| 파일 | 역할 |
|---|---|
| index.html, manifest.json | 앱 틀, 홈 화면 추가용 |
| css/style.css | 디자인 (KINDER 는 글씨·버튼 크게) |
| js/db.js | Supabase 연결, 공통 도구(today, esc, toast, check, route/go) |
| js/app.js | 로그인, 부모/아이 분기, daily_rollover 호출, 오류 화면 |
| js/today.js | 아이: 오늘의 학습, 밀린 학습(이월 상한) |
| js/timer.js | 아이: 집중 타이머(시작 시각 기준, 앱 벗어난 시간 제외), 제출 |
| js/parent.js | 부모 홈: 아이별 오늘 현황, 승인 대기함(실시간), 내일로 밀기, 쉬는 날, 기본 별 설정 |
| js/workbook.js | 부모: 교재 등록·목차 붙여넣기·일정 자동 생성(planDates), 교재 지우기 |
| js/activity.js | 부모: 집안 활동(HOME_ACTIVITY) 등록·그만하기 |
| js/backup.js | 부모: JSON 내보내기 / 가져오기(과목·교재·일정·쉬는 날만 upsert) |
| js/play-gen.js | 셋째 놀이 학습 문제 재료(WORDS)·문제 생성(한글·숫자·영어·생각, 난이도 1~3)·읽어 주기 |
| js/play.js | 셋째: 놀이 고르기·문제 풀기. 하루 목표(play_daily) 채우면 KINDER_PLAY 제출, 그 뒤 무제한 |
| js/color.js | 셋째: 색칠 놀이(SVG 칸 채우기, 기기 저장)·자유 그리기(canvas) |
| js/color-img.js | 셋째: 그림 파일 색칠(img/color/tp01~24.png, 누르면 칸 채우기·되돌리기·기기 저장). 그림 늘리면 COUNT 수정 |
| js/voice.js | 부모: 기기별 읽기 방법 시험·고르기(localStorage tts_ko·tts_en, play-gen.js say 가 따름). 부모 설정 셋째 카드의 버튼 |
| js/sfx.js | 동화책 효과음(Web Audio 로 직접 만듦, 파일 없음). books.js 의 ['fx', 이름] |
| js/book.js, js/books.js | 셋째: 그림 동화책(책장·쪽 넘기기·문장마다 읽기·다 읽으면 ⭐ 기기 저장). 내용은 books.js, 그림은 img/book/<id>/1.jpg… (없으면 이모지). 그림 설명은 ../../동화책 제작/그림설명.md |
| js/money.js | 아이: 내 용돈(남은 돈·목표·집안일 했어요 report_chore·기입장). 홈의 💰 버튼은 profiles.money_enabled 일 때만 |
| js/money-parent.js | 부모: 용돈 관리(집안일 승인 review_chore, 아이별 설정, 쓴 돈/더 주기 money_record, 기록 지우기 money_delete, 집안일 목록) |
| update_security.sql | 추가분: 로그인 안 한 사람(anon)의 함수 실행·표 접근 막기 (데이터 안 바꿈) |
| update_money.sql | 추가분: 용돈(chores, chore_logs, money_ledger, 함수 5개). 원래 claude.ai 채팅에서 만든 money.sql 을 여러 번 실행해도 되게 고침. app.js 가 시작 때 pay_due_allowances() 부름 |
| img/color/ | 부모가 준 티니핑풍 선 그림 24장 (6장을 4칸씩 잘라 흑백 정리) |
| css/themes.css | 아이별 테마: block(블록 세상)·racing(레이싱)·ping(하트 요정). 실제 캐릭터·로고는 저작권 때문에 안 씀, 느낌만 직접 그림 |
| img/theme/<block·racing·ping>/ | 가족이 직접 넣는 그림: bg.jpg(배경), mascot.png(오른쪽 아래), PNG 아이콘 avatar·play·color·start·party·hangul·number·english·think·mix·subj-(kor·math·eng·sci·soc·art·etc, today.js SUBJ 가 과목 이름으로 고름) (app.js IMG_SLOTS, data-img 자리의 이모지 대신). 없으면 무늬만. Claude 는 캐릭터 그림을 그리거나 받아 오지 않음 |
| update_theme.sql | 추가분: profiles.theme (비우면 나이로 자동: 유치원 ping, 6학년+ block, 그 외 racing) |
| update_play.sql | 추가분: profiles.play_daily·play_level, ensure_play_task() (매일 놀이 할 일 생성) |
| ../../자료/ | 첫째·둘째 교재 목차(목차/)와 문제집 사진. 앱 기록(git) 밖, 어디에도 안 올림 |
| schema.sql | 전체 DB (표, RLS, 함수, 사진 보관함 proofs, 실시간, grant). 이미 실행됨 |
| setup_family.sql | 가족·계정 연결. 이미 실행됨 |
| update_parent.sql | 추가분: families.star_per_task, push_from_day(). 사용자가 실행해야 함 |

## 진행 상황
- [x] DB 설치, 가족 5명 연결, 권한(grant) 문제 해결
- [x] 아이 화면: 로그인 → 오늘의 학습 → 타이머 → 제출 (실제 동작 확인)
- [x] 1단계 부모 화면 코드 작성 (2026-12-13): 승인 대기함(실시간), 교재 등록·일정 자동 생성, 내일로 밀기, 쉬는 날, 백업 JSON, 집안 활동
  - [x] 사이트에 배포됨 (자동 배포)
  - [x] update_parent.sql 적용됨(화면 정상, 2026-12-14 확인). [ ] 부모 계정으로 부모 계정으로 실제 동작 확인 (아직 실제 로그인 테스트 안 함)
- [x] 교재 목차 정리 (2026-12-13): 자료/목차/첫째.txt(7권), 자료/목차/둘째.txt(5권)
  - [ ] 둘째 수학책 목차 (사용자가 사진 추가 예정), 둘째 국어 1단원 2차 제목·6단원 확인 (사용자가 알려 줄 예정)
- [x] 셋째 놀이 학습·색칠 놀이 코드 (2026-12-13, 2단계에서 앞당김). 실제 기기 확인 전
- [x] 아이별 테마(블록 세상·레이싱·하트 요정) + 가족이 만든 캐릭터 그림 3세트 + 티니핑풍 색칠 그림 24장 (2026-12-13). 실제 기기 확인 전
  - [x] 테마 컬럼 적용됨(부모 화면에서 테마 바꾸기 정상). 예전 이름 pixel 등은 앱이 무시하고 나이로 자동
  - [x] 음성: 문제 읽기에만 사용, 기기에서 언어별 목소리 직접 고름(play-gen.js pickVoice). 부모 설정에 "목소리 들어보기"
  - [x] 부모 설정 테마 👀 미리보기(app.js preview). 화면 맨 아래 버전 표시(index.html .ver, 배포 때 meta 와 함께 바꿈)
  - [x] update_play.sql 적용됨(놀이 학습 정상, 2026-12-14 확인)
  - [x] 놀이 문제에 읽는 말 글자로도 표시. 안드로이드 음성: 기기 안 목소리 우선, cancel 직후 지연, 1.8초 무음이면 기본 목소리로 재시도
  - [x] 셋째 탭(SM-T380) 무음 원인: 기기 TTS 기본 엔진이 삼성 TTS → Google 로 바꾸니 소리 남 (2026-12-14). 다른 기기도 무음이면 먼저 이것 확인
  - [x] 동화책 4권(금도끼 은도끼, 토끼와 거북이, 소소의 무지개 소풍, 개미와 베짱이) 2026-12-14. [ ] 부모가 내용 확인
  - [x] 동화책 6권 글 추가(흥부와 놀부, 시골 쥐와 서울 쥐, 아기 돼지 삼 형제, 사자와 생쥐, 해님과 바람, 소소의 치카치카) 2026-12-14. [ ] 부모 확인. 그림 45장 완료(heungbu·mouse·pigs·lion·sun), brush 는 1쪽만 만들어 둠(앱 폴더엔 아직 없음, 그림 없으면 이모지로 보임). 음성: brush 빼고 역할 버전 완료
  - [x] 그림 4권 36장 모두 완료 (2026-12-14). 1024px JPG, 쪽당 약 0.2MB, 합계 8.4MB
    - 만드는 법(새 책): Claude Code 의 flow MCP(C:\Users\lhs19\flow-mcp, 구글 Flow 를 전용 크롬으로 조작, 그림은 크레딧 0). 1쪽 먼저, 2쪽부터 1쪽 그림을 참고로 붙여 캐릭터 맞춤. PNG 2048px → 1024px JPG 로 줄여 넣기
    - 예전 방법 agy(`(동화책 제작 폴더에서) node 그림만들기.mjs`)는 하루 그림 한도가 작아 예비용
  - [ ] 셋째 탭에서 동화책 그림 확인
  - [x] 동화책 녹음 재생(book.js): audio/book/<id>/<쪽>.mp3 있으면 재생(글자 수 비율로 문장 색칠), 없거나 실패하면 기기 목소리. 녹음: race 1~4(쪽 하나 파일). 새 방식은 voicebox `(동화책 제작 폴더에서) node 음성만들기-voicebox.mjs <id>`
  - [x] 역할·효과음 (2026-12-14): books.js 쪽에 s(역할·효과음 조각), 녹음은 조각마다 <쪽>-<조각>.mp3, 효과음은 js/sfx.js 가 직접 만듦(파일 없음). 그림 있는 9권 완성(brush 는 그림·녹음 아직). [ ] 셋째 탭에서 소리 확인
  - [x] 조각·문장 사이 쉬기 (2026-12-15, book.js GAP): 같은 역할 0.5초, 역할 바뀌면 0.8초, 효과음 앞뒤는 안 쉼, 기기 목소리도 0.5초. 쪽을 넘기면 예약 취소
- [x] 용돈 화면 (2026-12-14): 아이 💰 내 용돈, 부모 💰 용돈 관리. 용돈 SQL 적용됨(다른 채팅의 money.sql, 화면 정상 2026-12-14 확인)
- [x] 검수 (2026-12-14): 아이 순서 db.js byOrder(초등 학년순, 유치원 맨 뒤), 백업에 용돈 표 추가. [x] update_security.sql 실행됨
  - 검수 제안(아직 안 함): 셋째 하루 화면 시간 상한(부모 설정), 별은 칭찬 말과 함께·노력 기준, 최소 학습 시간은 화면에서만 검사(아이가 우회 가능, 부모 승인으로 보완)
- [ ] 2단계: 사진 인증(비공개 proofs, GPS 제거·축소, 승인 시 삭제, 미승인 7일 뒤 삭제), 보상 상점, 셋째 놀이 학습 모드
  - [x] 놀이 학습 고침 (2026-12-15, 배포 전): 녹음 우선(audio/play/ko·en/<영어단어>.mp3, say/wrong1~2·right1~3, 없으면 기기 목소리), 틀림 ✗·흔들림, 맞음 반짝, 최근 10문제 정답 단어 안 냄, 글자 답은 한 번 누르면 읽기·두 번 고르기, 그림 카드 img/word/<영어단어>.png, 생각 다른 것 찾기 1·2·3단계. (2026-12-15 마무리) 문제 낱말 녹음은 두 번(0.7초 쉬고), 뒷말·숫자·칭찬도 say/ 녹음 이어 틀기(미리 받아 둠), "다시 해 볼까?" 중에도 바로 누르기, 뒤집기 대상에서 동그라미 색깔·눈 등 뺌. 미리보기(가로 800)에서 녹음 이어짐·틀린 뒤 바로 정답·칭찬 뒤 다음 문제·그림 카드·2단계 효과 확인. [ ] 셋째 탭 확인
  - 놀이 학습: 기본은 완료. 더 할 것: 그림·단어 늘리기, 색칠 그림 추가, 스티커 모으기 등
- [ ] 3단계: 간격 반복 복습 퀴즈, 단원 이해도, 방학 모드
- [ ] 4단계: 과목 특화(수학 공식 카드, 영어 문장, 한자, 제2외국어), 하루 최대 2회 알림(가상 PC 발송)
- [ ] 백업·알림 스크립트(가상 PC), 나스 가져오기 설정 안내

## 목차 등록 방식
앱 안에서 AI 를 쓰지 않는다. 부모가 문제집 목차 사진을 Claude 에 주면 "1강 | 분수의 덧셈" 형식 목록으로 정리해 주고,
부모가 교재 등록 화면의 "목차 붙여넣기" 칸에 넣는다.

## 버전 기록 (git)
- 저장소 위치: 앱 제작 폴더 (이 폴더의 한 단계 위, 2026-12-15 클로드 프로젝트\우리집공부\앱 제작 으로 옮김. 공통 규칙은 ../../CLAUDE.md), 기본 가지 main. 2026-12-13 시작
- 작업 하나 끝날 때마다 커밋한다 (사용자에게 묻고). 되돌리기 요청은 git 기록으로 처리
- .gitignore 로 백업 JSON(아이 기록)·비밀 값은 제외. 실제 이메일·비밀번호는 파일에 넣지 않는다
- ① git (완료) → ② GitHub + Cloudflare 자동 배포 (완료, 2026-12-13 확인)
  → ③ 다음: 구글 Apps Script 자동 백업 → 구글 드라이브 → 나스 Cloud Sync(내려받기만), 보기 전용 백업 계정
- GitHub·Cloudflare·구글 계정 모두 2단계 인증 권장

## 작업 끝날 때마다
1. 바뀐 파일 목록과, 사용자가 할 일(Supabase 에 실행할 SQL, Cloudflare 새 배포)을 단계별로 안내
2. 이 파일의 "진행 상황"을 갱신
3. 커밋 (git)

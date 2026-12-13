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

## 구성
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
| schema.sql | 전체 DB (표, RLS, 함수, 사진 보관함 proofs, 실시간, grant). 이미 실행됨 |
| setup_family.sql | 가족·계정 연결. 이미 실행됨 |
| update_parent.sql | 추가분: families.star_per_task, push_from_day(). 사용자가 실행해야 함 |

## 진행 상황
- [x] DB 설치, 가족 5명 연결, 권한(grant) 문제 해결
- [x] 아이 화면: 로그인 → 오늘의 학습 → 타이머 → 제출 (실제 동작 확인)
- [x] 1단계 부모 화면 코드 작성 (2026-12-13): 승인 대기함(실시간), 교재 등록·일정 자동 생성, 내일로 밀기, 쉬는 날, 백업 JSON, 집안 활동
  - [x] 사이트에 배포됨 (자동 배포)
  - [ ] **다음: 사용자 확인** — update_parent.sql 실행, 부모 계정으로 실제 동작 확인 (아직 실제 로그인 테스트 안 함)
- [ ] 2단계: 사진 인증(비공개 proofs, GPS 제거·축소, 승인 시 삭제, 미승인 7일 뒤 삭제), 보상 상점, 셋째 놀이 학습 모드
  - 놀이 학습: 큰 그림 버튼, 음성 읽기(브라우저 speechSynthesis), 한글·수·영어·생각하기, 문제는 데이터 파일, 이모지 그림
- [ ] 3단계: 간격 반복 복습 퀴즈, 단원 이해도, 방학 모드
- [ ] 4단계: 과목 특화(수학 공식 카드, 영어 문장, 한자, 제2외국어), 하루 최대 2회 알림(가상 PC 발송)
- [ ] 백업·알림 스크립트(가상 PC), 나스 가져오기 설정 안내

## 목차 등록 방식
앱 안에서 AI 를 쓰지 않는다. 부모가 문제집 목차 사진을 Claude 에 주면 "1강 | 분수의 덧셈" 형식 목록으로 정리해 주고,
부모가 교재 등록 화면의 "목차 붙여넣기" 칸에 넣는다.

## 버전 기록 (git)
- 저장소 위치: 우리집공부_코드용 폴더 (이 폴더의 한 단계 위), 기본 가지 main. 2026-12-13 시작
- 작업 하나 끝날 때마다 커밋한다 (사용자에게 묻고). 되돌리기 요청은 git 기록으로 처리
- .gitignore 로 백업 JSON(아이 기록)·비밀 값은 제외. 실제 이메일·비밀번호는 파일에 넣지 않는다
- ① git (완료) → ② GitHub + Cloudflare 자동 배포 (완료, 2026-12-13 확인)
  → ③ 다음: 구글 Apps Script 자동 백업 → 구글 드라이브 → 나스 Cloud Sync(내려받기만), 보기 전용 백업 계정
- GitHub·Cloudflare·구글 계정 모두 2단계 인증 권장

## 작업 끝날 때마다
1. 바뀐 파일 목록과, 사용자가 할 일(Supabase 에 실행할 SQL, Cloudflare 새 배포)을 단계별로 안내
2. 이 파일의 "진행 상황"을 갱신
3. 커밋 (git)

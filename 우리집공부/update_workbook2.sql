-- =====================================================================
-- update_workbook2.sql - 교재 위치 바꾸기·쪽수·끝낼 날 일정 추가분 (2026-12-18)
-- Supabase > SQL Editor 에 붙여넣고 Run. 여러 번 실행해도 괜찮습니다.
-- 열(칸)만 더합니다. 가족 기록은 지우거나 바꾸지 않습니다. 권한(RLS)은 원래 규칙 그대로.
-- =====================================================================

-- 교재: 끝낼 날·총 쪽수·공부 요일(0=일~6=토)·하루 회차·목차(다시 짤 때 회차 이름·시작 쪽) — 모두 선택
alter table workbooks add column if not exists end_date    date;
alter table workbooks add column if not exists total_pages int;
alter table workbooks add column if not exists study_days  int[];
alter table workbooks add column if not exists per_day     int;
alter table workbooks add column if not exists toc         jsonb;

-- 할 일: 그날 할 쪽 (선택)
alter table study_tasks add column if not exists page_from int;
alter table study_tasks add column if not exists page_to   int;

-- 앱이 새 칸을 바로 알게
notify pgrst, 'reload schema';

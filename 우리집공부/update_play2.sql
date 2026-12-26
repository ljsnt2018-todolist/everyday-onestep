-- =====================================================================
-- update_play2.sql - 셋째 놀이 학습: 과목별 단계 (2026-12-26)
-- Supabase > SQL Editor 에 붙여넣고 Run. 여러 번 실행해도 괜찮습니다.
-- 열 하나만 더함. 가족 데이터는 바꾸거나 지우지 않음 (비어 있는 {} 로 시작 → 모든 과목이 지금처럼 기본 난이도)
-- =====================================================================

-- 과목별 단계: {"number": 2, "clock": 1} 처럼. 없는 과목은 기본 난이도(play_level)를 따름
alter table profiles add column if not exists play_levels jsonb not null default '{}'::jsonb;

-- 끝. "Success. No rows returned" 가 나오면 정상입니다.

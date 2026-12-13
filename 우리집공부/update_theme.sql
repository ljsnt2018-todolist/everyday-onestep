-- =====================================================================
-- update_theme.sql - 아이별 화면 테마 추가분 (한 번만, 여러 번 실행해도 괜찮음)
-- Supabase > SQL Editor 에 붙여넣고 Run.
-- 비워 두면 나이로 자동: 유치원 = 하트 요정, 6학년 이상 = 블록 세상, 그 외 = 레이싱
-- =====================================================================
alter table profiles add column if not exists theme text
  check (theme in ('block', 'racing', 'ping', 'plain'));

-- 끝. "Success. No rows returned" 가 나오면 정상입니다.

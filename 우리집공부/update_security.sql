-- =====================================================================
-- update_security.sql - 로그인하지 않은 사람(anon)의 접근 막기 (여러 번 실행해도 괜찮음)
-- Supabase 는 기본으로 로그인 안 한 사람도 함수를 부를 수 있게 열어 둠.
-- 지금 함수들은 모두 "누가 로그인했는지" 확인해서 해는 없지만, 문을 아예 닫아 둡니다.
-- 데이터는 바꾸지 않습니다. 로그인한 가족은 지금처럼 그대로 씁니다.
-- =====================================================================

-- 함수: 로그인한 사람만
revoke execute on all functions in schema public from public, anon;
grant  execute on all functions in schema public to authenticated;
alter default privileges in schema public revoke execute on functions from public, anon;

-- 표: 로그인 안 한 사람은 아예 못 봄 (원래도 RLS 로 막혀 있지만 한 겹 더)
revoke all on all tables in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;

-- 끝. "Success. No rows returned" 가 나오면 정상

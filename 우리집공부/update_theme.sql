-- =====================================================================
-- update_theme.sql - 아이별 화면 테마 (한 번만, 여러 번 실행해도 괜찮음)
-- 예전에 들어 있던 테마 이름(pixel 등)을 지우고, 새 이름만 받게 고칩니다.
-- 비워 두면 나이로 자동: 유치원 ping, 6학년+ block, 그 외 racing
-- =====================================================================
alter table profiles add column if not exists theme text;

do $$
declare c text;
begin
  for c in select conname from pg_constraint
           where conrelid = 'profiles'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%theme%'
  loop
    execute format('alter table profiles drop constraint %I', c);
  end loop;
end $$;

update profiles set theme = null where theme is not null and theme not in ('block', 'racing', 'ping', 'plain');

alter table profiles add constraint profiles_theme_check
  check (theme in ('block', 'racing', 'ping', 'plain'));

-- 확인: 아이 3명의 theme 칸이 비어 있으면(NULL) 성공
select nickname, role, level_type, grade, theme from profiles order by role, grade desc;

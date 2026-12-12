-- =====================================================================
-- setup_family.sql - 가족과 계정 연결 (schema.sql 실행 후, 한 번만)
--
-- 먼저 Supabase > Authentication > Users > Add user > Create new user 로
-- 계정 5개를 만드세요. "Auto Confirm User" 를 체크합니다.
--   부모 2명: 실제 이메일
--   아이 3명: 아무 형식의 이메일 (예: kid1.jjbro@example.com)
--
-- 아래 이메일 5곳과 별명을 실제 값으로 바꾼 뒤 Run 을 누르세요.
-- =====================================================================
do $$
declare f uuid;
begin
  insert into families (name) values ('우리집') returning id into f;

  insert into profiles (id, family_id, role, nickname, level_type, grade, avatar)
  select id, f, 'PARENT', '아빠', 'ADULT', null, '👨' from auth.users where email = '부모1@이메일.com';

  insert into profiles (id, family_id, role, nickname, level_type, grade, avatar)
  select id, f, 'PARENT', '엄마', 'ADULT', null, '👩' from auth.users where email = '부모2@이메일.com';

  insert into profiles (id, family_id, role, nickname, level_type, grade, avatar)
  select id, f, 'CHILD', '첫째별명', 'ELEM', 6, '🦊' from auth.users where email = 'kid1.jjbro@example.com';

  insert into profiles (id, family_id, role, nickname, level_type, grade, avatar)
  select id, f, 'CHILD', '둘째별명', 'ELEM', 4, '🐼' from auth.users where email = 'kid2.jjbro@example.com';

  insert into profiles (id, family_id, role, nickname, level_type, grade, avatar)
  select id, f, 'CHILD', '소', 'KINDER', 5, '🐰' from auth.users where email = 'kid3.jjbro@example.com';

  -- 기본 과목
  insert into subjects (family_id, name, category_type, color_hex) values
    (f, '국어',   'CORE',   '#EF4444'),
    (f, '수학',   'CORE',   '#3B82F6'),
    (f, '영어',   'CORE',   '#10B981'),
    (f, '사회',   'CORE',   '#F59E0B'),
    (f, '과학',   'CORE',   '#8B5CF6'),
    (f, '한자',   'HANJA',  '#78716C'),
    (f, '놀이학습', 'KINDER', '#EC4899');

  if (select count(*) from profiles where family_id = f) <> 5 then
    raise exception '계정 5개 중 일부를 찾지 못했습니다. 이메일을 다시 확인하세요.';
  end if;
end $$;

-- 확인: 5줄이 나오면 성공
select nickname, role, level_type, grade from profiles order by role desc, grade desc nulls first;

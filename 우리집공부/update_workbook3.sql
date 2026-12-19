-- update_workbook3.sql - 교재 회차 종류에 "주"(WEEK) 추가 (2026-12-19)
-- Supabase > SQL Editor 에 붙여 넣고 Run. 여러 번 실행해도 안전 (가족 데이터는 바꾸지 않음, 검사 규칙만 다시 만듦)
alter table workbooks drop constraint if exists workbooks_unit_label_type_check;
alter table workbooks add constraint workbooks_unit_label_type_check
  check (unit_label_type in ('LECTURE','DAY','WEEK','UNIT','PAGE'));
notify pgrst, 'reload schema';

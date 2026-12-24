-- 옛 테이블의 외부 쓰기 회수 테스트. `npm run test:db` 가 임시 DB 에서 실행한다(운영 DB 금지).
begin;
create function pg_temp.denied(statement text, label text) returns void language plpgsql as $$
begin
  begin execute statement;
  exception when insufficient_privilege then
    -- RLS 거부도 같은 오류 코드라, 테이블 권한에서 막혔는지 문구로 구분한다.
    if sqlerrm like 'permission denied for table%' then raise notice 'ok: %', label; return; end if;
    raise exception 'FAIL (권한이 아니라 RLS 가 막음): %', label;
  end;
  raise exception 'FAIL (허용됨): %', label;
end $$;
create function pg_temp.check_denied_everywhere(visitor text) returns void language plpgsql as $$
declare legacy_table regclass; checked int := 0;
begin
  for legacy_table in
    select oid::regclass from pg_class
    where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and relname not like 'balance\_%'
  loop
    perform pg_temp.denied(format('insert into %s default values', legacy_table), visitor || ' insert ' || legacy_table);
    perform pg_temp.denied(format('delete from %s', legacy_table), visitor || ' delete ' || legacy_table);
    if has_any_column_privilege(legacy_table, 'update') then
      raise exception 'FAIL (update 허용됨): % %', visitor, legacy_table;
    end if;
    checked := checked + 1;
  end loop;
  if checked < 30 then raise exception 'FAIL: 옛 테이블을 %개만 찾음', checked; end if;
end $$;

set local role anon;
select pg_temp.check_denied_everywhere('비로그인');
set local role authenticated;
select pg_temp.check_denied_everywhere('로그인');
reset role;

do $$ begin
  if not has_table_privilege('service_role', 'public.post', 'insert') then
    raise exception 'FAIL: service_role 권한까지 회수됨';
  end if;
  if not has_table_privilege('authenticated', 'public.balance_game', 'delete')
    or not has_column_privilege('authenticated', 'public.balance_vote', 'choice', 'insert') then
    raise exception 'FAIL: 밸런스 게임 권한까지 회수됨';
  end if;
  raise notice 'ok: service_role 과 밸런스 게임 권한 유지';
end $$;

-- 신규 가입 때 옛 프로필을 만드는 트리거가 권한 회수 뒤에도 동작해야 로그인이 된다.
insert into auth.users (id) values ('90000000-0000-0000-0000-000000000000');
do $$ begin
  if not exists (select 1 from public.profile where id = '90000000-0000-0000-0000-000000000000') then
    raise exception 'FAIL: 가입 트리거가 동작하지 않음';
  end if;
  raise notice 'ok: 신규 가입 동작';
end $$;
rollback;

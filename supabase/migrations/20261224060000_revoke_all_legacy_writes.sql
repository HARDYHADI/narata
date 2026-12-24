-- 20261224051000 은 게시판 쪽만 막아서, 구글로 로그인한 외부인이 리뷰·평점·프로필 같은
-- 나머지 옛 테이블에 계속 쓸 수 있었다. 밸런스 게임이 쓰는 balance_* 를 뺀 public 의 모든
-- 테이블에서 외부 쓰기를 회수한다. 데이터와 읽기 권한, service_role 권한은 그대로 둔다.
do $$
declare
  legacy_table regclass;
begin
  for legacy_table in
    select c.oid::regclass
    from pg_catalog.pg_class c
    where c.relnamespace = 'public'::regnamespace
      and c.relkind in ('r', 'p')
      and c.relname not like 'balance\_%'
  loop
    execute format(
      'revoke insert, update, delete, truncate on %s from public, anon, authenticated',
      legacy_table
    );
  end loop;
end;
$$;

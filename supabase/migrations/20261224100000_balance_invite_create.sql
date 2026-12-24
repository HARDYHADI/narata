-- 멤버가 사이트에서 초대 링크를 만든다. 이미 보낸 링크도 계속 쓸 수 있게 코드를 여러 개 둔다.

alter table public.balance_invite drop column id;
alter table public.balance_invite add primary key (code_hash);

-- 새 초대 코드를 만들어 원문을 한 번만 돌려준다. DB 에는 해시만 남는다.
create function public.create_balance_invite()
returns text language plpgsql security definer set search_path = ''
as $$
declare
  code text := replace(gen_random_uuid()::text, '-', '');
begin
  if not public.is_balance_member() then
    raise exception '멤버만 초대할 수 있습니다' using errcode = '42501';
  end if;
  insert into public.balance_invite (code_hash) values (encode(sha256(convert_to(code, 'UTF8')), 'hex'));
  return code;
end;
$$;

revoke execute on function public.create_balance_invite() from public, anon;
grant execute on function public.create_balance_invite() to authenticated;

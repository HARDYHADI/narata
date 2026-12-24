-- 초대 링크로 들어온 사람만 멤버로 등록한다. 이미 등록된 멤버는 링크 없이 계속 쓴다.
-- 코드 원문은 어디에도 저장하지 않고 해시만 둔다. 링크를 바꾸는 방법은 README 참고.

create table public.balance_invite (
  id boolean primary key default true check (id), -- 초대 코드는 항상 하나
  code_hash text not null
);
alter table public.balance_invite enable row level security; -- 정책 없음: 아래 함수로만 확인한다
revoke all on public.balance_invite from public, anon, authenticated;

insert into public.balance_invite (code_hash)
values ('af8183c6ad9cea48b5d38daec5741da8e2ddf9fe0f95a5ddc0bfc2587db67b55');

drop function public.join_balance();

-- 멤버이거나, 구글 계정이 올바른 초대 코드를 가져왔으면 true.
create function public.join_balance(p_invite text default null)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.balance_member (user_id, name)
  select i.user_id,
    coalesce(
      nullif(btrim(left(btrim(i.identity_data->>'full_name'), 20)), ''),
      nullif(btrim(left(btrim(i.identity_data->>'name'), 20)), ''),
      '이름 없음'
    )
  from auth.identities i
  where i.user_id = auth.uid() and i.provider = 'google'
    and exists (
      select 1 from public.balance_invite v
      where v.code_hash = encode(sha256(convert_to(p_invite, 'UTF8')), 'hex')
    )
  limit 1
  on conflict (user_id) do nothing;
  return public.is_balance_member();
end;
$$;

revoke execute on function public.join_balance(text) from public, anon;
grant execute on function public.join_balance(text) to authenticated;

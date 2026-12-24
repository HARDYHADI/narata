-- 이메일 명단 대신, 구글로 로그인한 사람을 자동으로 멤버로 등록한다.
-- 이메일은 더 이상 저장하지 않는다. 명단에 있던 사람 중 이미 로그인한 계정은 정해 둔 이름을 유지한다.

alter table public.balance_member
  add column user_id uuid references auth.users(id) on delete cascade;

update public.balance_member m
set user_id = i.user_id
from auth.identities i
where i.provider = 'google' and lower(i.identity_data->>'email') = m.email;

delete from public.balance_member where user_id is null;

alter table public.balance_member drop constraint balance_member_name_key; -- 동명이인 허용
alter table public.balance_member drop column email;
alter table public.balance_member add primary key (user_id);

create or replace function public.is_balance_member()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.balance_member where user_id = auth.uid());
$$;

create or replace function public.balance_member_names()
returns table (user_id uuid, name text)
language sql stable security definer set search_path = ''
as $$
  select m.user_id, m.name from public.balance_member m where public.is_balance_member();
$$;

-- 사이트에 들어올 때 호출한다. 여러 번 불러도 처음 등록한 이름을 유지한다.
-- 구글 계정이 아니면 등록하지 않고 false 를 돌려준다.
create function public.join_balance()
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
  limit 1
  on conflict (user_id) do nothing;
  return public.is_balance_member();
end;
$$;

revoke execute on function public.join_balance() from public, anon;
grant execute on function public.join_balance() to authenticated;

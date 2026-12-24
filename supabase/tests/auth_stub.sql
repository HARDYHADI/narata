-- Supabase 없이 임시 Postgres(pgvector) 에서 권한 테스트를 돌리기 위한 auth 스키마 대역. 운영 DB 에 실행하지 않는다.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
grant usage on schema auth, public to anon, authenticated, service_role;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
create table auth.identities (user_id uuid references auth.users(id), provider text, identity_data jsonb);
create function auth.uid() returns uuid language sql stable
as $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'sub')::uuid $$;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
create schema extensions;
grant usage on schema extensions to public;
alter database postgres set search_path = "$user", public, extensions;

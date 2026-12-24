-- 예전 커뮤니티 게시판은 더 이상 쓰지 않는다. 데이터는 그대로 두고 외부 쓰기만 막는다.
-- 비로그인 쓰기가 열려 있던 테이블은 post, comment, ai_search_log 세 개다.
revoke insert, update, delete on public.post, public.comment, public.post_like, public.report
  from public, anon, authenticated;
revoke insert, update, delete on public.ai_search_log from public, anon;

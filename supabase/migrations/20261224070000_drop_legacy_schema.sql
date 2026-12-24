-- 영화 커뮤니티 시절의 테이블과 함수를 모두 지우고 밸런스 게임 스키마(balance_*)만 남긴다.
-- CASCADE 를 쓰지 않는다. 여기 적지 않은 무언가가 이 테이블에 의존하면 지우지 않고 실패해야 한다.

-- 신규 가입 때 옛 profile 을 만들던 트리거. 남겨 두면 profile 삭제 뒤 가입이 실패한다.
drop trigger on_auth_user_created on auth.users;
drop function public.handle_new_user();

drop table
  public.ai_search_log,
  public.ai_search_result_feedback,
  public.collection,
  public.collection_item,
  public.comment,
  public.content,
  public.content_alias,
  public.content_genre,
  public.content_rating,
  public.content_relation,
  public.content_relation_feedback,
  public.content_tag,
  public.content_tag_vote,
  public.content_video,
  public.content_watch_provider,
  public.embedding_document,
  public.external_identifier,
  public.gallery,
  public.genre,
  public.post,
  public.post_like,
  public.profile,
  public.rate_limit_event,
  public.report,
  public.review,
  public.review_helpful,
  public.user_block,
  public.user_preference,
  public.watch_provider,
  public.watchlist_item;

drop function public.apply_content_relation_auto_hide;
drop function public.apply_report_auto_hide;
drop function public.get_or_create_content_gallery;
drop function public.increment_post_view_count;
drop function public.match_content_embeddings;
drop function public.match_movie_embeddings;
drop function public.recompute_comment_counts;
drop function public.recompute_content_rating_stats;
drop function public.recompute_gallery_post_count;
drop function public.recompute_post_like_count;
drop function public.recompute_review_helpful_count;
drop function public.set_updated_at;

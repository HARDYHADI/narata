# narata

친구들끼리 쓰는 밸런스 게임. 운영: https://narata.net

문제를 내고, 둘 중 하나를 고르고, 댓글을 단다. 고르기 전에는 남의 선택과 댓글이 보이지 않는다.

- Next.js 16 (App Router) / React 19 / TypeScript
- Supabase (Postgres + 구글 로그인). 접근 제한은 전부 DB 의 RLS 정책이 맡는다.

## 로컬 실행

```bash
npm ci
cp .env.example .env.local   # Supabase URL 과 anon 키 채우기
npm run dev
```

`npm test`(단위·화면 테스트), `npm run test:db`(DB 권한 테스트. Docker 필요), `npm run build`(빌드)

## 친구 추가

명단에 있는 구글 계정만 들어올 수 있다. 이메일은 커밋하지 말고 Supabase SQL Editor 에서 소문자로 넣는다.

```sql
insert into public.balance_member (email, name) values ('friend@example.com', '표시 이름');
```

명단에서 지우면 그 즉시 접근이 막힌다.

## 배포

- `main` 에 머지하면 Vercel(`narata-7f`)이 운영 배포하고, Supabase GitHub 통합이 `supabase/migrations/*.sql` 을 운영 DB 에 적용한다. 스키마 변경은 이 폴더로만 한다.
- Preview 배포도 운영 DB 를 쓴다. Preview 에서 남긴 글은 운영 데이터에 남는다.

## 이전 버전

영화 리뷰 커뮤니티 코드는 `archive/narata-review-community` 태그에 있다. 그때 만든 테이블은 아직 DB 에 남아 있다.
읽기 권한은 그대로이고, 외부(비로그인·로그인) 쓰기 권한은 `20261224060000_revoke_all_legacy_writes.sql` 에서 전부 회수한다. 테이블 삭제는 데이터를 확인한 뒤 별도 마이그레이션으로 한다.

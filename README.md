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

## 참여

초대 링크(`https://narata.net/?invite=코드`)로 들어와 구글로 로그인하면 구글 이름으로 자동 등록된다. 한 번 등록되면 링크 없이 들어온다. 이메일은 `balance_member` 에 저장하지 않는다.

DB 에는 코드의 해시만 있어서 링크를 잃어버리면 다시 볼 수 없다. 아래 작업은 Supabase SQL Editor 에서 한다.

초대 링크를 새로 만든다. 결과로 새 링크가 나오고, 이전 링크는 바로 막힌다. 이미 등록된 사람은 영향이 없다.

```sql
with new_code as materialized (
  select replace(gen_random_uuid()::text, '-', '') as code
), saved as (
  update public.balance_invite
  set code_hash = encode(sha256(convert_to((select code from new_code), 'UTF8')), 'hex')
)
select 'https://narata.net/?invite=' || code as invite_link from new_code;
```

멤버를 내보낸다. 링크를 아는 사람은 다시 등록할 수 있으니 초대 링크도 새로 만든다.

```sql
delete from public.balance_member where name = '이름';
```

표시 이름을 바꾼다.

```sql
update public.balance_member set name = '새 이름' where name = '기존 이름';
```

## DB

| 테이블 | 내용 |
|---|---|
| `balance_member` | 구글로 로그인한 사람과 표시 이름 |
| `balance_invite` | 현재 초대 코드의 해시 한 줄 |
| `balance_game` | 질문과 선택지 두 개 |
| `balance_vote` | 문제마다 한 사람당 하나의 선택 |
| `balance_comment` | 댓글 |

## 배포

- `main` 에 머지하면 Vercel(`narata-7f`)이 운영 배포하고, Supabase GitHub 통합이 `supabase/migrations/*.sql` 을 운영 DB 에 적용한다. 스키마 변경은 이 폴더로만 한다.
- Preview 배포도 운영 DB 를 쓴다. Preview 에서 남긴 글은 운영 데이터에 남는다.

## 이전 버전

영화 리뷰 커뮤니티 코드는 `archive/narata-review-community` 태그에 있다. 그때의 테이블과 함수는 `20261224070000_drop_legacy_schema.sql` 에서 지웠다.
`supabase/migrations/` 의 옛 파일은 운영 DB 의 적용 이력과 맞아야 하므로 지우거나 고치지 않는다.

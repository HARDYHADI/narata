export const ME = "u1";
export const FRIEND = "u2";
export const INVITE = "secret";
const SESSION_KEY = "sb-localhost-auth-token";
const NAMES = [{ user_id: ME, name: "민수" }, { user_id: FRIEND, name: "영희" }];

type Row = Record<string, string>;

/** 화면 테스트용 메모리 서버. 고르기 전 숨김 규칙은 운영 DB 의 RLS 와 같게 흉내 낸다. */
export class FakeBackend {
  isGoogleAccount = true;
  joined = true;
  invitesMade = 0;
  failing: string | null = null;
  games: Row[] = [{ id: "g1", author_id: FRIEND, question: "평생 하나만?", option_a: "라면", option_b: "치킨", created_at: "2026-12-24T00:00:00Z" }];
  votes: Row[] = [{ game_id: "g1", user_id: FRIEND, choice: "B" }];
  posts: Row[] = [{ id: "p1", body: "사실 나 라면 싫어해", created_at: "2026-12-24T00:00:00Z" }];
  reactions = [{ post_id: "p1", emoji: "😂", total: 2, mine: false }];
  comments: Row[] = [{ id: "c1", game_id: "g1", user_id: FRIEND, body: "치킨이지", created_at: "2026-12-24T00:00:00Z" }];

  install() {
    globalThis.fetch = async (input, init) => {
      const url = new URL(String(input));
      const path = url.pathname.replace("/rest/v1/", "");
      const method = init?.method ?? "GET";
      if (this.failing && `${method} ${path}`.includes(this.failing)) {
        return Response.json({ message: "고장" }, { status: 500 });
      }
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      return Response.json(this.handle(method, path, url.searchParams, body));
    };
  }

  private handle(method: string, path: string, params: URLSearchParams, body: Row): unknown {
    if (path === "/auth/v1/user") return { id: ME };
    if (path === "rpc/join_balance") {
      this.joined ||= this.isGoogleAccount && body.p_invite === INVITE;
      return this.joined;
    }
    if (path === "rpc/create_balance_invite") return `made-${++this.invitesMade}`;
    if (path === "rpc/balance_member_names") return this.joined ? NAMES : [];
    if (path === "bamboo_post") return this.posts;
    if (path === "rpc/bamboo_reactions") return this.reactions.filter((reaction) => reaction.total > 0);
    if (path === "rpc/set_bamboo_reaction") return this.react(body.p_post_id, body.p_emoji, Boolean(body.p_on));
    if (path === "rpc/create_bamboo_post") {
      this.posts.unshift({ id: "p2", body: body.p_body, created_at: "2026-12-24T01:00:00Z" });
      return { id: "p2", delete_key: "key-p2" };
    }
    if (path === "rpc/delete_bamboo_post") {
      const before = this.posts.length;
      this.posts = this.posts.filter((post) => post.id !== body.p_id || body.p_delete_key !== `key-${post.id}`);
      return this.posts.length < before;
    }
    const id = params.get("id")?.replace("eq.", "");
    if (path === "balance_vote") {
      this.votes = [...this.votes.filter((vote) => vote.user_id !== ME), { ...body, user_id: ME }];
    } else if (path === "balance_comment") {
      if (method === "GET") return this.visible(this.comments);
      if (method === "DELETE") this.comments = this.comments.filter((comment) => comment.id !== id);
      else this.comments.push({ ...body, id: "c2", user_id: ME, created_at: "2026-12-24T01:00:00Z" });
    } else if (path === "balance_game") {
      if (method === "GET") return this.games.filter((game) => !id || game.id === id).map((game) => this.embed(game));
      if (method === "DELETE") this.games = this.games.filter((game) => game.id !== id);
      else this.games.unshift({ ...body, id: "g2", author_id: ME, created_at: "2026-12-24T01:00:00Z" });
    }
    return null;
  }

  private react(postId: string, emoji: string, mine: boolean) {
    const found = this.reactions.find((row) => row.post_id === postId && row.emoji === emoji);
    if (!found) this.reactions.push({ post_id: postId, emoji, total: 1, mine });
    else if (found.mine !== mine) Object.assign(found, { mine, total: found.total + (mine ? 1 : -1) });
    return null;
  }

  private visible(rows: Row[]): Row[] {
    const voted = this.votes.some((vote) => vote.user_id === ME);
    return voted ? rows : rows.filter((row) => row.user_id === ME && !row.body);
  }

  private embed(game: Row) {
    const ofGame = (row: Row) => row.game_id === game.id;
    return {
      ...game,
      balance_vote: this.visible(this.votes).filter(ofGame),
      balance_comment: [{ count: this.visible(this.comments).filter(ofGame).length }],
    };
  }
}

export function seedSession(signedIn: boolean) {
  localStorage.clear();
  if (!signedIn) return;
  const expiresAt = Math.floor(Date.now() / 1000) + 3600;
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  localStorage.setItem(SESSION_KEY, JSON.stringify({
    access_token: `${encode({ alg: "HS256" })}.${encode({ sub: ME, exp: expiresAt })}.sig`,
    refresh_token: "r", token_type: "bearer", expires_in: 3600, expires_at: expiresAt,
    user: { id: ME, aud: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "" },
  }));
}

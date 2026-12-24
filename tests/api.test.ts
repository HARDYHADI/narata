import assert from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import * as api from "../lib/balance/api";
import * as bamboo from "../lib/bamboo/api";

type Sent = { method: string; path: string; params: URLSearchParams; body: unknown; prefer: string };

/** 실제 supabase-js 를 쓰고 네트워크만 가짜로 바꿔, 서버로 나가는 요청 자체를 확인한다. */
function fakeDb(reply: unknown, status = 200) {
  const sent: Sent[] = [];
  const db = createClient("http://fake.test", "anon", {
    auth: { persistSession: false },
    global: {
      fetch: async (input, init) => {
        const url = new URL(String(input));
        sent.push({
          method: init?.method ?? "GET",
          path: url.pathname.replace("/rest/v1/", ""),
          params: url.searchParams,
          body: init?.body ? JSON.parse(String(init.body)) : null,
          prefer: new Headers(init?.headers).get("prefer") ?? "",
        });
        return new Response(JSON.stringify(reply), { status });
      },
    },
  });
  return { db, sent };
}

const ROW = {
  id: "g1", author_id: "u1", question: "질문", option_a: "가", option_b: "나", created_at: "2026-12-24T00:00:00Z",
  balance_vote: [{ user_id: "u1", choice: "A" }],
  balance_comment: [{ count: 3 }],
};
const GAME = {
  id: "g1", authorId: "u1", question: "질문", optionA: "가", optionB: "나", createdAt: "2026-12-24T00:00:00Z",
  votes: [{ userId: "u1", choice: "A" }],
  commentCount: 3,
};

test("문제 목록은 최신순으로 받아 화면용 형태로 바꾼다", async () => {
  const { db, sent } = fakeDb([ROW]);
  assert.deepEqual(await api.fetchGames(db), [GAME]);
  assert.equal(sent[0].path, "balance_game");
  assert.equal(sent[0].params.get("order"), "created_at.desc");
});

test("문제 하나를 id 로 찾고, 없으면 null 이다", async () => {
  const { db, sent } = fakeDb([ROW]);
  assert.deepEqual(await api.fetchGame(db, "g1"), GAME);
  assert.equal(sent[0].params.get("id"), "eq.g1");
  assert.equal(await api.fetchGame(fakeDb([]).db, "g1"), null);
});

test("문제 등록은 공백을 다듬어 저장한다", async () => {
  const { db, sent } = fakeDb(null, 201);
  await api.createGame(db, { question: " 질문 ", optionA: " 가", optionB: "나 " });
  assert.equal(sent[0].method, "POST");
  assert.deepEqual(sent[0].body, { question: "질문", option_a: "가", option_b: "나" });
});

test("투표는 같은 사람의 기존 선택을 덮어쓴다", async () => {
  const { db, sent } = fakeDb(null, 201);
  await api.castVote(db, "g1", "B");
  assert.equal(sent[0].path, "balance_vote");
  assert.deepEqual(sent[0].body, { game_id: "g1", choice: "B" });
  assert.equal(sent[0].params.get("on_conflict"), "game_id,user_id");
  assert.match(sent[0].prefer, /resolution=merge-duplicates/);
});

test("댓글을 해당 문제에서 오래된 순으로 읽고, 다듬어 저장한다", async () => {
  const read = fakeDb([{ id: "c1", user_id: "u1", body: "댓글", created_at: "t" }]);
  assert.deepEqual(await api.fetchComments(read.db, "g1"), [{ id: "c1", userId: "u1", body: "댓글", createdAt: "t" }]);
  assert.equal(read.sent[0].params.get("game_id"), "eq.g1");
  assert.equal(read.sent[0].params.get("order"), "created_at.asc");
  const write = fakeDb(null, 201);
  await api.addComment(write.db, "g1", " 댓글 ");
  assert.deepEqual(write.sent[0].body, { game_id: "g1", body: "댓글" });
});

test("삭제는 지정한 한 건만 대상으로 한다", async () => {
  for (const [remove, path] of [[api.deleteGame, "balance_game"], [api.deleteComment, "balance_comment"]] as const) {
    const { db, sent } = fakeDb([]);
    await remove(db, "x1");
    assert.deepEqual([sent[0].method, sent[0].path, sent[0].params.get("id")], ["DELETE", path, "eq.x1"]);
  }
});

test("멤버로 등록하고 이름을 읽는다", async () => {
  const joined = fakeDb(true);
  assert.equal(await api.joinAsMember(joined.db, "secret"), true);
  assert.deepEqual([joined.sent[0].method, joined.sent[0].path], ["POST", "rpc/join_balance"]);
  assert.deepEqual(joined.sent[0].body, { p_invite: "secret" });
  assert.equal(await api.joinAsMember(fakeDb(false).db, null), false);
  assert.deepEqual(await api.fetchMemberNames(fakeDb([{ user_id: "u1", name: "민수" }]).db), { u1: "민수" });
});

test("초대 코드를 만들어 받는다", async () => {
  const { db, sent } = fakeDb("abc");
  assert.equal(await api.createInvite(db), "abc");
  assert.deepEqual([sent[0].method, sent[0].path], ["POST", "rpc/create_balance_invite"]);
});

test("대나무숲 글을 최신순으로 읽고, 다듬어 올리고, 삭제 키로 지운다", async () => {
  const read = fakeDb([{ id: "p1", body: "비밀", created_at: "t", post_id: "p1", emoji: "🔥", total: 2, mine: true }]);
  const none = { total: 0, mine: false };
  assert.deepEqual(await bamboo.fetchPosts(read.db), [
    { id: "p1", body: "비밀", createdAt: "t", reactions: { "😂": none, "😢": none, "🔥": { total: 2, mine: true } } },
  ]);
  assert.deepEqual(read.sent.map((request) => request.path).sort(), ["bamboo_post", "rpc/bamboo_reactions"]);
  assert.equal(read.sent.find((request) => request.path === "bamboo_post")!.params.get("order"), "created_at.desc");
  const write = fakeDb({ id: "p2", delete_key: "k" });
  assert.deepEqual(await bamboo.createPost(write.db, " 비밀 "), { id: "p2", deleteKey: "k" });
  assert.deepEqual([write.sent[0].path, write.sent[0].body], ["rpc/create_bamboo_post", { p_body: "비밀" }]);
  const remove = fakeDb(true);
  await bamboo.deletePost(remove.db, "p2", "k");
  assert.deepEqual([remove.sent[0].path, remove.sent[0].body], ["rpc/delete_bamboo_post", { p_id: "p2", p_delete_key: "k" }]);
});

test("공감을 켜고 끈다", async () => {
  for (const on of [true, false]) {
    const { db, sent } = fakeDb(null);
    await bamboo.setReaction(db, "p1", "🔥", on);
    assert.deepEqual([sent[0].path, sent[0].body], ["rpc/set_bamboo_reaction", { p_post_id: "p1", p_emoji: "🔥", p_on: on }]);
  }
});

test("삭제 키가 맞지 않으면 지웠다고 하지 않는다", async () => {
  await assert.rejects(() => bamboo.deletePost(fakeDb(false).db, "p1", "wrong"), /삭제 키/);
});

test("서버 오류를 삼키지 않고 그대로 던진다", async () => {
  const { db } = fakeDb({ message: "거부", code: "42501" }, 403);
  const calls = [
    () => api.joinAsMember(db, null), () => api.createInvite(db), () => api.fetchMemberNames(db), () => api.fetchGames(db), () => api.fetchGame(db, "g"),
    () => api.createGame(db, { question: "q", optionA: "a", optionB: "b" }), () => api.deleteGame(db, "g"),
    () => api.castVote(db, "g", "A"), () => api.fetchComments(db, "g"), () => api.addComment(db, "g", "b"),
    () => api.deleteComment(db, "c"), () => bamboo.fetchPosts(db), () => bamboo.createPost(db, "b"),
    () => bamboo.deletePost(db, "p", "k"), () => bamboo.setReaction(db, "p", "🔥", true),
  ];
  for (const call of calls) await assert.rejects(call, { code: "42501" });
});

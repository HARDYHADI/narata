import type { SupabaseClient } from "@supabase/supabase-js";
import type { Choice, Comment, Game, MemberNames, NewGame } from "./model";

const GAME_COLUMNS =
  "id, author_id, question, option_a, option_b, created_at, balance_vote(user_id, choice), balance_comment(count)";

type GameRow = {
  id: string;
  author_id: string;
  question: string;
  option_a: string;
  option_b: string;
  created_at: string;
  balance_vote: { user_id: string; choice: Choice }[];
  balance_comment: { count: number }[];
};

function toGame(row: GameRow): Game {
  return {
    id: row.id,
    authorId: row.author_id,
    question: row.question,
    optionA: row.option_a,
    optionB: row.option_b,
    createdAt: row.created_at,
    votes: row.balance_vote.map((vote) => ({ userId: vote.user_id, choice: vote.choice })),
    commentCount: row.balance_comment[0]?.count ?? 0,
  };
}

/** 초대 코드가 맞으면 멤버로 등록한다. 이미 멤버면 코드 없이도 true, 멤버가 될 수 없으면 false. */
export async function joinAsMember(db: SupabaseClient, invite: string | null): Promise<boolean> {
  const { data, error } = await db.rpc("join_balance", { p_invite: invite });
  if (error) throw error;
  return data === true;
}

/** 새 초대 코드를 만든다. 서버에는 해시만 남아 이 코드를 다시 받을 수는 없다. */
export async function createInvite(db: SupabaseClient): Promise<string> {
  const { data, error } = await db.rpc("create_balance_invite");
  if (error) throw error;
  return data as string;
}

export async function fetchMemberNames(db: SupabaseClient): Promise<MemberNames> {
  const { data, error } = await db.rpc("balance_member_names");
  if (error) throw error;
  const rows = data as { user_id: string; name: string }[];
  return Object.fromEntries(rows.map((row) => [row.user_id, row.name]));
}

export async function fetchGames(db: SupabaseClient): Promise<Game[]> {
  const { data, error } = await db
    .from("balance_game")
    .select(GAME_COLUMNS)
    .order("created_at", { ascending: false })
    .returns<GameRow[]>();
  if (error) throw error;
  return data.map(toGame);
}

export async function fetchGame(db: SupabaseClient, id: string): Promise<Game | null> {
  const { data, error } = await db
    .from("balance_game")
    .select(GAME_COLUMNS)
    .eq("id", id)
    .returns<GameRow[]>();
  if (error) throw error;
  return data[0] ? toGame(data[0]) : null;
}

export async function createGame(db: SupabaseClient, game: NewGame): Promise<void> {
  const { error } = await db.from("balance_game").insert({
    question: game.question.trim(),
    option_a: game.optionA.trim(),
    option_b: game.optionB.trim(),
  });
  if (error) throw error;
}

export async function deleteGame(db: SupabaseClient, id: string): Promise<void> {
  const { error } = await db.from("balance_game").delete().eq("id", id);
  if (error) throw error;
}

export async function castVote(db: SupabaseClient, gameId: string, choice: Choice): Promise<void> {
  const { error } = await db
    .from("balance_vote")
    .upsert({ game_id: gameId, choice }, { onConflict: "game_id,user_id" });
  if (error) throw error;
}

export async function fetchComments(db: SupabaseClient, gameId: string): Promise<Comment[]> {
  const { data, error } = await db
    .from("balance_comment")
    .select("id, user_id, body, created_at")
    .eq("game_id", gameId)
    .order("created_at");
  if (error) throw error;
  return data.map((row) => ({
    id: row.id,
    userId: row.user_id,
    body: row.body,
    createdAt: row.created_at,
  }));
}

export async function addComment(db: SupabaseClient, gameId: string, body: string): Promise<void> {
  const { error } = await db.from("balance_comment").insert({ game_id: gameId, body: body.trim() });
  if (error) throw error;
}

export async function deleteComment(db: SupabaseClient, id: string): Promise<void> {
  const { error } = await db.from("balance_comment").delete().eq("id", id);
  if (error) throw error;
}

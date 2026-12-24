import type { SupabaseClient } from "@supabase/supabase-js";

export const EMOJIS = ["😂", "😢", "🔥"] as const;
export type Emoji = (typeof EMOJIS)[number];
export type Reactions = Record<Emoji, { total: number; mine: boolean }>;
export type BambooPost = { id: string; body: string; createdAt: string; reactions: Reactions };

export const BAMBOO_BODY_LIMIT = 1000;

type ReactionRow = { post_id: string; emoji: Emoji; total: number; mine: boolean };

function reactionsOf(rows: ReactionRow[], postId: string): Reactions {
  const reactions: Reactions = {
    "😂": { total: 0, mine: false },
    "😢": { total: 0, mine: false },
    "🔥": { total: 0, mine: false },
  };
  for (const row of rows) {
    if (row.post_id === postId) reactions[row.emoji] = { total: row.total, mine: row.mine };
  }
  return reactions;
}

export async function fetchPosts(db: SupabaseClient): Promise<BambooPost[]> {
  const [posts, reactions] = await Promise.all([
    db.from("bamboo_post").select("id, body, created_at").order("created_at", { ascending: false }),
    db.rpc("bamboo_reactions"),
  ]);
  if (posts.error) throw posts.error;
  if (reactions.error) throw reactions.error;
  return posts.data.map((row) => ({
    id: row.id,
    body: row.body,
    createdAt: row.created_at,
    reactions: reactionsOf(reactions.data as ReactionRow[], row.id),
  }));
}

export async function setReaction(db: SupabaseClient, postId: string, emoji: Emoji, on: boolean): Promise<void> {
  const { error } = await db.rpc("set_bamboo_reaction", { p_post_id: postId, p_emoji: emoji, p_on: on });
  if (error) throw error;
}

/** 글을 올리고 삭제 키를 받는다. 서버에는 글쓴이가 남지 않아 이 키로만 지울 수 있다. */
export async function createPost(db: SupabaseClient, body: string): Promise<{ id: string; deleteKey: string }> {
  const { data, error } = await db.rpc("create_bamboo_post", { p_body: body.trim() });
  if (error) throw error;
  const created = data as { id: string; delete_key: string };
  return { id: created.id, deleteKey: created.delete_key };
}

export async function deletePost(db: SupabaseClient, id: string, deleteKey: string): Promise<void> {
  const { data, error } = await db.rpc("delete_bamboo_post", { p_id: id, p_delete_key: deleteKey });
  if (error) throw error;
  if (data !== true) throw new Error("글이 없거나 삭제 키가 맞지 않습니다.");
}

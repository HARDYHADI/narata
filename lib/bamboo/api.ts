import type { SupabaseClient } from "@supabase/supabase-js";

export type BambooPost = { id: string; body: string; createdAt: string };

export const BAMBOO_BODY_LIMIT = 1000;

export async function fetchPosts(db: SupabaseClient): Promise<BambooPost[]> {
  const { data, error } = await db
    .from("bamboo_post")
    .select("id, body, created_at")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data.map((row) => ({ id: row.id, body: row.body, createdAt: row.created_at }));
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

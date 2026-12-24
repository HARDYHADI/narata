"use client";

import { useCallback, useEffect, useState } from "react";
import { BAMBOO_BODY_LIMIT, createPost, deletePost, fetchPosts, type BambooPost } from "@/lib/bamboo/api";
import { forgetDeleteKey, readDeleteKeys, saveDeleteKey } from "@/lib/bamboo/delete-keys";
import { useAction } from "@/lib/balance/use-action";
import { useMember } from "./member-gate";
import ReactionBar from "./reaction-bar";

/** 시각까지 보이면 누가 썼는지 짐작하기 쉬워 날짜만 보여준다. */
const DATE_FORMAT = new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium" });

function PostForm({ onChanged }: { onChanged: () => Promise<void> }) {
  const { db } = useMember();
  const { busy, error, run } = useAction();
  const [body, setBody] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const succeeded = await run(async () => {
      const { id, deleteKey } = await createPost(db, body);
      saveDeleteKey(id, deleteKey);
    });
    if (succeeded) {
      setBody("");
      await onChanged();
    }
  }

  return (
    <form className="card" onSubmit={submit}>
      <h1>대나무숲</h1>
      <p className="meta">누가 썼는지 저장하지 않아요. 그래서 내 글은 글을 쓴 이 브라우저에서만 지울 수 있어요.</p>
      <textarea
        aria-label="대나무숲 글"
        placeholder="임금님 귀는 당나귀 귀"
        rows={4}
        maxLength={BAMBOO_BODY_LIMIT}
        value={body}
        onChange={(event) => setBody(event.target.value)}
      />
      <button type="submit" className="btn primary" disabled={busy || !body.trim()}>외치기</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}

type PostItemProps = { post: BambooPost; deleteKey: string | undefined; onChanged: () => Promise<void> };

function PostItem({ post, deleteKey, onChanged }: PostItemProps) {
  const { db } = useMember();
  const { busy, error, run } = useAction();

  async function remove(key: string) {
    if (!window.confirm("글을 지울까요?")) return;
    const succeeded = await run(async () => {
      await deletePost(db, post.id, key);
      forgetDeleteKey(post.id);
    });
    if (succeeded) await onChanged();
  }

  return (
    <article className="card">
      <p className="post-body">{post.body}</p>
      <ReactionBar post={post} onChanged={onChanged} />
      <p className="meta">
        <time dateTime={post.createdAt.slice(0, 10)}>{DATE_FORMAT.format(new Date(post.createdAt))}</time>
        {deleteKey && (
          <button type="button" className="btn text" disabled={busy} onClick={() => remove(deleteKey)}>삭제</button>
        )}
      </p>
      {error && <p className="error" role="alert">{error}</p>}
    </article>
  );
}

export default function BambooBoard() {
  const { db } = useMember();
  const { error, run } = useAction();
  const [board, setBoard] = useState<{ posts: BambooPost[]; deleteKeys: Record<string, string> } | null>(null);
  const reload = useCallback(async () => {
    await run(async () => setBoard({ posts: await fetchPosts(db), deleteKeys: readDeleteKeys() }));
  }, [db, run]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return (
    <>
      <PostForm onChanged={reload} />
      {error && <p className="error" role="alert">{error}</p>}
      {board?.posts.length === 0 && <p className="notice">아직 아무도 외치지 않았어요.</p>}
      {board?.posts.map((post) => (
        <PostItem key={post.id} post={post} deleteKey={board.deleteKeys[post.id]} onChanged={reload} />
      ))}
    </>
  );
}

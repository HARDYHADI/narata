"use client";

import { useCallback, useEffect, useState } from "react";
import { addComment, deleteComment, fetchComments } from "@/lib/balance/api";
import { choiceOf, LIMITS, memberName, type Choice, type Comment, type Game } from "@/lib/balance/model";
import { useAction } from "@/lib/balance/use-action";
import { useMember } from "./member-gate";

const TIME_FORMAT = new Intl.DateTimeFormat("ko-KR", { dateStyle: "short", timeStyle: "short" });

type CommentItemProps = { comment: Comment; choice: Choice | null; onChanged: () => Promise<void> };

function CommentItem({ comment, choice, onChanged }: CommentItemProps) {
  const { db, userId, names } = useMember();
  const { busy, error, run } = useAction();

  async function remove() {
    if (!window.confirm("댓글을 지울까요?")) return;
    if (await run(() => deleteComment(db, comment.id))) await onChanged();
  }

  return (
    <li>
      <p className="meta">
        {choice && <span className={`badge badge-${choice.toLowerCase()}`}>{choice}</span>}
        <b>{memberName(names, comment.userId)}</b>
        <time dateTime={comment.createdAt}>{TIME_FORMAT.format(new Date(comment.createdAt))}</time>
        {comment.userId === userId && (
          <button type="button" className="btn text" disabled={busy} onClick={remove}>삭제</button>
        )}
      </p>
      <p className="body">{comment.body}</p>
      {error && <p className="error" role="alert">{error}</p>}
    </li>
  );
}

function CommentForm({ gameId, onChanged }: { gameId: string; onChanged: () => Promise<void> }) {
  const { db } = useMember();
  const { busy, error, run } = useAction();
  const [body, setBody] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!body.trim()) return;
    if (await run(() => addComment(db, gameId, body))) {
      setBody("");
      await onChanged();
    }
  }

  return (
    <>
      <form className="comment-form" onSubmit={submit}>
        <textarea
          aria-label="댓글 내용"
          placeholder="왜 그걸 골랐는지 변명해보세요"
          rows={2}
          maxLength={LIMITS.comment}
          value={body}
          onChange={(event) => setBody(event.target.value)}
        />
        <button type="submit" className="btn primary" disabled={busy || !body.trim()}>등록</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}

export default function CommentSection({ game }: { game: Game }) {
  const { db } = useMember();
  const { error, run } = useAction();
  const [comments, setComments] = useState<Comment[]>([]);
  const reload = useCallback(async () => {
    await run(async () => setComments(await fetchComments(db, game.id)));
  }, [db, game.id, run]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return (
    <section className="card" aria-label="댓글">
      <h2>댓글 {comments.length}</h2>
      <ul className="comments">
        {comments.map((comment) => (
          <CommentItem
            key={comment.id}
            comment={comment}
            choice={choiceOf(game.votes, comment.userId)}
            onChanged={reload}
          />
        ))}
      </ul>
      {error && <p className="error" role="alert">{error}</p>}
      <CommentForm gameId={game.id} onChanged={reload} />
    </section>
  );
}

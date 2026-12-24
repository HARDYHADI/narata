"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { deleteGame, fetchGame } from "@/lib/balance/api";
import { choiceOf, memberName, type Game } from "@/lib/balance/model";
import { useAction } from "@/lib/balance/use-action";
import CommentSection from "./comment-section";
import { useMember } from "./member-gate";
import VoteBoard from "./vote-board";

export default function GameDetail({ id }: { id: string }) {
  const { db, userId, names } = useMember();
  const { busy, error, run } = useAction();
  const router = useRouter();
  /** undefined: 불러오는 중, null: 없는 문제 */
  const [game, setGame] = useState<Game | null>();
  const reload = useCallback(async () => setGame(await fetchGame(db, id)), [db, id]);

  useEffect(() => {
    void run(reload);
  }, [run, reload]);

  async function remove() {
    if (!window.confirm("문제와 댓글이 모두 지워져요. 지울까요?")) return;
    if (await run(() => deleteGame(db, id))) router.replace("/");
  }

  if (error && !game) return <p className="notice error" role="alert">{error}</p>;
  if (game === undefined) return <p className="notice">불러오는 중...</p>;
  if (game === null) return <p className="notice">없는 문제예요. <Link href="/">목록으로</Link></p>;

  return (
    <>
      <article className="card">
        <p className="meta">
          {memberName(names, game.authorId)}의 문제
          {game.authorId === userId && (
            <button type="button" className="btn text" disabled={busy} onClick={remove}>문제 삭제</button>
          )}
        </p>
        <h1>{game.question}</h1>
        <VoteBoard game={game} onVoted={reload} />
        {error && <p className="error" role="alert">{error}</p>}
      </article>
      {choiceOf(game.votes, userId) ? (
        <CommentSection game={game} />
      ) : (
        <p className="notice">고르면 결과와 댓글이 열려요.</p>
      )}
    </>
  );
}

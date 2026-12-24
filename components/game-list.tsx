"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { fetchGames } from "@/lib/balance/api";
import { choiceOf, memberName, type Game } from "@/lib/balance/model";
import { useAction } from "@/lib/balance/use-action";
import InviteLink from "./invite-link";
import { useMember } from "./member-gate";
import NewGameForm from "./new-game-form";
import VoteBoard from "./vote-board";

export default function GameList() {
  const { db, userId, names } = useMember();
  const { error, run } = useAction();
  const [games, setGames] = useState<Game[] | null>(null);
  const reload = useCallback(async () => setGames(await fetchGames(db)), [db]);

  useEffect(() => {
    void run(reload);
  }, [run, reload]);

  return (
    <>
      <InviteLink />
      <NewGameForm onCreated={reload} />
      {error && <p className="error" role="alert">{error}</p>}
      {games?.length === 0 && <p className="notice">아직 문제가 없어요. 첫 문제를 내보세요.</p>}
      {games?.map((game) => (
        <article key={game.id} className="card">
          <p className="meta">{memberName(names, game.authorId)}의 문제</p>
          <h2><Link href={`/games/${game.id}`}>{game.question}</Link></h2>
          <VoteBoard game={game} onVoted={reload} />
          <p className="meta">
            {choiceOf(game.votes, userId) ? (
              <Link href={`/games/${game.id}`}>댓글 {game.commentCount}개</Link>
            ) : (
              "고르면 결과와 댓글이 열려요"
            )}
          </p>
        </article>
      ))}
    </>
  );
}

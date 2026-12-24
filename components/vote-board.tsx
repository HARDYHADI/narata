"use client";

import { castVote } from "@/lib/balance/api";
import { choiceOf, memberName, percentages, type Choice, type Game } from "@/lib/balance/model";
import { useAction } from "@/lib/balance/use-action";
import { useMember } from "./member-gate";

const CHOICES: Choice[] = ["A", "B"];

export default function VoteBoard({ game, onVoted }: { game: Game; onVoted: () => Promise<void> }) {
  const { db, userId, names } = useMember();
  const { busy, error, run } = useAction();
  const mine = choiceOf(game.votes, userId);
  const percent = percentages(game.votes);

  function vote(choice: Choice) {
    if (choice === mine) return;
    void run(async () => {
      await castVote(db, game.id, choice);
      await onVoted();
    });
  }

  return (
    <>
      <div className="options">
        {CHOICES.map((choice) => (
          <button
            key={choice}
            type="button"
            className={`option option-${choice.toLowerCase()}`}
            aria-pressed={mine === choice}
            disabled={busy}
            onClick={() => vote(choice)}
          >
            {mine && <span className="fill" style={{ width: `${percent[choice]}%` }} />}
            <span className="option-text">{choice === "A" ? game.optionA : game.optionB}</span>
            {mine && (
              <span className="result">
                <b>{percent[choice]}%</b>{" "}
                {game.votes
                  .filter((entry) => entry.choice === choice)
                  .map((entry) => memberName(names, entry.userId))
                  .join(", ")}
              </span>
            )}
          </button>
        ))}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}

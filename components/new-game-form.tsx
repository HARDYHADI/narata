"use client";

import { useState } from "react";
import { createGame } from "@/lib/balance/api";
import { LIMITS, newGameError, type NewGame } from "@/lib/balance/model";
import { useAction } from "@/lib/balance/use-action";
import { useMember } from "./member-gate";

const EMPTY: NewGame = { question: "", optionA: "", optionB: "" };
const FIELDS: { key: keyof NewGame; label: string; placeholder: string; max: number }[] = [
  { key: "question", label: "질문", placeholder: "평생 하나만 먹는다면?", max: LIMITS.question },
  { key: "optionA", label: "선택지 A", placeholder: "라면", max: LIMITS.option },
  { key: "optionB", label: "선택지 B", placeholder: "치킨", max: LIMITS.option },
];

export default function NewGameForm({ onCreated }: { onCreated: () => Promise<void> }) {
  const { db } = useMember();
  const { busy, error, setError, run } = useAction();
  const [draft, setDraft] = useState(EMPTY);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const invalid = newGameError(draft);
    if (invalid) return setError(invalid);
    if (await run(() => createGame(db, draft))) {
      setDraft(EMPTY);
      await run(onCreated);
    }
  }

  return (
    <form className="card new-game" onSubmit={submit}>
      {FIELDS.map(({ key, label, placeholder, max }) => (
        <label key={key} className={`field-${key}`}>
          {label}
          <input
            value={draft[key]}
            maxLength={max}
            placeholder={placeholder}
            onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}
          />
        </label>
      ))}
      <button type="submit" className="btn primary" disabled={busy}>문제 내기</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}

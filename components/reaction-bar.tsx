"use client";

import { EMOJIS, setReaction, type BambooPost, type Emoji } from "@/lib/bamboo/api";
import { useAction } from "@/lib/balance/use-action";
import { useMember } from "./member-gate";

const EMOJI_LABELS: Record<Emoji, string> = { "😂": "웃겨요", "😢": "슬퍼요", "🔥": "화끈해요" };

export default function ReactionBar({ post, onChanged }: { post: BambooPost; onChanged: () => Promise<void> }) {
  const { db } = useMember();
  const { busy, error, run } = useAction();

  async function toggle(emoji: Emoji) {
    if (await run(() => setReaction(db, post.id, emoji, !post.reactions[emoji].mine))) await onChanged();
  }

  return (
    <>
      <div className="reactions">
        {EMOJIS.map((emoji) => {
          const { total, mine } = post.reactions[emoji];
          return (
            <button
              key={emoji}
              type="button"
              className="reaction"
              aria-label={`${EMOJI_LABELS[emoji]} ${total}`}
              aria-pressed={mine}
              disabled={busy}
              onClick={() => toggle(emoji)}
            >
              {emoji} {total > 0 && total}
            </button>
          );
        })}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}

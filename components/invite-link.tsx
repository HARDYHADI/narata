"use client";

import { useState } from "react";
import { inviteUrl } from "@/lib/auth/invite";
import { createInvite } from "@/lib/balance/api";
import { useAction } from "@/lib/balance/use-action";
import { useMember } from "./member-gate";

const COPY_FAILURE = "복사하지 못했어요. 링크를 길게 눌러 직접 복사해주세요.";

export default function InviteLink() {
  const { db } = useMember();
  const { busy, error, setError, run } = useAction();
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function create() {
    await run(async () => {
      setLink(inviteUrl(await createInvite(db)));
      setCopied(false);
    });
  }

  async function copy(text: string) {
    const succeeded = await run(() => navigator.clipboard.writeText(text));
    setCopied(succeeded);
    if (!succeeded) setError(COPY_FAILURE);
  }

  return (
    <section className="card" aria-label="친구 초대">
      {link ? (
        <>
          <div className="invite-row">
            <input aria-label="초대 링크" value={link} readOnly onFocus={(event) => event.target.select()} />
            <button type="button" className="btn primary" disabled={busy} onClick={() => copy(link)}>
              {copied ? "복사했어요" : "복사"}
            </button>
          </div>
          <p className="meta">이 링크를 받은 사람은 누구나 들어올 수 있어요. 카톡에서 열면 로그인이 막힐 수 있으니 사파리나 크롬으로 열라고 알려주세요.</p>
        </>
      ) : (
        <button type="button" className="btn primary" disabled={busy} onClick={create}>초대 링크 만들기</button>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}

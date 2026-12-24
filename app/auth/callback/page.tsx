"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { safeNextPath } from "@/lib/auth/safe-next";
import { getSupabaseClient } from "@/lib/supabase/client";

// This app uses supabase-js's default *implicit* OAuth flow (no @supabase/ssr,
// no server-side cookies), so Google redirects here with the session tokens
// in the URL fragment (#access_token=...) rather than a `code` query param.
// Fragments are never sent to the server, so this must be a client page —
// a route.ts handler could not read them. The Supabase client parses that
// fragment and persists the session automatically on initialization; calling
// getSession() below awaits that initialization before resolving.
// See: https://supabase.com/docs/guides/auth/sessions/implicit-flow

/** 로그인을 마무리하고 원래 화면으로 보낸다. 실패하면 안내 문구를 돌려준다. */
function useFinishLogin(): string | null {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function finish() {
      const supabase = getSupabaseClient();
      if (!supabase) return setError("로그인 설정이 아직 완료되지 않았어요.");

      const nextPath = safeNextPath(new URLSearchParams(window.location.search).get("next"));
      const { data, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) console.error(sessionError);
      if (cancelled) return;
      if (data.session) router.replace(nextPath);
      else setError("다시 시도해주세요.");
    }
    void finish();
    return () => {
      cancelled = true;
    };
  }, [router]);

  return error;
}

export default function AuthCallbackPage() {
  const error = useFinishLogin();

  return (
    <main>
      <div className="card auth-card">
        {error ? (
          <>
            <h1>로그인에 실패했어요</h1>
            <p>{error}</p>
            <Link href="/login" className="btn primary">다시 시도하기</Link>
          </>
        ) : (
          <p>로그인 처리 중입니다...</p>
        )}
      </div>
    </main>
  );
}

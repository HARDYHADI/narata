"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { safeNextPath } from "@/lib/auth/safe-next";
import { getSupabaseClient } from "@/lib/supabase/client";

function readNext(): string {
  return safeNextPath(new URLSearchParams(window.location.search).get("next"));
}

/** 이미 로그인했으면 원래 가려던 곳으로 보낸다. 확인하는 동안 true. */
function useRedirectIfSignedIn(): boolean {
  const router = useRouter();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function check() {
      const result = await getSupabaseClient()?.auth.getUser();
      // 세션이 없는 것은 비로그인 방문자의 정상 상태라 기록하지 않는다.
      if (result?.error && !isAuthSessionMissingError(result.error)) console.error(result.error);
      if (cancelled) return;
      if (result?.data.user) router.replace(readNext());
      else setChecking(false);
    }
    void check();
    return () => {
      cancelled = true;
    };
  }, [router]);

  return checking;
}

function useGoogleLogin() {
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    const supabase = getSupabaseClient();
    if (!supabase) return setError("로그인 설정이 아직 완료되지 않았어요. 잠시 후 다시 시도해주세요.");

    setStarting(true);
    setError(null);
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(readNext())}`,
      },
    });
    // 성공하면 브라우저가 구글 동의 화면으로 떠난다.
    if (oauthError) {
      console.error(oauthError);
      setStarting(false);
      setError("구글 로그인을 시작하지 못했어요. 잠시 후 다시 시도해주세요.");
    }
  }

  return { starting, error, start };
}

export default function LoginPage() {
  const checking = useRedirectIfSignedIn();
  const { starting, error, start } = useGoogleLogin();
  if (checking) return null;

  return (
    <main>
      <div className="card auth-card">
        <Link href="/" className="logo">narata</Link>
        <h1>로그인</h1>
        <p>친구 명단에 있는 구글 계정으로 로그인해주세요.</p>
        <button type="button" className="btn primary" onClick={start} disabled={starting}>
          {starting ? "이동 중..." : "Google로 계속하기"}
        </button>
        {error && <p className="error" role="alert">{error}</p>}
      </div>
    </main>
  );
}

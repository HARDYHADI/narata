"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { clearInvite, readInvite } from "@/lib/auth/invite";
import { fetchMemberNames, joinAsMember } from "@/lib/balance/api";
import type { MemberNames } from "@/lib/balance/model";
import { useAction } from "@/lib/balance/use-action";
import { getSupabaseClient } from "@/lib/supabase/client";
import Sidebar from "./sidebar";

type Member = { db: SupabaseClient; userId: string; names: MemberNames };
type GateState =
  | { status: "loading" | "signed-out" | "not-member" | "error" }
  | { status: "member"; member: Member };

const MemberContext = createContext<Member | null>(null);

export function useMember(): Member {
  const member = useContext(MemberContext);
  if (!member) throw new Error("useMember must be used inside MemberGate");
  return member;
}

/** undefined: 확인 중, null: 로그아웃 상태 */
function useUserId(db: SupabaseClient | null): string | null | undefined {
  const [userId, setUserId] = useState<string | null>();
  useEffect(() => {
    if (!db) return;
    const { data } = db.auth.onAuthStateChange((_event, session) => setUserId(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, [db]);
  return userId;
}

async function loadGateState(db: SupabaseClient, userId: string): Promise<GateState> {
  if (!(await joinAsMember(db, readInvite()))) return { status: "not-member" };
  clearInvite();
  return { status: "member", member: { db, userId, names: await fetchMemberNames(db) } };
}

function useGateState(db: SupabaseClient | null): GateState {
  const userId = useUserId(db);
  const [state, setState] = useState<GateState>({ status: "loading" });
  useEffect(() => {
    if (!db) return setState({ status: "error" });
    if (userId === undefined) return;
    if (userId === null) return setState({ status: "signed-out" });
    let cancelled = false;
    setState({ status: "loading" });
    loadGateState(db, userId)
      .catch((cause): GateState => {
        console.error(cause);
        return { status: "error" };
      })
      .then((next) => {
        if (!cancelled) setState(next);
      });
    return () => {
      cancelled = true;
    };
  }, [db, userId]);
  return state;
}

function GateMessage({ status }: { status: Exclude<GateState["status"], "member"> }) {
  const router = useRouter();
  if (status === "loading") return <p className="notice">불러오는 중...</p>;
  if (status === "not-member") {
    return <p className="notice">초대받은 친구만 들어올 수 있어요. 받은 초대 링크를 다시 열어주세요.</p>;
  }
  if (status === "error") {
    return <p className="notice error" role="alert">불러오지 못했어요. 새로고침해주세요.</p>;
  }
  const { pathname, search } = window.location;
  return (
    <div className="notice">
      <h1>친구들끼리 하는 밸런스 게임</h1>
      <p>일단 골라야 남들이 뭘 골랐는지 보여요.</p>
      {!readInvite() && <p>처음 오셨다면 친구에게 받은 초대 링크로 들어와주세요.</p>}
      <button
        type="button"
        className="btn primary"
        onClick={() => router.push(`/login?next=${encodeURIComponent(pathname + search)}`)}
      >
        로그인하고 시작하기
      </button>
    </div>
  );
}

/** supabase-js 는 서버 요청이 실패해도 이 기기의 로그인은 지운다. 남을 수 있는 건 다른 기기의 로그인이다. */
const SIGN_OUT_FAILURE = "로그아웃을 서버에 전하지 못했어요. 다른 기기에는 로그인이 남아 있을 수 있어요.";

type HeaderProps = { db: SupabaseClient | null; state: GateState; menuOpen: boolean; onToggleMenu: () => void };

function Header({ db, state, menuOpen, onToggleMenu }: HeaderProps) {
  const { busy, error, setError, run } = useAction();
  const signedIn = state.status === "member" || state.status === "not-member";

  async function signOut(client: SupabaseClient) {
    const succeeded = await run(async () => {
      const { error: signOutError } = await client.auth.signOut();
      if (signOutError) throw signOutError;
    });
    if (!succeeded) setError(SIGN_OUT_FAILURE);
  }

  return (
    <header className="header">
      {state.status === "member" && (
        <button
          type="button"
          className="btn text menu-toggle"
          aria-expanded={menuOpen}
          aria-controls="sidebar"
          onClick={onToggleMenu}
        >
          메뉴
        </button>
      )}
      <Link href="/" className="logo">narata</Link>
      {state.status === "member" && <span className="me">{state.member.names[state.member.userId]}</span>}
      {db && signedIn && (
        <button type="button" className="btn text" disabled={busy} onClick={() => signOut(db)}>로그아웃</button>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </header>
  );
}

export default function MemberGate({ children }: { children: React.ReactNode }) {
  const [db] = useState(getSupabaseClient);
  const state = useGateState(db);
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  return (
    <>
      <Header db={db} state={state} menuOpen={menuOpen} onToggleMenu={() => setMenuOpen(!menuOpen)} />
      {state.status === "member" ? (
        <div className="with-sidebar">
          <Sidebar open={menuOpen} onClose={closeMenu} />
          <main>
            <MemberContext.Provider value={state.member}>{children}</MemberContext.Provider>
          </main>
        </div>
      ) : (
        <main>
          <GateMessage status={state.status} />
        </main>
      )}
    </>
  );
}

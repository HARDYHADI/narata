const INVITE_PARAM = "invite";

/** 초대 링크(`/?invite=코드`)로 들어왔으면 그 코드. */
export function readInvite(): string | null {
  return new URLSearchParams(window.location.search).get(INVITE_PARAM);
}

/** 친구에게 보낼 초대 링크. */
export function inviteUrl(code: string): string {
  return `${window.location.origin}/?${INVITE_PARAM}=${encodeURIComponent(code)}`;
}

/** 등록이 끝난 뒤 주소창에서 초대 코드를 지운다. 화면을 공유할 때 코드가 새지 않게 한다. */
export function clearInvite(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has(INVITE_PARAM)) return;
  url.searchParams.delete(INVITE_PARAM);
  window.history.replaceState(null, "", url.pathname + url.search);
}

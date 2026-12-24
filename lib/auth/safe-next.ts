const PLACEHOLDER_ORIGIN = "http://internal.invalid";

/** 로그인 후 이동할 경로. 외부 사이트로 나가는 값(`//evil.com`, `/\evil.com`)은 홈으로 돌린다. */
export function safeNextPath(next: string | null): string {
  if (!next?.startsWith("/") || !URL.canParse(next, PLACEHOLDER_ORIGIN)) return "/";
  const url = new URL(next, PLACEHOLDER_ORIGIN);
  if (url.origin !== PLACEHOLDER_ORIGIN || url.pathname.startsWith("//")) return "/";
  return url.pathname + url.search;
}

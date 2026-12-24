const STORAGE_KEY = "bamboo-delete-keys";

/** 이 브라우저에서 쓴 글의 삭제 키. 글 id 로 찾는다. */
export function readDeleteKeys(): Record<string, string> {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
}

export function saveDeleteKey(id: string, deleteKey: string): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...readDeleteKeys(), [id]: deleteKey }));
}

export function forgetDeleteKey(id: string): void {
  const { [id]: _removed, ...rest } = readDeleteKeys();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rest));
}

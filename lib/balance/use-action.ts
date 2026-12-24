import { useCallback, useState } from "react";

const FAILURE_MESSAGE = "처리하지 못했어요. 잠시 후 다시 시도해주세요.";

/** 저장·삭제 요청의 진행 상태와 실패 안내를 한곳에서 다룬다. 성공하면 true. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async (action: () => Promise<void>): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      await action();
      return true;
    } catch (cause) {
      console.error(cause);
      setError(FAILURE_MESSAGE);
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  return { busy, error, setError, run };
}

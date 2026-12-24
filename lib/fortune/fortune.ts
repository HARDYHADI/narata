import { LOVE, LUCKY_ITEMS, OVERALL, type Overall } from "./messages";

export type Fortune = { overall: Overall; love: string; luckyItem: string };

const DAY_MS = 24 * 60 * 60 * 1000;
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** 한국 시간 자정마다 1씩 늘어나는 날짜 번호. */
function koreanDayNumber(now: Date): number {
  return Math.floor((now.getTime() + KST_OFFSET_MS) / DAY_MS);
}

/** 문자열을 고르게 흩어진 양의 정수로 바꾼다(FNV-1a). */
function hash(text: string): number {
  let value = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) {
    value = Math.imul(value ^ text.charCodeAt(index), 0x01000193) >>> 0;
  }
  return value;
}

/** 사람마다 다른 곳에서 시작해 하루에 한 칸씩 넘긴다. 목록을 다 돌기 전에는 같은 문구가 다시 나오지 않는다. */
function pick<T>(items: T[], seed: string, day: number): T {
  return items[(hash(seed) + day) % items.length];
}

/** 같은 사람은 한국 시간으로 하루 동안 같은 운세를 본다. */
export function fortuneOf(userId: string, now: Date): Fortune {
  const day = koreanDayNumber(now);
  return {
    overall: pick(OVERALL, `overall:${userId}`, day),
    love: pick(LOVE, `love:${userId}`, day),
    luckyItem: pick(LUCKY_ITEMS, `item:${userId}`, day),
  };
}

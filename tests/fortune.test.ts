import assert from "node:assert/strict";
import { test } from "node:test";
import { fortuneOf } from "../lib/fortune/fortune";
import { LOVE, LUCKY_ITEMS, OVERALL } from "../lib/fortune/messages";

const DAY_MS = 24 * 60 * 60 * 1000;
const START = new Date("2026-12-24T00:00:00+09:00");
const after = (days: number) => new Date(START.getTime() + days * DAY_MS);

test("운세는 한국 시간으로 하루 동안 같고 자정에 바뀐다", () => {
  const morning = fortuneOf("u1", START);
  assert.deepEqual(fortuneOf("u1", new Date("2026-12-24T23:59:59+09:00")), morning);
  const nextDay = fortuneOf("u1", new Date("2026-12-25T00:00:00+09:00"));
  assert.notEqual(nextDay.overall.text, morning.overall.text);
  assert.notEqual(nextDay.love, morning.love);
  assert.notEqual(nextDay.luckyItem, morning.luckyItem);
});

test("목록을 다 돌기 전에는 같은 문구가 반복되지 않는다", () => {
  const seen = OVERALL.map((_, day) => fortuneOf("u1", after(day)).overall.text);
  assert.equal(new Set(seen).size, OVERALL.length);
});

test("사람마다 운세가 다르게 섞인다", () => {
  const fortunes = Array.from({ length: 6 }, (_, index) => JSON.stringify(fortuneOf(`user-${index}`, START)));
  assert.equal(new Set(fortunes).size, 6);
});

test("운세 문구에 중복이 없다", () => {
  for (const list of [OVERALL.map(({ text }) => text), LOVE, LUCKY_ITEMS]) {
    assert.equal(new Set(list).size, list.length);
  }
});

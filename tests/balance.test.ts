import assert from "node:assert/strict";
import { test } from "node:test";
import { safeNextPath } from "../lib/auth/safe-next";
import { choiceOf, newGameError, percentages, type Vote } from "../lib/balance/model";

const votes = (choices: string): Vote[] =>
  [...choices].map((choice, index) => ({ userId: `user${index}`, choice: choice as Vote["choice"] }));

test("비율의 합은 항상 100이다", () => {
  assert.deepEqual(percentages(votes("AAB")), { A: 67, B: 33 });
  assert.deepEqual(percentages(votes("B")), { A: 0, B: 100 });
  assert.deepEqual(percentages([]), { A: 0, B: 0 });
});

test("내 선택을 찾고, 없으면 null 이다", () => {
  assert.equal(choiceOf(votes("AB"), "user1"), "B");
  assert.equal(choiceOf(votes("AB"), "user9"), null);
});

test("빈 칸과 똑같은 선택지를 거른다", () => {
  assert.ok(newGameError({ question: " ", optionA: "a", optionB: "b" }));
  assert.ok(newGameError({ question: "q", optionA: "a", optionB: " a " }));
  assert.equal(newGameError({ question: "q", optionA: "a", optionB: "b" }), null);
});

test("로그인 후 외부 사이트로 나가지 않는다", () => {
  for (const unsafe of [null, "https://evil.com", "//evil.com", "/\\evil.com", "/\t/evil.com", "/x/..//evil.com", "//"]) {
    assert.equal(safeNextPath(unsafe), "/", String(unsafe));
  }
  assert.equal(safeNextPath("/games/1?x=2"), "/games/1?x=2");
});

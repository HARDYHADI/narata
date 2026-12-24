export type Choice = "A" | "B";
export type Vote = { userId: string; choice: Choice };
export type Game = {
  id: string;
  authorId: string;
  question: string;
  optionA: string;
  optionB: string;
  createdAt: string;
  votes: Vote[];
  commentCount: number;
};
export type Comment = { id: string; userId: string; body: string; createdAt: string };
export type NewGame = Pick<Game, "question" | "optionA" | "optionB">;
export type MemberNames = Record<string, string>;

export const LIMITS = { question: 100, option: 60, comment: 500 } as const;
/** 이름 목록을 받은 뒤에 가입한 사람. 새로고침하면 이름이 나온다. */
const UNKNOWN_MEMBER = "새 친구";

export function memberName(names: MemberNames, userId: string): string {
  return names[userId] ?? UNKNOWN_MEMBER;
}

export function choiceOf(votes: Vote[], userId: string): Choice | null {
  return votes.find((vote) => vote.userId === userId)?.choice ?? null;
}

/** 두 비율의 합이 항상 100이 되도록 B는 나머지로 계산한다. */
export function percentages(votes: Vote[]): Record<Choice, number> {
  if (votes.length === 0) return { A: 0, B: 0 };
  const countA = votes.filter((vote) => vote.choice === "A").length;
  const A = Math.round((countA / votes.length) * 100);
  return { A, B: 100 - A };
}

export function newGameError(game: NewGame): string | null {
  const [question, optionA, optionB] = [game.question, game.optionA, game.optionB].map((text) => text.trim());
  if (!question || !optionA || !optionB) return "질문과 선택지 두 개를 모두 적어주세요.";
  if (optionA === optionB) return "선택지 두 개가 똑같아요.";
  return null;
}

import "./dom";
import assert from "node:assert/strict";
import { after, afterEach, beforeEach, mock, test } from "node:test";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import AuthCallbackPage from "../app/auth/callback/page";
import LoginPage from "../app/login/page";
import BambooBoard from "../components/bamboo-board";
import FortuneCard from "../components/fortune-card";
import GameDetail from "../components/game-detail";
import GameList from "../components/game-list";
import MemberGate from "../components/member-gate";
import { getSupabaseClient } from "../lib/supabase/client";
import { FakeBackend, FRIEND, INVITE, ME, seedSession } from "./fake-backend";

let backend: FakeBackend;
let replace: ReturnType<typeof mock.fn>;
let push: ReturnType<typeof mock.fn>;

beforeEach(() => {
  backend = new FakeBackend();
  backend.install();
  seedSession(true);
  replace = mock.fn();
  push = mock.fn();
  visit("/");
  window.confirm = () => true;
});
afterEach(() => {
  cleanup();
  mock.restoreAll();
});

// 로그인 상태 동기화 채널이 열려 있으면 테스트 프로세스가 끝나지 않는다.
after(async () => {
  await getSupabaseClient()?.auth.dispose();
  window.close();
});

const visit = (path: string) => window.history.replaceState(null, "", path);

function open(page: React.ReactNode) {
  const router = { replace, push, refresh() {}, back() {}, forward() {}, prefetch() {} };
  return render(
    <AppRouterContext.Provider value={router as never}>
      <PathnameContext.Provider value={window.location.pathname}>{page}</PathnameContext.Provider>
    </AppRouterContext.Provider>
  );
}
const openList = () => open(<MemberGate><GameList /></MemberGate>);
const openDetail = (id = "g1") => open(<MemberGate><GameDetail id={id} /></MemberGate>);
const button = (name: RegExp | string) => screen.findByRole("button", { name });
const click = async (name: RegExp | string) => fireEvent.click(await button(name));
const muteExpectedErrors = () => mock.method(console, "error", () => {});

test("비로그인이면 로그인 안내만 보인다", async () => {
  seedSession(false);
  openList();
  await button("로그인하고 시작하기");
  assert.equal(screen.queryByText("평생 하나만?"), null);
});

test("초대 링크로 들어오면 등록되고, 주소에서 초대 코드가 사라진다", async () => {
  backend.joined = false;
  visit(`/?invite=${INVITE}`);
  openList();
  await screen.findByText("평생 하나만?");
  assert.equal(backend.joined, true);
  await screen.findByText("민수");
  assert.equal(window.location.pathname + window.location.search, "/");
});

test("이미 등록된 멤버는 초대 링크 없이 들어온다", async () => {
  openList();
  await screen.findByText("평생 하나만?");
});

test("초대 링크가 없거나 틀리거나 구글 계정이 아니면 막고 로그아웃은 열어둔다", async () => {
  for (const [path, isGoogleAccount] of [["/", true], ["/?invite=wrong", true], [`/?invite=${INVITE}`, false]] as const) {
    backend.joined = false;
    backend.isGoogleAccount = isGoogleAccount;
    visit(path);
    openList();
    await screen.findByText(/초대받은 친구만/);
    await button("로그아웃");
    assert.equal(screen.queryByText("평생 하나만?"), null);
    cleanup();
  }
});

test("로그인 전 초대 링크 안내는 링크 없이 온 사람에게만 보인다", async () => {
  seedSession(false);
  openList();
  await screen.findByText(/처음 오셨다면/);
  cleanup();
  visit(`/?invite=${INVITE}`);
  openList();
  await button("로그인하고 시작하기");
  assert.equal(screen.queryByText(/처음 오셨다면/), null);
});

function mockClipboard(writeText: (text: string) => Promise<void>) {
  const write = mock.fn(writeText);
  Object.defineProperty(navigator, "clipboard", { value: { writeText: write }, configurable: true });
  return write;
}

test("초대 링크를 만들고 복사한다", async () => {
  const write = mockClipboard(async () => {});
  openList();
  await click("초대 링크 만들기");
  const input = (await screen.findByLabelText("초대 링크")) as HTMLInputElement;
  assert.equal(input.value, "http://localhost/?invite=made-1");
  await click("복사");
  await button("복사했어요");
  assert.deepEqual(write.mock.calls[0].arguments, [input.value]);
});

test("복사가 막히면 알리고 링크는 남겨 직접 복사하게 한다", async () => {
  muteExpectedErrors();
  mockClipboard(async () => { throw new Error("권한 없음"); });
  openList();
  await click("초대 링크 만들기");
  await click("복사");
  assert.match((await screen.findByRole("alert")).textContent!, /직접 복사해주세요/);
  await screen.findByLabelText("초대 링크");
  await button("복사");
});

test("초대 링크를 만들지 못하면 알리고 다시 누를 수 있다", async () => {
  muteExpectedErrors();
  backend.failing = "create_balance_invite";
  openList();
  await click("초대 링크 만들기");
  assert.match((await screen.findByRole("alert")).textContent!, /처리하지 못했어요/);
  assert.equal(((await button("초대 링크 만들기")) as HTMLButtonElement).disabled, false);
});

test("초대 코드는 로그인 화면, 구글, 콜백을 거쳐 원래 주소로 돌아온다", async () => {
  seedSession(false);
  visit(`/?invite=${INVITE}`);
  openList();
  await click("로그인하고 시작하기");
  const loginPath = String(push.mock.calls[0].arguments[0]);
  cleanup();

  visit(loginPath);
  const signIn = mockGoogleLogin(null);
  open(<LoginPage />);
  await click("Google로 계속하기");
  const [{ options }] = signIn.mock.calls[0].arguments as unknown as [{ options: { redirectTo: string } }];
  cleanup();

  seedSession(true);
  visit(options.redirectTo);
  open(<AuthCallbackPage />);
  await waitFor(() => assert.deepEqual(replace.mock.calls[0]?.arguments, [`/?invite=${INVITE}`]));
});

test("멤버 등록에 실패하면 오류를 알린다", async () => {
  muteExpectedErrors();
  backend.failing = "join_balance";
  openList();
  assert.match((await screen.findByRole("alert")).textContent!, /불러오지 못했어요/);
});

test("로그아웃하면 로그인 안내로 돌아간다", async () => {
  openList();
  await click("로그아웃");
  await button("로그인하고 시작하기");
});

test("로그아웃 요청이 실패하면 이 기기에서는 나가고, 실패를 기록하고 알린다", async () => {
  const logged = muteExpectedErrors();
  backend.failing = "logout";
  openList();
  await click("로그아웃");
  assert.match((await screen.findByRole("alert")).textContent!, /다른 기기에는 로그인이 남아/);
  assert.ok(logged.mock.callCount() > 0);
  await button("로그인하고 시작하기");
});

test("고르기 전엔 결과가 없고, 고르면 비율과 이름이 나온다", async () => {
  openList();
  await screen.findByText("고르면 결과와 댓글이 열려요");
  assert.equal(screen.queryByText(/%/), null);
  await click("라면");
  assert.equal((await button(/라면.*50%.*민수/)).getAttribute("aria-pressed"), "true");
  await button(/치킨.*50%.*영희/);
  await click(/치킨/);
  await button(/치킨.*100%/);
  assert.equal(backend.votes.filter((vote) => vote.user_id === ME).length, 1);
});

test("투표에 실패하면 오류를 알린다", async () => {
  muteExpectedErrors();
  backend.failing = "POST balance_vote";
  openList();
  await click("라면");
  assert.match((await screen.findByRole("alert")).textContent!, /처리하지 못했어요/);
});

test("문제를 내면 목록에 나오고, 빈 칸이면 저장하지 않는다", async () => {
  openList();
  await click("문제 내기");
  assert.match((await screen.findByRole("alert")).textContent!, /모두 적어주세요/);
  assert.equal(backend.games.length, 1);
  for (const [label, value] of [["질문", "여름 겨울?"], ["선택지 A", "여름"], ["선택지 B", "겨울"]]) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  await click("문제 내기");
  await screen.findByText("여름 겨울?");
});

test("댓글은 고른 뒤에 열리고, 쓰고 지울 수 있다", async () => {
  openDetail();
  await screen.findByText("고르면 결과와 댓글이 열려요.");
  assert.equal(screen.queryByText("치킨이지"), null);
  await click("라면");
  await screen.findByText("치킨이지");
  assert.equal(screen.queryByRole("button", { name: "삭제" }), null);
  fireEvent.change(screen.getByLabelText("댓글 내용"), { target: { value: "국물이지" } });
  await click("등록");
  await screen.findByText("국물이지");
  await click("삭제");
  await screen.findByRole("heading", { name: "댓글 1" });
  assert.deepEqual(backend.comments.map((comment) => comment.user_id), [FRIEND]);
});

test("댓글 등록에 실패하면 쓰던 글을 남긴다", async () => {
  muteExpectedErrors();
  backend.failing = "POST balance_comment";
  openDetail();
  await click("라면");
  const input = (await screen.findByLabelText("댓글 내용")) as HTMLTextAreaElement;
  fireEvent.change(input, { target: { value: "국물이지" } });
  await click("등록");
  await screen.findByRole("alert");
  assert.equal(input.value, "국물이지");
});

test("문제 삭제는 낸 사람만 할 수 있고, 지우면 목록으로 간다", async () => {
  openDetail();
  await screen.findByText("평생 하나만?");
  assert.equal(screen.queryByRole("button", { name: "문제 삭제" }), null);
  cleanup();
  backend.games[0].author_id = ME;
  openDetail();
  await click("문제 삭제");
  await waitFor(() => assert.equal(replace.mock.callCount(), 1));
  assert.equal(backend.games.length, 0);
  assert.deepEqual(replace.mock.calls[0].arguments, ["/"]);
});

test("없는 문제는 안내를 보여준다", async () => {
  openDetail("nope");
  await screen.findByText(/없는 문제예요/);
});

const openBamboo = () => {
  visit("/bamboo");
  return open(<MemberGate><BambooBoard /></MemberGate>);
};

test("사이드바에서 지금 보는 메뉴를 표시한다", async () => {
  for (const [path, current] of [["/", "밸런스 게임"], ["/games/g1", "밸런스 게임"], ["/bamboo", "대나무숲"], ["/fortune", "오늘의 운세"]]) {
    visit(path);
    open(<MemberGate>내용</MemberGate>);
    const links = await screen.findAllByRole("link", { name: /밸런스 게임|대나무숲|오늘의 운세/ });
    assert.deepEqual(links.map((link) => link.getAttribute("href")), ["/", "/bamboo", "/fortune"]);
    assert.deepEqual(links.filter((link) => link.getAttribute("aria-current")).map((link) => link.textContent), [current]);
    cleanup();
  }
});

test("메뉴 버튼으로 사이드바를 열고, 버튼·바깥·Esc 로 닫는다", async () => {
  openList();
  const toggle = await button("메뉴");
  const isOpen = () => toggle.getAttribute("aria-expanded") === "true";
  assert.equal(isOpen(), false);
  const closers = [
    () => fireEvent.click(toggle),
    () => fireEvent.click(screen.getByRole("button", { name: "메뉴 닫기" })),
    () => fireEvent.keyDown(window as never, { key: "Escape" }),
  ];
  for (const close of closers) {
    fireEvent.click(toggle);
    assert.equal(isOpen(), true);
    close();
    assert.equal(isOpen(), false);
  }
});

test("멤버가 아니면 사이드바가 없다", async () => {
  backend.joined = false;
  openBamboo();
  await screen.findByText(/초대받은 친구만/);
  assert.equal(screen.queryByRole("navigation"), null);
  assert.equal(screen.queryByText("사실 나 라면 싫어해"), null);
});

test("대나무숲에 이름 없이 글을 쓰고, 내가 쓴 글만 지울 수 있다", async () => {
  openBamboo();
  await screen.findByText("사실 나 라면 싫어해");
  assert.equal(screen.queryByRole("button", { name: "삭제" }), null);
  assert.equal(((await button("외치기")) as HTMLButtonElement).disabled, true);
  fireEvent.change(screen.getByLabelText("대나무숲 글"), { target: { value: "치킨도 싫어" } });
  await click("외치기");
  const post = (await screen.findByText("치킨도 싫어", { selector: ".post-body" })).closest("article")!;
  assert.doesNotMatch(post.textContent!, /민수/);
  await click("삭제");
  await waitFor(() => assert.ok(!screen.queryByText("치킨도 싫어")));
  assert.deepEqual(backend.posts.map((row) => row.id), ["p1"]);
  assert.equal(localStorage.getItem("bamboo-delete-keys"), "{}");
});

test("공감을 누르면 개수가 늘고, 다시 누르면 취소된다", async () => {
  openBamboo();
  assert.equal((await button("웃겨요 2")).getAttribute("aria-pressed"), "false");
  await click("웃겨요 2");
  assert.equal((await button("웃겨요 3")).getAttribute("aria-pressed"), "true");
  await click("화끈해요 0");
  await button("화끈해요 1");
  await click("웃겨요 3");
  assert.equal((await button("웃겨요 2")).getAttribute("aria-pressed"), "false");
  await button("화끈해요 1");
});

test("공감에 실패하면 알리고 개수를 바꾸지 않는다", async () => {
  muteExpectedErrors();
  backend.failing = "set_bamboo_reaction";
  openBamboo();
  await click("웃겨요 2");
  await screen.findByRole("alert");
  await button("웃겨요 2");
});

test("오늘의 운세를 내 이름으로 보여준다", async () => {
  visit("/fortune");
  open(<MemberGate><FortuneCard /></MemberGate>);
  await screen.findByRole("heading", { name: "민수의 오늘의 운세" });
  screen.getByRole("img", { name: /별 5개 중 [1-5]개/ });
  screen.getByText("연애운");
  screen.getByText("행운의 아이템");
});

test("대나무숲 글 등록에 실패하면 쓰던 글을 남긴다", async () => {
  muteExpectedErrors();
  backend.failing = "create_bamboo_post";
  openBamboo();
  const input = (await screen.findByLabelText("대나무숲 글")) as HTMLTextAreaElement;
  fireEvent.change(input, { target: { value: "비밀" } });
  await click("외치기");
  await screen.findByRole("alert");
  assert.equal(input.value, "비밀");
});

test("대나무숲을 불러오지 못하면 알린다", async () => {
  muteExpectedErrors();
  backend.failing = "GET bamboo_post";
  openBamboo();
  await screen.findByRole("alert");
  assert.equal(screen.queryByText(/아직 아무도/), null);
});

function mockGoogleLogin(error: Error | null) {
  const { auth } = getSupabaseClient()!;
  return mock.method(auth, "signInWithOAuth", async () => ({ data: { provider: "google", url: null }, error }) as never);
}

test("로그인 버튼은 보던 화면 주소를 로그인 화면에 넘긴다", async () => {
  seedSession(false);
  visit("/games/g1");
  openDetail();
  await click("로그인하고 시작하기");
  assert.deepEqual(push.mock.calls[0].arguments, ["/login?next=%2Fgames%2Fg1"]);
});

test("계정 확인이 실패하면 기록하고 로그인 버튼을 보여준다", async () => {
  const logged = muteExpectedErrors();
  backend.failing = "auth/v1/user";
  open(<LoginPage />);
  await button("Google로 계속하기");
  assert.equal(logged.mock.callCount(), 1);
});

test("비로그인 방문은 오류로 기록하지 않는다", async () => {
  const logged = muteExpectedErrors();
  seedSession(false);
  open(<LoginPage />);
  await button("Google로 계속하기");
  assert.equal(logged.mock.callCount(), 0);
});

test("구글 로그인은 보던 화면 주소를 콜백까지 가져간다", async () => {
  seedSession(false);
  visit("/login?next=%2Fgames%2Fg1");
  const signIn = mockGoogleLogin(null);
  open(<LoginPage />);
  await click("Google로 계속하기");
  assert.deepEqual(signIn.mock.calls[0].arguments, [
    { provider: "google", options: { redirectTo: "http://localhost/auth/callback?next=%2Fgames%2Fg1" } },
  ]);
});

test("구글 로그인을 시작하지 못하면 알리고 다시 누를 수 있다", async () => {
  muteExpectedErrors();
  seedSession(false);
  mockGoogleLogin(new Error("고장"));
  open(<LoginPage />);
  await click("Google로 계속하기");
  assert.match((await screen.findByRole("alert")).textContent!, /시작하지 못했어요/);
  assert.equal(((await button("Google로 계속하기")) as HTMLButtonElement).disabled, false);
});

test("이미 로그인했으면 로그인 화면에서 원래 화면으로 보낸다", async () => {
  visit("/login?next=%2Fgames%2Fg1");
  open(<LoginPage />);
  await waitFor(() => assert.deepEqual(replace.mock.calls[0]?.arguments, ["/games/g1"]));
});

test("콜백은 원래 화면으로 돌려보내고, 외부 주소면 홈으로 보낸다", async () => {
  for (const [next, expected] of [["/games/g1", "/games/g1"], ["//evil.com", "/"]]) {
    replace.mock.resetCalls();
    visit(`/auth/callback?next=${encodeURIComponent(next)}`);
    open(<AuthCallbackPage />);
    await waitFor(() => assert.deepEqual(replace.mock.calls[0]?.arguments, [expected]));
    cleanup();
  }
});

test("콜백에 로그인 정보가 없으면 실패를 알리고 이동하지 않는다", async () => {
  seedSession(false);
  visit("/auth/callback?next=%2Fgames%2Fg1");
  open(<AuthCallbackPage />);
  await screen.findByText("로그인에 실패했어요");
  await screen.findByRole("link", { name: "다시 시도하기" });
  assert.equal(replace.mock.callCount(), 0);
});

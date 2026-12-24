import GameList from "@/components/game-list";
import MemberGate from "@/components/member-gate";

export default function HomePage() {
  return (
    <MemberGate>
      <GameList />
    </MemberGate>
  );
}

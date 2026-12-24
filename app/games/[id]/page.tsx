import GameDetail from "@/components/game-detail";
import MemberGate from "@/components/member-gate";

export default async function GamePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <MemberGate>
      <GameDetail id={id} />
    </MemberGate>
  );
}

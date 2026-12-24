import MemberGate from "@/components/member-gate";

export default function MemberLayout({ children }: { children: React.ReactNode }) {
  return <MemberGate>{children}</MemberGate>;
}

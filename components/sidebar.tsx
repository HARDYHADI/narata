"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

const MENU = [
  { href: "/", label: "밸런스 게임", isCurrent: (path: string) => path === "/" || path.startsWith("/games/") },
  { href: "/bamboo", label: "대나무숲", isCurrent: (path: string) => path === "/bamboo" },
  { href: "/fortune", label: "오늘의 운세", isCurrent: (path: string) => path === "/fortune" },
];

/** 넓은 화면에서는 항상 보이고, 좁은 화면에서는 open 일 때만 왼쪽에서 덮는다. */
export default function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pathname = usePathname() ?? "";

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open, onClose]);

  return (
    <>
      {open && <button type="button" className="backdrop" aria-label="메뉴 닫기" onClick={onClose} />}
      <nav id="sidebar" className={open ? "sidebar open" : "sidebar"} aria-label="메뉴">
        {MENU.map(({ href, label, isCurrent }) => (
          <Link key={href} href={href} aria-current={isCurrent(pathname) ? "page" : undefined} onClick={onClose}>
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}

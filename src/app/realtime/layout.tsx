import Link from "next/link";

const navItems = [
  { href: "/realtime", label: "3-1. 아키텍처", icon: "🏗️" },
  { href: "/realtime/postgres-changes", label: "3-2. postgres_changes", icon: "🗄️" },
  { href: "/realtime/broadcast", label: "3-3. Broadcast", icon: "📡" },
  { href: "/realtime/presence", label: "3-3. Presence", icon: "👥" },
  { href: "/realtime/best-practices", label: "3-4. 주의사항", icon: "⚠️" },
];

export default function RealtimeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen">
      {/* 사이드바 */}
      <aside className="w-56 shrink-0 border-r border-zinc-800 bg-zinc-950 flex flex-col">
        <div className="p-4 border-b border-zinc-800">
          <Link
            href="/"
            className="flex items-center gap-2 text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
          >
            <svg
              className="w-3.5 h-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
            목록으로
          </Link>
          <p className="mt-3 text-sm font-semibold text-white">모듈 3: Realtime</p>
        </div>
        <nav className="flex-1 py-3">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
            >
              <span className="text-base">{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
      </aside>

      {/* 메인 콘텐츠 */}
      <main className="flex-1 overflow-auto">{children}</main>
    </div>
  );
}

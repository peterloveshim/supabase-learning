import Link from "next/link";

const modules = [
  {
    id: "3-1",
    title: "아키텍처 이해",
    desc: "WAL → Realtime Server → WebSocket 흐름과 3가지 기능 개요",
    href: "/realtime",
    time: "0.5h",
    icon: "🏗️",
    color: "from-violet-600 to-violet-800",
    border: "border-violet-700",
  },
  {
    id: "3-2",
    title: "postgres_changes",
    desc: "INSERT / UPDATE / DELETE 이벤트를 실시간으로 수신하는 실습",
    href: "/realtime/postgres-changes",
    time: "1.5h",
    icon: "🗄️",
    color: "from-emerald-600 to-emerald-800",
    border: "border-emerald-700",
  },
  {
    id: "3-3",
    title: "Broadcast & Presence",
    desc: "DB 저장 없는 실시간 메시징과 온라인 사용자 추적 실습",
    href: "/realtime/broadcast",
    time: "1.5h",
    icon: "📡",
    color: "from-sky-600 to-sky-800",
    border: "border-sky-700",
  },
  {
    id: "3-4",
    title: "실전 주의사항",
    desc: "채널 cleanup, 채널 중복 방지, 다중 테이블 구독 패턴",
    href: "/realtime/best-practices",
    time: "0.5h",
    icon: "⚠️",
    color: "from-amber-600 to-amber-800",
    border: "border-amber-700",
  },
];

export default function Home() {
  return (
    <main className="flex flex-col items-center min-h-screen px-6 py-16">
      {/* 헤더 */}
      <div className="text-center mb-16 max-w-2xl">
        <div className="inline-flex items-center gap-2 bg-zinc-800 border border-zinc-700 rounded-full px-4 py-1.5 text-sm text-zinc-400 mb-6">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          Supabase Realtime 학습
        </div>
        <h1 className="text-5xl font-bold tracking-tight text-white mb-4">
          모듈 3: Realtime
        </h1>
        <p className="text-lg text-zinc-400 leading-relaxed">
          PostgreSQL WAL을 기반으로 동작하는 Supabase Realtime의 세 가지 핵심
          기능을 단계별로 실습합니다.
        </p>
        <p className="mt-3 text-sm text-zinc-500">총 학습 시간: 4시간</p>
      </div>

      {/* 모듈 카드 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 w-full max-w-3xl">
        {modules.map((mod) => (
          <Link
            key={mod.id}
            href={mod.href}
            className={`group relative flex flex-col gap-3 rounded-xl border ${mod.border} bg-zinc-900 p-6 hover:bg-zinc-800 transition-all duration-200`}
          >
            <div className="flex items-start justify-between">
              <span className="text-3xl">{mod.icon}</span>
              <span className="text-xs text-zinc-500 font-mono bg-zinc-800 group-hover:bg-zinc-700 rounded-full px-2.5 py-1">
                {mod.time}
              </span>
            </div>
            <div>
              <div className="text-xs font-mono text-zinc-500 mb-1">
                {mod.id}
              </div>
              <h2 className="text-lg font-semibold text-white mb-1.5">
                {mod.title}
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed">{mod.desc}</p>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-zinc-500 group-hover:text-zinc-300 transition-colors mt-1">
              실습 시작
              <svg
                className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 5l7 7-7 7"
                />
              </svg>
            </div>
          </Link>
        ))}
      </div>

      {/* 환경 설정 안내 */}
      <div className="mt-12 w-full max-w-3xl rounded-xl border border-zinc-700 bg-zinc-900 p-6">
        <h3 className="text-sm font-semibold text-zinc-300 mb-3 flex items-center gap-2">
          <span>🔧</span> 시작 전 환경 설정
        </h3>
        <ol className="flex flex-col gap-2 text-sm text-zinc-400">
          <li className="flex gap-2">
            <span className="text-zinc-600 font-mono">1.</span>
            <span>
              <code className="text-emerald-400 bg-zinc-800 px-1.5 py-0.5 rounded text-xs">
                .env.local.example
              </code>{" "}
              을 복사해{" "}
              <code className="text-emerald-400 bg-zinc-800 px-1.5 py-0.5 rounded text-xs">
                .env.local
              </code>{" "}
              생성 후 Supabase 프로젝트 URL과 anon key 입력
            </span>
          </li>
          <li className="flex gap-2">
            <span className="text-zinc-600 font-mono">2.</span>
            <span>
              Supabase 대시보드 SQL Editor에서{" "}
              <code className="text-emerald-400 bg-zinc-800 px-1.5 py-0.5 rounded text-xs">
                posts
              </code>{" "}
              테이블 생성 (3-2 페이지에서 SQL 제공)
            </span>
          </li>
          <li className="flex gap-2">
            <span className="text-zinc-600 font-mono">3.</span>
            <span>
              Database → Replication 에서{" "}
              <code className="text-emerald-400 bg-zinc-800 px-1.5 py-0.5 rounded text-xs">
                posts
              </code>{" "}
              테이블 Realtime 활성화
            </span>
          </li>
        </ol>
      </div>
    </main>
  );
}

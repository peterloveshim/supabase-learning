import Link from "next/link";

const features = [
  {
    name: "postgres_changes",
    desc: "DB 변경사항 수신",
    detail:
      "INSERT / UPDATE / DELETE 이벤트를 PostgreSQL WAL(Write-Ahead Log)을 통해 실시간으로 수신합니다.",
    color: "text-emerald-400",
    bg: "bg-emerald-950 border-emerald-800",
    href: "/realtime/postgres-changes",
  },
  {
    name: "broadcast",
    desc: "클라이언트 간 메시지 전달",
    detail:
      "DB에 저장하지 않고 연결된 클라이언트 간에 직접 메시지를 전달합니다. 채팅, 커서 공유 등에 활용합니다.",
    color: "text-sky-400",
    bg: "bg-sky-950 border-sky-800",
    href: "/realtime/broadcast",
  },
  {
    name: "presence",
    desc: "온라인 사용자 추적",
    detail:
      "현재 채널에 접속 중인 사용자와 그 상태를 추적합니다. Figma의 실시간 커서처럼 동기화된 상태를 유지합니다.",
    color: "text-violet-400",
    bg: "bg-violet-950 border-violet-800",
    href: "/realtime/presence",
  },
];

export default function RealtimeOverviewPage() {
  return (
    <div className="p-8 max-w-3xl">
      <div className="mb-8">
        <span className="text-xs font-mono text-zinc-500">3-1</span>
        <h1 className="text-3xl font-bold text-white mt-1 mb-2">
          Realtime 아키텍처 이해
        </h1>
        <p className="text-zinc-400">
          Supabase Realtime이 동작하는 원리와 세 가지 핵심 기능을 파악합니다.
        </p>
      </div>

      {/* 아키텍처 다이어그램 */}
      <section className="mb-8">
        <h2 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider mb-4">
          데이터 흐름
        </h2>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-6">
          <div className="flex flex-col items-center gap-1 font-mono text-sm">
            <div className="flex flex-col items-center gap-1 w-full">
              <div className="bg-orange-950 border border-orange-700 rounded-lg px-6 py-3 text-center w-72">
                <div className="text-orange-400 font-semibold">PostgreSQL</div>
                <div className="text-orange-300 text-xs mt-1">
                  WAL (Write-Ahead Log)
                </div>
              </div>
              <div className="flex flex-col items-center text-zinc-600">
                <div className="w-px h-4 bg-zinc-700" />
                <div className="text-xs text-zinc-500 bg-zinc-800 border border-zinc-700 px-2 py-0.5 rounded">
                  변경 감지
                </div>
                <div className="w-px h-4 bg-zinc-700" />
              </div>
              <div className="bg-zinc-800 border border-zinc-600 rounded-lg px-6 py-3 text-center w-72">
                <div className="text-zinc-200 font-semibold">
                  Supabase Realtime Server
                </div>
                <div className="text-zinc-400 text-xs mt-1">Elixir / Phoenix</div>
              </div>
              <div className="flex flex-col items-center text-zinc-600">
                <div className="w-px h-4 bg-zinc-700" />
                <div className="text-xs text-zinc-500 bg-zinc-800 border border-zinc-700 px-2 py-0.5 rounded">
                  WebSocket
                </div>
                <div className="w-px h-4 bg-zinc-700" />
              </div>
              <div className="bg-emerald-950 border border-emerald-700 rounded-lg px-6 py-3 text-center w-72">
                <div className="text-emerald-400 font-semibold">클라이언트</div>
                <div className="text-emerald-300 text-xs mt-1">
                  브라우저 / 앱
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3가지 기능 */}
      <section className="mb-8">
        <h2 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider mb-4">
          3가지 핵심 기능
        </h2>
        <div className="flex flex-col gap-3">
          {features.map((f, i) => (
            <Link
              key={f.name}
              href={f.href}
              className={`flex gap-4 rounded-xl border p-5 hover:opacity-90 transition-opacity ${f.bg}`}
            >
              <span className="text-zinc-500 font-mono text-sm shrink-0 mt-0.5">
                {i + 1}.
              </span>
              <div>
                <div className={`font-semibold font-mono ${f.color} mb-1`}>
                  {f.name}
                  <span className="text-zinc-500 font-sans font-normal text-xs ml-2">
                    — {f.desc}
                  </span>
                </div>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  {f.detail}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* RLS 주의 */}
      <section>
        <div className="rounded-xl border border-yellow-800 bg-yellow-950 p-5">
          <h3 className="text-sm font-semibold text-yellow-300 mb-2 flex items-center gap-2">
            <span>⚠️</span> 중요: RLS와 Realtime
          </h3>
          <p className="text-sm text-yellow-200/80 leading-relaxed">
            RLS(Row Level Security)가 활성화된 테이블은 Realtime 구독 시에도
            RLS 정책이 적용됩니다. 즉, 사용자는 자신이 SELECT 할 수 있는
            데이터의 변경 이벤트만 수신합니다.
          </p>
        </div>
      </section>
    </div>
  );
}

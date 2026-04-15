import { PresenceDemo } from "@/components/realtime/PresenceDemo";

const codeExample = `type UserPresence = {
  userId: string;
  username: string;
  cursor?: { x: number; y: number };
  online_at: string;
};

const channel = supabase.channel("collaborative-doc");

// 전체 상태 동기화 (join/leave 시 자동 호출)
channel.on("presence", { event: "sync" }, () => {
  const state = channel.presenceState<UserPresence>();
  const onlineUsers = Object.values(state).flat();
  setOnlineUsers(onlineUsers);
});

// subscribe 후 내 상태 등록
channel.subscribe(async (status) => {
  if (status === "SUBSCRIBED") {
    await channel.track({
      userId: currentUser.id,
      username: currentUser.username,
      online_at: new Date().toISOString(),
    });
  }
});

// 커서 위치 실시간 업데이트 (track 재호출)
const handleMouseMove = async (e: MouseEvent) => {
  await channel.track({
    userId: currentUser.id,
    cursor: { x: e.clientX, y: e.clientY },
  });
};`;

export default function PresencePage() {
  return (
    <div className="p-8 flex flex-col gap-8 max-w-4xl">
      {/* 헤더 */}
      <div>
        <span className="text-xs font-mono text-zinc-500">3-3</span>
        <h1 className="text-3xl font-bold text-white mt-1 mb-2">Presence</h1>
        <p className="text-zinc-400">
          채널에 접속 중인 사용자와 그들의 상태를 실시간으로 추적합니다.
          Figma의 온라인 커서, Notion의 협업 편집에 사용하는 패턴입니다.
        </p>
      </div>

      {/* presence vs broadcast 비교 */}
      <section>
        <h2 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider mb-3">
          Presence vs Broadcast
        </h2>
        <div className="rounded-xl border border-zinc-700 bg-zinc-900 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-700 bg-zinc-800">
                <th className="text-left px-4 py-2.5 text-zinc-400 font-medium">구분</th>
                <th className="text-left px-4 py-2.5 text-violet-400 font-medium">Presence</th>
                <th className="text-left px-4 py-2.5 text-sky-400 font-medium">Broadcast</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {[
                ["용도", "온라인 상태 공유", "이벤트 메시지 전파"],
                ["상태 동기화", "자동 sync (join/leave)", "수동 send"],
                ["연결 끊김", "자동 untrack", "별도 처리 없음"],
                ["데이터 형태", "지속적 상태", "일회성 이벤트"],
              ].map(([label, presence, broadcast]) => (
                <tr key={label}>
                  <td className="px-4 py-2.5 text-zinc-500">{label}</td>
                  <td className="px-4 py-2.5 text-zinc-300">{presence}</td>
                  <td className="px-4 py-2.5 text-zinc-300">{broadcast}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 코드 */}
      <section>
        <h2 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider mb-3">
          코드 패턴
        </h2>
        <div className="rounded-xl border border-zinc-700 bg-zinc-900 overflow-hidden">
          <div className="flex items-center gap-2 px-4 py-2 border-b border-zinc-700 bg-zinc-800">
            <div className="flex gap-1.5">
              <div className="w-3 h-3 rounded-full bg-zinc-600" />
              <div className="w-3 h-3 rounded-full bg-zinc-600" />
              <div className="w-3 h-3 rounded-full bg-zinc-600" />
            </div>
            <span className="text-xs text-zinc-400 font-mono">presence.ts</span>
          </div>
          <pre className="p-4 text-xs text-zinc-300 font-mono overflow-x-auto leading-relaxed">
            {codeExample}
          </pre>
        </div>
      </section>

      {/* 실습 데모 */}
      <section>
        <h2 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider mb-3">
          실습 데모 — 온라인 사용자 & 커서 공유
        </h2>
        <div className="rounded-xl border border-violet-800 bg-zinc-900 p-5">
          <PresenceDemo />
        </div>

        <div className="mt-4 rounded-xl border border-zinc-700 bg-zinc-900 p-4">
          <h3 className="text-xs font-semibold text-zinc-400 mb-2">학습 포인트</h3>
          <ul className="flex flex-col gap-1.5 text-sm text-zinc-400">
            <li className="flex gap-2">
              <span className="text-violet-400">•</span>
              탭을 2개 이상 열면 사이드바에 온라인 사용자가 실시간으로 표시됩니다
            </li>
            <li className="flex gap-2">
              <span className="text-violet-400">•</span>
              탭을 닫으면 해당 사용자가 자동으로 목록에서 제거됩니다 (untrack)
            </li>
            <li className="flex gap-2">
              <span className="text-violet-400">•</span>
              <span>
                <code className="text-violet-400 bg-zinc-800 px-1 rounded text-xs">
                  track()
                </code>{" "}
                을 재호출하면 상태가 업데이트됩니다 (커서 위치 업데이트에 활용)
              </span>
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}

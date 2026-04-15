import { BroadcastDemo } from "@/components/realtime/BroadcastDemo";

const codeExample = `const channel = supabase.channel("chat-room-1", {
  config: { broadcast: { self: true } }, // 자신에게도 수신
});

// 메시지 수신
channel.on("broadcast", { event: "message" }, ({ payload }) => {
  setChatMessages((prev) => [...prev, payload]);
});

channel.subscribe();

// 메시지 전송 (DB 저장 없음)
const sendMessage = async (text: string) => {
  await channel.send({
    type: "broadcast",
    event: "message",
    payload: { userId, text, timestamp: new Date().toISOString() },
  });
};`;

export default function BroadcastPage() {
  return (
    <div className="p-8 flex flex-col gap-8 max-w-4xl">
      {/* 헤더 */}
      <div>
        <span className="text-xs font-mono text-zinc-500">3-3</span>
        <h1 className="text-3xl font-bold text-white mt-1 mb-2">Broadcast</h1>
        <p className="text-zinc-400">
          DB에 저장하지 않고 채널에 연결된 클라이언트끼리 직접 메시지를
          주고받습니다. 채팅, 게임 이벤트, 알림 전파에 적합합니다.
        </p>
      </div>

      {/* 특징 */}
      <section>
        <div className="grid grid-cols-3 gap-3">
          {[
            { icon: "⚡", title: "초저지연", desc: "DB를 거치지 않아 극도로 빠름" },
            { icon: "🚫", title: "비영속적", desc: "서버 재시작 시 메시지 소멸" },
            { icon: "📢", title: "1:N 전파", desc: "채널 내 모든 클라이언트에 전달" },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-zinc-700 bg-zinc-900 p-4"
            >
              <span className="text-2xl">{item.icon}</span>
              <p className="text-sm font-semibold text-white mt-2 mb-1">
                {item.title}
              </p>
              <p className="text-xs text-zinc-500">{item.desc}</p>
            </div>
          ))}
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
            <span className="text-xs text-zinc-400 font-mono">broadcast.ts</span>
          </div>
          <pre className="p-4 text-xs text-zinc-300 font-mono overflow-x-auto leading-relaxed">
            {codeExample}
          </pre>
        </div>
      </section>

      {/* 실습 데모 */}
      <section>
        <h2 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider mb-3">
          실습 데모 — 채팅방
        </h2>
        <div className="rounded-xl border border-sky-800 bg-zinc-900 p-5">
          <BroadcastDemo />
        </div>

        <div className="mt-4 rounded-xl border border-zinc-700 bg-zinc-900 p-4">
          <h3 className="text-xs font-semibold text-zinc-400 mb-2">학습 포인트</h3>
          <ul className="flex flex-col gap-1.5 text-sm text-zinc-400">
            <li className="flex gap-2">
              <span className="text-sky-400">•</span>
              <span>
                <code className="text-sky-400 bg-zinc-800 px-1 rounded text-xs">
                  self: true
                </code>{" "}
                옵션 덕분에 보낸 사람도 자신의 메시지를 수신합니다
              </span>
            </li>
            <li className="flex gap-2">
              <span className="text-sky-400">•</span>
              메시지는 DB에 저장되지 않습니다. 탭을 새로고침하면 이전 메시지가 사라집니다
            </li>
            <li className="flex gap-2">
              <span className="text-sky-400">•</span>
              같은 채널 이름{" "}
              <code className="text-sky-400 bg-zinc-800 px-1 rounded text-xs">
                broadcast-chat-demo
              </code>
              에 연결된 모든 클라이언트가 메시지를 수신합니다
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}

const examples = [
  {
    title: "채널 cleanup 누락 (잘못된 예)",
    type: "bad",
    code: `// ❌ userId 변경 시 이전 채널이 정리되지 않아
// 채널이 중복 생성됩니다
useEffect(() => {
  const channel = supabase.channel("posts");
  channel.on("postgres_changes", {
    event: "*", table: "posts"
  }, handler).subscribe();
  // return 없음 → 채널 누수!
}, [userId]);`,
  },
  {
    title: "채널 cleanup 적용 (올바른 예)",
    type: "good",
    code: `// ✅ cleanup 함수에서 채널 제거
useEffect(() => {
  const channel = supabase
    .channel(\`posts-\${userId}\`) // userId별 고유 채널명
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "posts" },
      handler,
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel); // 반드시 cleanup
  };
}, [userId]);`,
  },
  {
    title: "다중 테이블 — 채널 분리 (비효율적)",
    type: "bad",
    code: `// ❌ 테이블마다 별도 채널 = WebSocket 연결 2개
const postsChannel = supabase
  .channel("posts-channel")
  .on("postgres_changes", { table: "posts" }, handlePost)
  .subscribe();

const commentsChannel = supabase
  .channel("comments-channel")
  .on("postgres_changes", { table: "comments" }, handleComment)
  .subscribe();`,
  },
  {
    title: "다중 테이블 — 하나의 채널 (권장)",
    type: "good",
    code: `// ✅ 하나의 채널에서 여러 테이블 구독
// WebSocket 연결 1개로 효율적
const channel = supabase
  .channel("app-changes")
  .on("postgres_changes", {
    event: "*", table: "posts"
  }, handlePost)
  .on("postgres_changes", {
    event: "*", table: "comments"
  }, handleComment)
  .subscribe();`,
  },
  {
    title: "채널 상태 모니터링",
    type: "info",
    code: `// 연결 상태를 UI에 반영하기
channel.subscribe((status, err) => {
  switch (status) {
    case "SUBSCRIBED":
      // 정상 연결
      setConnectionStatus("connected");
      break;
    case "TIMED_OUT":
      // 연결 시간 초과 → 재연결 시도
      setConnectionStatus("reconnecting");
      break;
    case "CLOSED":
      // 의도적으로 닫힘
      setConnectionStatus("closed");
      break;
    case "CHANNEL_ERROR":
      // 오류 → 에러 메시지 표시
      console.error("Realtime error:", err);
      setConnectionStatus("error");
      break;
  }
});`,
  },
  {
    title: "RLS + Realtime 연동",
    type: "info",
    code: `-- RLS가 활성화된 테이블은 Realtime도 RLS 적용됨
-- 아래 정책이 있으면 user_id가 일치하는 행만 수신됨
CREATE POLICY "users see own posts"
  ON posts FOR SELECT
  USING (user_id = auth.uid());

-- 클라이언트에서 filter 옵션으로도 동일 효과 (RLS 없이)
channel.on("postgres_changes", {
  event: "*",
  schema: "public",
  table: "posts",
  filter: \`user_id=eq.\${userId}\`
}, handler);`,
  },
];

export default function BestPracticesPage() {
  return (
    <div className="p-8 flex flex-col gap-8 max-w-4xl">
      {/* 헤더 */}
      <div>
        <span className="text-xs font-mono text-zinc-500">3-4</span>
        <h1 className="text-3xl font-bold text-white mt-1 mb-2">
          실전 주의사항
        </h1>
        <p className="text-zinc-400">
          Realtime을 프로덕션에서 사용할 때 흔히 실수하는 패턴과 올바른 접근법
          정리
        </p>
      </div>

      {/* 핵심 요약 */}
      <section>
        <div className="grid grid-cols-1 gap-3">
          {[
            {
              icon: "🧹",
              title: "반드시 cleanup",
              desc: "useEffect에서 구독하면 return에서 removeChannel 호출. 누락 시 채널 중복 & 메모리 누수",
            },
            {
              icon: "🔌",
              title: "채널 하나에 여러 이벤트",
              desc: "테이블별로 채널을 만들지 말고 하나의 채널에 .on()을 체이닝. WebSocket 연결 수 최소화",
            },
            {
              icon: "🔒",
              title: "RLS와 Realtime은 연동됨",
              desc: "RLS가 있으면 SELECT 불가한 행의 변경 이벤트도 수신 불가. 의도한 동작인지 반드시 확인",
            },
            {
              icon: "📊",
              title: "상태 모니터링",
              desc: "subscribe() 콜백의 status를 확인해 TIMED_OUT / CHANNEL_ERROR를 UI에 반영",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="flex gap-4 rounded-xl border border-zinc-700 bg-zinc-900 p-4"
            >
              <span className="text-2xl shrink-0">{item.icon}</span>
              <div>
                <p className="text-sm font-semibold text-white mb-0.5">
                  {item.title}
                </p>
                <p className="text-sm text-zinc-400">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 코드 예시들 */}
      <section className="flex flex-col gap-6">
        <h2 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider">
          코드 예시
        </h2>
        {examples.map((ex) => (
          <div key={ex.title} className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <span
                className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                  ex.type === "good"
                    ? "bg-emerald-950 text-emerald-400 border border-emerald-800"
                    : ex.type === "bad"
                      ? "bg-red-950 text-red-400 border border-red-800"
                      : "bg-zinc-800 text-zinc-400 border border-zinc-700"
                }`}
              >
                {ex.type === "good" ? "✅ 권장" : ex.type === "bad" ? "❌ 주의" : "ℹ️ 참고"}
              </span>
              <h3 className="text-sm font-medium text-zinc-300">{ex.title}</h3>
            </div>
            <div
              className={`rounded-xl border overflow-hidden ${
                ex.type === "good"
                  ? "border-emerald-800"
                  : ex.type === "bad"
                    ? "border-red-900"
                    : "border-zinc-700"
              } bg-zinc-900`}
            >
              <pre className="p-4 text-xs text-zinc-300 font-mono overflow-x-auto leading-relaxed">
                {ex.code}
              </pre>
            </div>
          </div>
        ))}
      </section>

      {/* 체크리스트 */}
      <section>
        <h2 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider mb-3">
          배포 전 체크리스트
        </h2>
        <div className="rounded-xl border border-zinc-700 bg-zinc-900 p-5">
          <ul className="flex flex-col gap-2.5">
            {[
              "useEffect cleanup에서 supabase.removeChannel() 호출 확인",
              "같은 역할의 채널을 여러 개 만들지 않았는지 확인",
              "RLS 정책과 Realtime 수신 범위가 일치하는지 확인",
              "subscribe() 상태(TIMED_OUT, CHANNEL_ERROR)를 UI에 반영했는지 확인",
              "필요한 테이블이 supabase_realtime publication에 추가됐는지 확인",
              "프로덕션에서 동시 접속자 수를 고려한 채널 설계인지 검토",
            ].map((item, i) => (
              <li key={i} className="flex gap-3 text-sm text-zinc-400">
                <span className="text-zinc-600 font-mono shrink-0">
                  {String(i + 1).padStart(2, "0")}
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

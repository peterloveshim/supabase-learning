import { PostgresChangesDemo } from "@/components/realtime/PostgresChangesDemo";

const sqlSetup = `-- 1. posts 테이블 생성
CREATE TABLE IF NOT EXISTS posts (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title       text NOT NULL,
  content     text,
  user_id     uuid REFERENCES auth.users(id),
  status      text NOT NULL DEFAULT 'published',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- 2. RLS 활성화
ALTER TABLE posts ENABLE ROW LEVEL SECURITY;

-- 3. 학습용 공개 정책 (실제 프로덕션에서는 사용자 기반 정책 적용)
CREATE POLICY "anon can do everything"
  ON posts FOR ALL
  TO anon
  USING (true)
  WITH CHECK (true);

-- 4. Realtime 활성화
ALTER PUBLICATION supabase_realtime ADD TABLE posts;`;

const codeExample = `const channel = supabase
  .channel("posts-realtime")
  .on<Post>(
    "postgres_changes",
    { event: "INSERT", schema: "public", table: "posts" },
    (payload) => {
      setPosts((prev) => [payload.new, ...prev]);
    }
  )
  .on<Post>(
    "postgres_changes",
    { event: "UPDATE", schema: "public", table: "posts" },
    (payload) => {
      setPosts((prev) =>
        prev.map((p) => p.id === payload.new.id ? payload.new : p)
      );
    }
  )
  .on<Post>(
    "postgres_changes",
    { event: "DELETE", schema: "public", table: "posts" },
    (payload) => {
      setPosts((prev) => prev.filter((p) => p.id !== payload.old.id));
    }
  )
  .subscribe();`;

export default function PostgresChangesPage() {
  return (
    <div className="p-8 flex flex-col gap-8 max-w-5xl">
      {/* 헤더 */}
      <div>
        <span className="text-xs font-mono text-zinc-500">3-2</span>
        <h1 className="text-3xl font-bold text-white mt-1 mb-2">
          postgres_changes
        </h1>
        <p className="text-zinc-400">
          PostgreSQL 테이블의 INSERT / UPDATE / DELETE 변경사항을 WebSocket으로
          실시간 수신합니다.
        </p>
      </div>

      {/* SQL 설정 */}
      <section>
        <h2 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider mb-3">
          1단계: Supabase SQL Editor에서 실행
        </h2>
        <div className="rounded-xl border border-zinc-700 bg-zinc-900 overflow-hidden">
          <div className="flex items-center gap-2 px-4 py-2 border-b border-zinc-700 bg-zinc-800">
            <div className="flex gap-1.5">
              <div className="w-3 h-3 rounded-full bg-zinc-600" />
              <div className="w-3 h-3 rounded-full bg-zinc-600" />
              <div className="w-3 h-3 rounded-full bg-zinc-600" />
            </div>
            <span className="text-xs text-zinc-400 font-mono">setup.sql</span>
          </div>
          <pre className="p-4 text-xs text-zinc-300 font-mono overflow-x-auto leading-relaxed">
            {sqlSetup}
          </pre>
        </div>
      </section>

      {/* 코드 예시 */}
      <section>
        <h2 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider mb-3">
          2단계: 구독 코드 패턴
        </h2>
        <div className="rounded-xl border border-zinc-700 bg-zinc-900 overflow-hidden">
          <div className="flex items-center gap-2 px-4 py-2 border-b border-zinc-700 bg-zinc-800">
            <div className="flex gap-1.5">
              <div className="w-3 h-3 rounded-full bg-zinc-600" />
              <div className="w-3 h-3 rounded-full bg-zinc-600" />
              <div className="w-3 h-3 rounded-full bg-zinc-600" />
            </div>
            <span className="text-xs text-zinc-400 font-mono">
              hooks/useRealtimePosts.ts
            </span>
          </div>
          <pre className="p-4 text-xs text-zinc-300 font-mono overflow-x-auto leading-relaxed">
            {codeExample}
          </pre>
        </div>
      </section>

      {/* 실습 데모 */}
      <section className="flex-1">
        <h2 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider mb-3">
          3단계: 실시간 데모
        </h2>
        <div className="rounded-xl border border-zinc-700 bg-zinc-900 p-5">
          <PostgresChangesDemo />
        </div>

        {/* 학습 포인트 */}
        <div className="mt-4 rounded-xl border border-zinc-700 bg-zinc-900 p-4">
          <h3 className="text-xs font-semibold text-zinc-400 mb-2">
            학습 포인트
          </h3>
          <ul className="flex flex-col gap-1.5 text-sm text-zinc-400">
            <li className="flex gap-2">
              <span className="text-emerald-400">•</span>
              탭을 2개 열고 한 쪽에서 데이터를 변경하면 다른 탭에서도 실시간으로 반영됩니다
            </li>
            <li className="flex gap-2">
              <span className="text-emerald-400">•</span>
              이벤트 로그에서 INSERT / UPDATE / DELETE payload 구조를 확인하세요
            </li>
            <li className="flex gap-2">
              <span className="text-emerald-400">•</span>
              Supabase 대시보드의 Realtime Inspector에서도 이벤트를 모니터링할 수 있습니다
            </li>
          </ul>
        </div>
      </section>

      {/* filter 예시 */}
      <section>
        <h2 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider mb-3">
          심화: 필터 옵션
        </h2>
        <div className="rounded-xl border border-zinc-700 bg-zinc-900 p-4">
          <pre className="text-xs text-zinc-300 font-mono leading-relaxed">{`// 특정 user_id의 posts만 수신
.on('postgres_changes', {
  event: '*',
  schema: 'public',
  table: 'posts',
  filter: \`user_id=eq.\${userId}\`
}, handler)

// status가 'published'인 것만 수신
.on('postgres_changes', {
  event: 'INSERT',
  schema: 'public',
  table: 'posts',
  filter: 'status=eq.published'
}, handler)`}</pre>
        </div>
      </section>
    </div>
  );
}

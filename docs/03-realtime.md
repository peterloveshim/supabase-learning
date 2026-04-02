# 모듈 3: Realtime (4시간)

---

## 3-1. Realtime 아키텍처 이해 (0.5h)

```
PostgreSQL WAL (Write-Ahead Log)
       ↓
Supabase Realtime Server (Elixir)
       ↓ WebSocket
클라이언트 (브라우저)

3가지 기능:
1. postgres_changes: DB 변경사항 수신
2. broadcast: 클라이언트 간 메시지 전달 (DB 저장 안 함)
3. presence: 온라인 사용자 추적
```

---

## 3-2. postgres_changes (1.5h)

```sql
-- Realtime 활성화 (Dashboard → Database → Replication 또는 SQL)
ALTER PUBLICATION supabase_realtime ADD TABLE posts;
ALTER PUBLICATION supabase_realtime ADD TABLE comments;
```

```typescript
import { createBrowserClient } from "@/lib/supabase/client";
import { useEffect, useState } from "react";
import type { Database } from "@/types/supabase";

type Post = Database["public"]["Tables"]["posts"]["Row"];

// ✅ 완성형 Realtime Hook
function useRealtimePosts() {
  const [posts, setPosts] = useState<Post[]>([]);
  const supabase = createBrowserClient();

  useEffect(() => {
    // 1. 초기 데이터 로드
    supabase
      .from("posts")
      .select("*")
      .order("created_at", { ascending: false })
      .then(({ data }) => setPosts(data ?? []));

    // 2. Realtime 구독 설정
    const channel = supabase
      .channel("posts-realtime") // 고유한 채널 이름
      .on<Post>(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "posts",
          // filter: 'status=eq.published'  // 특정 값만 필터링
        },
        (payload) => {
          setPosts((prev) => [payload.new, ...prev]);
        },
      )
      .on<Post>(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "posts" },
        (payload) => {
          setPosts((prev) =>
            prev.map((p) => (p.id === payload.new.id ? payload.new : p)),
          );
        },
      )
      .on<Post>(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "posts" },
        (payload) => {
          setPosts((prev) => prev.filter((p) => p.id !== payload.old.id));
        },
      )
      .subscribe((status, err) => {
        if (status === "SUBSCRIBED") console.log("✅ Realtime connected");
        if (status === "CHANNEL_ERROR")
          console.error("❌ Realtime error:", err);
      });

    // 3. 반드시 cleanup
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return posts;
}
```

### RLS와 Realtime 연동

```sql
-- ⚠️ 중요: RLS가 활성화된 테이블은 Realtime도 RLS 적용됨
-- 본인 데이터만 수신하려면:

-- 방법 1: filter 옵션 사용
channel.on('postgres_changes', {
  event: '*',
  schema: 'public',
  table: 'posts',
  filter: `user_id=eq.${userId}`  // 특정 user_id만 수신
}, handler)

-- 방법 2: RLS에서 자동 필터 (권장)
-- RLS 정책이 있으면 자동으로 해당 사용자 데이터만 수신
```

---

## 3-3. Broadcast & Presence (1.5h)

### Broadcast (실시간 메시징 - DB 저장 없음)

```typescript
// 채팅 앱 예시
const channel = supabase.channel("chat-room-1", {
  config: { broadcast: { self: true } }, // 자신에게도 수신
});

// 메시지 수신
channel.on("broadcast", { event: "message" }, ({ payload }) => {
  setChatMessages((prev) => [...prev, payload]);
});

channel.subscribe();

// 메시지 전송
const sendMessage = async (text: string) => {
  await channel.send({
    type: "broadcast",
    event: "message",
    payload: {
      userId: currentUser.id,
      text,
      timestamp: new Date().toISOString(),
    },
  });
};
```

### Presence (온라인 사용자 추적)

```typescript
type UserPresence = {
  userId: string;
  username: string;
  cursor?: { x: number; y: number };
  online_at: string;
};

const channel = supabase.channel("collaborative-doc");

// 현재 온라인 사용자 상태 수신
channel.on("presence", { event: "sync" }, () => {
  const state = channel.presenceState<UserPresence>();
  // state 구조: { [key: string]: UserPresence[] }
  const onlineUsers = Object.values(state).flat();
  setOnlineUsers(onlineUsers);
});

// 특정 사용자 입장/퇴장
channel.on("presence", { event: "join" }, ({ key, newPresences }) => {
  console.log("입장:", newPresences);
});
channel.on("presence", { event: "leave" }, ({ key, leftPresences }) => {
  console.log("퇴장:", leftPresences);
});

// 내 상태 등록 (subscribe 후 track)
channel.subscribe(async (status) => {
  if (status === "SUBSCRIBED") {
    await channel.track({
      userId: currentUser.id,
      username: currentUser.username,
      online_at: new Date().toISOString(),
    });
  }
});

// Figma처럼 커서 위치 실시간 공유
const handleMouseMove = async (e: MouseEvent) => {
  await channel.track({
    userId: currentUser.id,
    cursor: { x: e.clientX, y: e.clientY },
  });
};
```

---

## 3-4. Realtime 실전 주의사항 (0.5h)

```typescript
// ❌ 잘못된 예: useEffect 의존성 누락으로 채널 중복 생성
useEffect(() => {
  const channel = supabase.channel("posts");
  // ...
}, [userId]); // userId 변경 시 이전 채널 미정리

// ✅ 올바른 예: cleanup 함수에서 채널 제거
useEffect(() => {
  const channel = supabase
    .channel(`posts-${userId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "posts" },
      handler,
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}, [userId]); // userId 변경 시 이전 채널 cleanup 후 새 채널 생성

// 채널 상태 모니터링
channel.subscribe((status) => {
  // SUBSCRIBED | TIMED_OUT | CLOSED | CHANNEL_ERROR
  console.log("Channel status:", status);
});

// 다중 테이블 하나의 채널에서 구독 (권장)
const channel = supabase
  .channel("app-changes")
  .on("postgres_changes", { event: "*", table: "posts" }, handlePost)
  .on("postgres_changes", { event: "*", table: "comments" }, handleComment)
  .subscribe();
```

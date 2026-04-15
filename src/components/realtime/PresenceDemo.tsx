"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { createBrowserClient } from "@/lib/supabase/client";
import type { RealtimeChannel } from "@supabase/supabase-js";

type UserPresence = {
  userId: string;
  username: string;
  color: string;
  online_at: string;
};

// presence_ref: Supabase Realtime이 각 presence 항목에 자동으로 부여하는 고유 키
type UserPresenceWithRef = UserPresence & { presence_ref: string };

// 커서 위치는 Broadcast로 별도 관리 (Presence 재연결 없이 빠른 전송)
type CursorPayload = {
  userId: string;
  x: number;
  y: number;
};

const COLORS = [
  "#60a5fa", "#34d399", "#f472b6", "#fb923c",
  "#a78bfa", "#facc15", "#38bdf8", "#4ade80",
];

function randomUsername() {
  const names = ["Alice", "Bob", "Carol", "Dave", "Eve", "Frank", "Grace", "Henry"];
  return names[Math.floor(Math.random() * names.length)];
}

export function PresenceDemo() {
  const [onlineUsers, setOnlineUsers] = useState<UserPresenceWithRef[]>([]);
  // userId → 커서 위치 (Broadcast로 수신)
  const [cursors, setCursors] = useState<Record<string, { x: number; y: number }>>({});
  const [status, setStatus] = useState<"connecting" | "connected" | "error">("connecting");
  const [cursorEnabled, setCursorEnabled] = useState(false);
  // 클라이언트에서만 초기화 — SSR 시 null로 시작해 hydration 불일치 방지
  const [me, setMe] = useState<UserPresence | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const meRef = useRef<UserPresence | null>(null);
  // 커서 throttle: 50ms(20fps) 이상 간격으로만 broadcast 호출
  const lastBroadcastRef = useRef(0);
  useEffect(() => {
    const supabase = createBrowserClient(); // effect 안에서 생성 — deps 경고 방지
    let isActive = true; // StrictMode 이중 실행에서 cleanup 이후 콜백 방지

    // 랜덤 값은 클라이언트 마운트 후에만 생성
    const userPresence: UserPresence = {
      userId: crypto.randomUUID(),
      username: randomUsername(),
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      online_at: new Date().toISOString(),
    };
    meRef.current = userPresence;
    // setTimeout으로 microtask 뒤에 setState — effect 내 동기 setState 경고 방지
    setTimeout(() => { if (isActive) setMe(userPresence); }, 0);

    const channel = supabase.channel("presence-demo");

    // ── Presence: 온라인 상태만 추적 (커서 업데이트 없음) ──
    channel.on("presence", { event: "sync" }, () => {
      if (!isActive) return;
      const state = channel.presenceState<UserPresence>();
      // 연결(outer key)별 마지막 항목만 유지
      const users: UserPresenceWithRef[] = Object.values(state)
        .map((presences) => presences[presences.length - 1] as UserPresenceWithRef)
        .filter((p) => Boolean(p?.presence_ref));
      setOnlineUsers(users);
    });

    // ── Broadcast: 커서 위치 수신 (다른 사용자의 커서) ──
    channel.on("broadcast", { event: "cursor" }, ({ payload }: { payload: CursorPayload }) => {
      if (!isActive) return;
      setCursors((prev) => ({ ...prev, [payload.userId]: { x: payload.x, y: payload.y } }));
    });

    channel.subscribe(async (s) => {
      if (!isActive) return;
      if (s === "SUBSCRIBED") {
        setStatus("connected");
        // Presence는 최초 1회만 track — 이후 재track 없음
        if (meRef.current) await channel.track(meRef.current);
      }
      if (s === "CHANNEL_ERROR" || s === "TIMED_OUT") setStatus("error");
    });

    channelRef.current = channel;

    return () => {
      isActive = false;
      supabase.removeChannel(channel);
    };
  }, []);

  // 커서 이동: Presence 재연결 없이 Broadcast로 전송
  const handleMouseMove = useCallback(
    async (e: React.MouseEvent<HTMLDivElement>) => {
      if (!channelRef.current || !cursorEnabled || !meRef.current) return;
      // 50ms throttle — 20fps 상한으로 broadcast 빈도 제한
      const now = Date.now();
      if (now - lastBroadcastRef.current < 50) return;
      lastBroadcastRef.current = now;

      const rect = areaRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
      const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);

      await channelRef.current.send({
        type: "broadcast",
        event: "cursor",
        payload: { userId: meRef.current.userId, x, y } satisfies CursorPayload,
      });
    },
    [cursorEnabled],
  );

  // 커서 공유 중단 시 내 커서 위치 제거
  const handleCursorToggle = useCallback(() => {
    setCursorEnabled((v) => {
      if (v && meRef.current) {
        setCursors((prev) => {
          const next = { ...prev };
          delete next[meRef.current!.userId];
          return next;
        });
      }
      return !v;
    });
  }, []);

  return (
    <div className="flex gap-6">
      {/* 온라인 사용자 목록 */}
      <div className="w-48 shrink-0">
        <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-3">
          온라인 ({onlineUsers.length})
        </h3>
        <div className="flex flex-col gap-1.5">
          {onlineUsers.map((user) => {
            const isMe = me !== null && user.userId === me.userId;
            return (
              <div
                key={user.presence_ref}
                className="flex items-center gap-2 rounded-lg bg-zinc-800 px-3 py-2"
              >
                <div
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: user.color }}
                />
                <span className="text-sm text-zinc-300 truncate">
                  {user.username}
                  {isMe && (
                    <span className="text-xs text-zinc-500 ml-1">(나)</span>
                  )}
                </span>
              </div>
            );
          })}
          {onlineUsers.length === 0 && (
            <p className="text-xs text-zinc-600 text-center py-4">
              아무도 없음
            </p>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-2">
          <div className="flex items-center gap-2 text-sm">
            <span
              className={`w-2 h-2 rounded-full ${
                status === "connected"
                  ? "bg-emerald-400 animate-pulse"
                  : status === "error"
                    ? "bg-red-400"
                    : "bg-yellow-400 animate-pulse"
              }`}
            />
            <span className="text-zinc-500 text-xs">
              {status === "connected" ? "연결됨" : status === "error" ? "오류" : "연결 중"}
            </span>
          </div>
          {me !== null && (
            <div
              className="text-xs px-2 py-1 rounded text-center font-medium"
              style={{ backgroundColor: me.color + "33", color: me.color }}
            >
              나: {me.username}
            </div>
          )}
        </div>
      </div>

      {/* 커서 추적 영역 */}
      <div className="flex-1 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
            커서 공유 영역
          </h3>
          <button
            onClick={handleCursorToggle}
            className={`text-xs px-3 py-1.5 rounded-lg transition-colors ${
              cursorEnabled
                ? "bg-violet-600 text-white"
                : "bg-zinc-700 text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {cursorEnabled ? "커서 공유 중" : "커서 공유 시작"}
          </button>
        </div>

        <div
          ref={areaRef}
          onMouseMove={handleMouseMove}
          className="relative rounded-xl border border-zinc-700 bg-zinc-900 overflow-hidden"
          style={{ height: 240 }}
        >
          {/* 배경 그리드 */}
          <div className="absolute inset-0 opacity-10"
            style={{
              backgroundImage: "radial-gradient(circle, #71717a 1px, transparent 1px)",
              backgroundSize: "24px 24px",
            }}
          />

          {/* 다른 사용자 커서 (Broadcast로 수신한 위치 사용) */}
          {onlineUsers
            .filter((u) => me === null || u.userId !== me.userId)
            .map((user) => {
              const pos = cursors[user.userId];
              if (!pos) return null;
              return (
                <div
                  key={user.presence_ref}
                  className="absolute pointer-events-none transition-all duration-100"
                  style={{
                    left: `${pos.x}%`,
                    top: `${pos.y}%`,
                    transform: "translate(-2px, -2px)",
                  }}
                >
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                    <path
                      d="M4 2L16 9L10 11L7 17L4 2Z"
                      fill={user.color}
                      stroke="white"
                      strokeWidth="1"
                    />
                  </svg>
                  <span
                    className="absolute left-4 top-0 text-xs px-1.5 py-0.5 rounded whitespace-nowrap font-medium"
                    style={{ backgroundColor: user.color, color: "white" }}
                  >
                    {user.username}
                  </span>
                </div>
              );
            })}

          {/* 안내 텍스트 */}
          {!cursorEnabled && (
            <div className="absolute inset-0 flex items-center justify-center">
              <p className="text-sm text-zinc-600 text-center">
                &apos;커서 공유 시작&apos;을 누르고
                <br />
                이 영역에서 마우스를 움직여보세요
              </p>
            </div>
          )}
        </div>

        <p className="text-xs text-zinc-600 text-center">
          탭을 2개 이상 열면 커서가 실시간으로 공유됩니다
        </p>
      </div>
    </div>
  );
}

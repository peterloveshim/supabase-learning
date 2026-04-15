"use client";

import { useEffect, useState, useCallback } from "react";
import { createBrowserClient } from "@/lib/supabase/client";
import type { Database } from "@/types/supabase";

type Post = Database["public"]["Tables"]["posts"]["Row"];
type EventLog = {
  id: string;
  event: "INSERT" | "UPDATE" | "DELETE";
  payload: Post | null;
  timestamp: string;
};

export function PostgresChangesDemo() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [logs, setLogs] = useState<EventLog[]>([]);
  const [status, setStatus] = useState<"connecting" | "connected" | "error">(
    "connecting",
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");

  const supabase = createBrowserClient();

  const addLog = useCallback(
    (event: EventLog["event"], payload: Post | null) => {
      setLogs((prev) => [
        {
          id: crypto.randomUUID(),
          event,
          payload,
          timestamp: new Date().toLocaleTimeString("ko-KR"),
        },
        ...prev.slice(0, 19), // 최대 20개
      ]);
    },
    [],
  );

  useEffect(() => {
    // 초기 데이터 로드
    supabase
      .from("posts")
      .select("*")
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (error) {
          console.error(error);
          setStatus("error");
          return;
        }
        setPosts(data ?? []);
      });

    // Realtime 구독
    const channel = supabase
      .channel("posts-realtime-demo")
      .on<Post>(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "posts" },
        (payload) => {
          setPosts((prev) => [payload.new, ...prev]);
          addLog("INSERT", payload.new);
        },
      )
      .on<Post>(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "posts" },
        (payload) => {
          setPosts((prev) =>
            prev.map((p) => (p.id === payload.new.id ? payload.new : p)),
          );
          addLog("UPDATE", payload.new);
        },
      )
      .on<Post>(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "posts" },
        (payload) => {
          setPosts((prev) => prev.filter((p) => p.id !== payload.old.id));
          addLog("DELETE", payload.old as Post);
        },
      )
      .subscribe((s) => {
        if (s === "SUBSCRIBED") setStatus("connected");
        if (s === "CHANNEL_ERROR" || s === "TIMED_OUT") setStatus("error");
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [addLog]);

  const handleInsert = async () => {
    if (!newTitle.trim()) return;
    await supabase.from("posts").insert({
      title: newTitle.trim(),
      content: newContent.trim() || null,
      status: "published",
    });
    setNewTitle("");
    setNewContent("");
  };

  const handleUpdate = async (id: string) => {
    if (!editTitle.trim()) return;
    await supabase
      .from("posts")
      .update({ title: editTitle.trim(), updated_at: new Date().toISOString() })
      .eq("id", id);
    setEditingId(null);
    setEditTitle("");
  };

  const handleDelete = async (id: string) => {
    await supabase.from("posts").delete().eq("id", id);
  };

  const eventColor = {
    INSERT: "text-emerald-400 bg-emerald-950 border-emerald-800",
    UPDATE: "text-sky-400 bg-sky-950 border-sky-800",
    DELETE: "text-red-400 bg-red-950 border-red-800",
  };

  return (
    <div className="flex gap-6 h-full">
      {/* 왼쪽: 조작 패널 */}
      <div className="flex-1 flex flex-col gap-4">
        {/* 연결 상태 */}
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
          <span className="text-zinc-400">
            {status === "connected"
              ? "Realtime 연결됨"
              : status === "error"
                ? "연결 오류 (환경변수 확인)"
                : "연결 중..."}
          </span>
        </div>

        {/* INSERT 폼 */}
        <div className="rounded-xl border border-zinc-700 bg-zinc-900 p-4">
          <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-3">
            INSERT — 새 포스트 추가
          </h3>
          <div className="flex flex-col gap-2">
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleInsert()}
              placeholder="제목 (Enter로 추가)"
              className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
            />
            <input
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              placeholder="내용 (선택)"
              className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
            />
            <button
              onClick={handleInsert}
              className="bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium rounded-lg px-4 py-2 transition-colors"
            >
              추가 (INSERT)
            </button>
          </div>
        </div>

        {/* 포스트 목록 */}
        <div className="rounded-xl border border-zinc-700 bg-zinc-900 p-4 flex-1">
          <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-3">
            posts 테이블 ({posts.length}개)
          </h3>
          {posts.length === 0 ? (
            <p className="text-sm text-zinc-600 text-center py-6">
              포스트가 없습니다. 위에서 추가해보세요.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {posts.map((post) => (
                <div
                  key={post.id}
                  className="flex items-center gap-3 bg-zinc-800 rounded-lg px-3 py-2.5"
                >
                  {editingId === post.id ? (
                    <>
                      <input
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleUpdate(post.id);
                          if (e.key === "Escape") setEditingId(null);
                        }}
                        autoFocus
                        className="flex-1 bg-zinc-700 border border-sky-500 rounded px-2 py-1 text-sm text-white focus:outline-none"
                      />
                      <button
                        onClick={() => handleUpdate(post.id)}
                        className="text-xs text-sky-400 hover:text-sky-300"
                      >
                        저장
                      </button>
                      <button
                        onClick={() => setEditingId(null)}
                        className="text-xs text-zinc-500 hover:text-zinc-300"
                      >
                        취소
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-white truncate">
                          {post.title}
                        </p>
                        {post.content && (
                          <p className="text-xs text-zinc-500 truncate">
                            {post.content}
                          </p>
                        )}
                      </div>
                      <button
                        onClick={() => {
                          setEditingId(post.id);
                          setEditTitle(post.title);
                        }}
                        className="text-xs text-sky-400 hover:text-sky-300 shrink-0"
                      >
                        수정
                      </button>
                      <button
                        onClick={() => handleDelete(post.id)}
                        className="text-xs text-red-400 hover:text-red-300 shrink-0"
                      >
                        삭제
                      </button>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 오른쪽: 이벤트 로그 */}
      <div className="w-72 shrink-0 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
            Realtime 이벤트 로그
          </h3>
          <button
            onClick={() => setLogs([])}
            className="text-xs text-zinc-600 hover:text-zinc-400"
          >
            지우기
          </button>
        </div>
        <div className="flex flex-col gap-1.5 overflow-y-auto">
          {logs.length === 0 ? (
            <p className="text-sm text-zinc-600 text-center py-8">
              이벤트를 기다리는 중...
              <br />
              <span className="text-xs">포스트를 추가/수정/삭제해보세요</span>
            </p>
          ) : (
            logs.map((log) => (
              <div
                key={log.id}
                className={`rounded-lg border px-3 py-2.5 text-xs ${eventColor[log.event]}`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono font-semibold">{log.event}</span>
                  <span className="text-zinc-500">{log.timestamp}</span>
                </div>
                {log.payload && (
                  <p className="truncate opacity-70">{log.payload.title}</p>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

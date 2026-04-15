"use client";

import { useEffect, useRef, useState } from "react";
import { createBrowserClient } from "@/lib/supabase/client";
import type { RealtimeChannel } from "@supabase/supabase-js";

type ChatMessage = {
  id: string;
  userId: string;
  username: string;
  text: string;
  timestamp: string;
};

// 랜덤 사용자 이름 생성 (탭마다 다르게)
function randomUsername() {
  const names = ["철수", "영희", "민준", "서연", "하준", "지우", "도현", "수아"];
  return names[Math.floor(Math.random() * names.length)] + Math.floor(Math.random() * 100);
}

export function BroadcastDemo() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<"connecting" | "connected" | "error">("connecting");
  const channelRef = useRef<RealtimeChannel | null>(null);
  const usernameRef = useRef(randomUsername());
  const userIdRef = useRef(crypto.randomUUID());
  const bottomRef = useRef<HTMLDivElement>(null);
  const supabase = createBrowserClient();

  useEffect(() => {
    const channel = supabase.channel("broadcast-chat-demo", {
      config: { broadcast: { self: true } },
    });

    // 메시지 수신
    channel.on("broadcast", { event: "chat-message" }, ({ payload }) => {
      setMessages((prev) => [...prev, payload as ChatMessage]);
    });

    channel.subscribe((s) => {
      if (s === "SUBSCRIBED") setStatus("connected");
      if (s === "CHANNEL_ERROR" || s === "TIMED_OUT") setStatus("error");
    });

    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async () => {
    if (!input.trim() || !channelRef.current) return;
    const msg: ChatMessage = {
      id: crypto.randomUUID(),
      userId: userIdRef.current,
      username: usernameRef.current,
      text: input.trim(),
      timestamp: new Date().toLocaleTimeString("ko-KR"),
    };
    await channelRef.current.send({
      type: "broadcast",
      event: "chat-message",
      payload: msg,
    });
    setInput("");
  };

  return (
    <div className="flex flex-col h-96">
      {/* 상태 바 */}
      <div className="flex items-center justify-between mb-3">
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
            {status === "connected" ? "연결됨" : status === "error" ? "오류" : "연결 중..."}
          </span>
        </div>
        <div className="text-xs text-zinc-500 bg-zinc-800 rounded-full px-3 py-1">
          나: <span className="text-sky-400">{usernameRef.current}</span>
        </div>
      </div>

      {/* 메시지 목록 */}
      <div className="flex-1 overflow-y-auto rounded-xl border border-zinc-700 bg-zinc-900 p-3 flex flex-col gap-2 mb-3">
        {messages.length === 0 ? (
          <p className="text-sm text-zinc-600 text-center mt-8">
            메시지가 없습니다.
            <br />
            <span className="text-xs">탭을 2개 열고 대화해보세요!</span>
          </p>
        ) : (
          messages.map((msg) => {
            const isMe = msg.userId === userIdRef.current;
            return (
              <div
                key={msg.id}
                className={`flex flex-col gap-0.5 ${isMe ? "items-end" : "items-start"}`}
              >
                <span className="text-xs text-zinc-500 px-1">
                  {isMe ? "나" : msg.username} · {msg.timestamp}
                </span>
                <div
                  className={`max-w-xs rounded-xl px-3 py-2 text-sm ${
                    isMe
                      ? "bg-sky-600 text-white"
                      : "bg-zinc-800 text-zinc-200"
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* 입력창 */}
      <div className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && sendMessage()}
          placeholder="메시지 입력 (Enter로 전송)"
          className="flex-1 bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-sky-500"
        />
        <button
          onClick={sendMessage}
          className="bg-sky-600 hover:bg-sky-500 text-white text-sm font-medium rounded-lg px-4 py-2 transition-colors"
        >
          전송
        </button>
      </div>
    </div>
  );
}

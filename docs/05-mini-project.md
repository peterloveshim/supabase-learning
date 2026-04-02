# 모듈 5: 통합 미니 프로젝트 (2시간)

> 실시간 댓글 시스템 구현 (PostgreSQL + RLS + Realtime + Edge Function 통합)

---

## 스키마 설계

```sql
-- 마이그레이션: supabase/migrations/001_comments.sql

-- 댓글 테이블
CREATE TABLE comments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  post_id UUID NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  content TEXT NOT NULL CHECK (char_length(content) BETWEEN 1 AND 1000),
  is_deleted BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 인덱스
CREATE INDEX idx_comments_post_id ON comments(post_id);
CREATE INDEX idx_comments_user_id ON comments(user_id);

-- updated_at 자동 갱신
CREATE TRIGGER set_comments_updated_at
  BEFORE UPDATE ON comments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- RLS 활성화
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;

-- 정책: 삭제되지 않은 댓글은 모두 조회 가능
CREATE POLICY "Anyone can read active comments"
ON comments FOR SELECT
USING (is_deleted = FALSE);

-- 정책: 인증 사용자만 댓글 작성 (user_id 강제)
CREATE POLICY "Authenticated users can comment"
ON comments FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- 정책: 본인 댓글만 수정/삭제
CREATE POLICY "Authors can manage own comments"
ON comments FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Realtime 활성화
ALTER PUBLICATION supabase_realtime ADD TABLE comments;
```

---

## Next.js 구현

```typescript
// hooks/useComments.ts
"use client";
import { useEffect, useState } from "react";
import { createBrowserClient } from "@/lib/supabase/client";
import type { Database } from "@/types/supabase";

type Comment = Database["public"]["Tables"]["comments"]["Row"];

export function useComments(postId: string) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createBrowserClient();

  useEffect(() => {
    // 초기 로드
    supabase
      .from("comments")
      .select("*, profiles(username, avatar_url)")
      .eq("post_id", postId)
      .eq("is_deleted", false)
      .order("created_at", { ascending: true })
      .then(({ data }) => {
        setComments(data ?? []);
        setLoading(false);
      });

    // Realtime 구독
    const channel = supabase
      .channel(`comments-${postId}`)
      .on<Comment>(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "comments",
          filter: `post_id=eq.${postId}`,
        },
        (payload) => setComments((prev) => [...prev, payload.new]),
      )
      .on<Comment>(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "comments",
          filter: `post_id=eq.${postId}`,
        },
        (payload) => {
          if (payload.new.is_deleted) {
            setComments((prev) => prev.filter((c) => c.id !== payload.new.id));
          } else {
            setComments((prev) =>
              prev.map((c) => (c.id === payload.new.id ? payload.new : c)),
            );
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [postId]);

  const addComment = async (content: string): Promise<void> => {
    const { error } = await supabase
      .from("comments")
      .insert({ post_id: postId, content });
    if (error) throw error;
  };

  const deleteComment = async (commentId: string): Promise<void> => {
    const { error } = await supabase
      .from("comments")
      .update({ is_deleted: true })
      .eq("id", commentId);
    if (error) throw error;
  };

  return { comments, loading, addComment, deleteComment };
}
```

---

## Edge Function: 댓글 알림 발송

```typescript
// supabase/functions/comment-notification/index.ts
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

serve(async (req) => {
  // Database Webhook에서 호출 (새 댓글 INSERT 시)
  const { record } = await req.json(); // Supabase DB Webhook payload

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  // 게시물 작성자 조회
  const { data: post } = await supabase
    .from("posts")
    .select("user_id, title")
    .eq("id", record.post_id)
    .single();

  // 댓글 작성자 != 게시물 작성자인 경우만 알림
  if (post && post.user_id !== record.user_id) {
    await supabase.from("notifications").insert({
      user_id: post.user_id,
      type: "new_comment",
      message: `"${post.title}" 게시물에 새 댓글이 달렸습니다.`,
      metadata: { comment_id: record.id, post_id: record.post_id },
    });
  }

  return new Response(JSON.stringify({ ok: true }), {
    headers: { "Content-Type": "application/json" },
  });
});
```

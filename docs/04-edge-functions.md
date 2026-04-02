# 모듈 4: Edge Functions (5시간)

---

## 4-1. Edge Functions 개요 (0.5h)

```
특징:
- Deno 런타임 (Node.js 아님!) → import URL 방식
- TypeScript 네이티브
- 전 세계 엣지 서버에서 실행 (글로벌 저지연)
- Next.js API Routes와 용도 유사하지만 Supabase 생태계와 긴밀 통합

언제 사용?
✅ 웹훅 처리 (Stripe, GitHub 등)
✅ 이메일 발송
✅ 외부 API 연동 (비밀 키 필요한 경우)
✅ 스케줄링 (크론잡)
✅ 클라이언트에 노출하면 안 되는 로직
✅ 대용량 파일 처리

언제 사용 안 함?
❌ 간단한 CRUD → Supabase 클라이언트로 직접
❌ 복잡한 패키지 의존성 많은 경우 (Deno 호환성 확인 필요)
```

---

## 4-2. 개발 환경 설정 (0.5h)

```bash
# Supabase CLI 설치
npm install -g supabase

# 로그인
supabase login

# 프로젝트 초기화 (기존 Next.js 프로젝트 루트에서)
supabase init

# 생성된 구조
# supabase/
#   config.toml        # 로컬 설정
#   functions/         # Edge Functions
#   migrations/        # DB 마이그레이션 (git으로 관리)
#   seed.sql           # 시드 데이터

# 로컬 Supabase 시작 (Docker 필요)
supabase start

# 로컬 서비스 확인
supabase status
# API URL: http://localhost:54321
# Studio URL: http://localhost:54323
# DB URL: postgresql://postgres:postgres@localhost:54322/postgres
```

---

## 4-3. Edge Function 작성 (2h)

### 기본 구조

```typescript
// supabase/functions/my-function/index.ts
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// CORS 헤더 (브라우저에서 직접 호출 시 필요)
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

serve(async (req: Request) => {
  // CORS preflight 처리
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // 1. 요청 파싱
    const { userId, action } = await req.json();

    // 2. 인증 토큰으로 사용자 확인
    const authHeader = req.headers.get("Authorization");
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader! } } },
    );

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "인증이 필요합니다" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 3. 비즈니스 로직 (service_role로 DB 작업 시)
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data, error } = await supabaseAdmin
      .from("some_table")
      .insert({ user_id: user.id, action })
      .select()
      .single();

    if (error) throw error;

    return new Response(JSON.stringify({ data }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    const error = err as Error;
    return new Response(JSON.stringify({ error: error.message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
```

### 실전 패턴 1: Stripe 결제 웹훅

```typescript
// supabase/functions/stripe-webhook/index.ts
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@13.0.0?target=deno";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, {
  apiVersion: "2023-10-16",
  httpClient: Stripe.createFetchHttpClient(),
});

serve(async (req) => {
  const signature = req.headers.get("stripe-signature");
  const body = await req.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature!,
      Deno.env.get("STRIPE_WEBHOOK_SECRET")!,
    );
  } catch (err) {
    return new Response(`Webhook Error: ${err.message}`, { status: 400 });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      await supabase.from("orders").insert({
        stripe_session_id: session.id,
        user_id: session.metadata?.userId,
        amount: session.amount_total,
        status: "paid",
      });
      break;
    }
    case "customer.subscription.deleted": {
      const subscription = event.data.object as Stripe.Subscription;
      await supabase
        .from("subscriptions")
        .update({ status: "cancelled" })
        .eq("stripe_subscription_id", subscription.id);
      break;
    }
  }

  return new Response(JSON.stringify({ received: true }), {
    headers: { "Content-Type": "application/json" },
  });
});
```

### 실전 패턴 2: 이메일 발송 (Resend)

```typescript
// supabase/functions/send-email/index.ts
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@2.0.0";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS")
    return new Response("ok", { headers: corsHeaders });

  const { to, subject, html } = await req.json();

  const { data, error } = await resend.emails.send({
    from: "noreply@yourdomain.com",
    to,
    subject,
    html,
  });

  if (error) {
    return new Response(JSON.stringify({ error }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  return new Response(JSON.stringify({ data }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
```

---

## 4-4. 로컬 개발 및 배포 (1h)

```bash
# 로컬에서 함수 실행 (Hot reload 지원)
supabase functions serve my-function

# 환경변수 파일 사용
supabase functions serve my-function --env-file ./supabase/.env.local

# supabase/.env.local 예시
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
RESEND_API_KEY=re_...

# 특정 함수만 실행
supabase functions serve my-function --no-verify-jwt  # JWT 검증 없이 테스트

# 함수 테스트 (curl)
curl -i --location --request POST 'http://localhost:54321/functions/v1/my-function' \
  --header 'Authorization: Bearer YOUR_ANON_KEY' \
  --header 'Content-Type: application/json' \
  --data '{"name":"World"}'

# 배포
supabase functions deploy my-function

# 환경변수 설정 (프로덕션)
supabase secrets set STRIPE_SECRET_KEY=sk_live_...
supabase secrets set RESEND_API_KEY=re_...

# 환경변수 목록 확인
supabase secrets list
```

### 클라이언트에서 호출

```typescript
// 방법 1: supabase.functions.invoke (권장)
const { data, error } = await supabase.functions.invoke("my-function", {
  body: { userId: "123", action: "test" },
  headers: { "x-custom-header": "value" }, // 추가 헤더 필요시
});

// 방법 2: fetch 직접 호출
const response = await fetch(
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/my-function`,
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session?.access_token}`,
    },
    body: JSON.stringify({ data: "value" }),
  },
);
```

---

## 4-5. 크론잡 설정 (1h)

```sql
-- pg_cron 확장 활성화 (Supabase에서 기본 제공)
-- Dashboard → Database → Extensions → pg_cron 활성화

-- 크론잡 생성 (SQL Editor)
SELECT cron.schedule(
  'daily-cleanup',          -- 잡 이름 (고유)
  '0 2 * * *',              -- 크론 표현식 (매일 새벽 2시)
  $$
  DELETE FROM notifications
  WHERE created_at < NOW() - INTERVAL '30 days'
    AND is_read = true;
  $$
);

-- Edge Function 호출 크론잡
SELECT cron.schedule(
  'weekly-report',
  '0 9 * * 1',  -- 매주 월요일 오전 9시
  $$
  SELECT net.http_post(
    url := current_setting('app.supabase_url') || '/functions/v1/weekly-report',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.service_role_key')
    ),
    body := '{}'::jsonb
  );
  $$
);

-- 크론잡 목록 확인
SELECT * FROM cron.job;

-- 크론잡 삭제
SELECT cron.unschedule('daily-cleanup');

-- 실행 이력 확인
SELECT * FROM cron.job_run_details ORDER BY start_time DESC LIMIT 10;
```

```
크론 표현식 참고:
* * * * *
│ │ │ │ └── 요일 (0-7, 0/7=일요일)
│ │ │ └──── 월 (1-12)
│ │ └────── 일 (1-31)
│ └──────── 시 (0-23)
└────────── 분 (0-59)

예시:
0 9 * * *      매일 오전 9시
0 9 * * 1      매주 월요일 오전 9시
0 0 1 * *      매월 1일 자정
*/5 * * * *    5분마다
```

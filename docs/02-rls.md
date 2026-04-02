# 모듈 2: RLS (Row Level Security) (5시간)

---

## 2-1. RLS 개념과 필요성 (0.5h)

```
기존 API 서버 방식:
  클라이언트 → API 서버 → DB
  (API 서버에서 WHERE user_id = ? 로 필터링)

Supabase 방식:
  클라이언트 → Supabase (PostgREST) → DB
  (DB 자체에서 RLS 정책으로 필터링)

⚠️  RLS 비활성화 상태 = 모든 데이터가 anon 키로 접근 가능
```

---

## 2-2. RLS 기본 패턴 (1.5h)

```sql
-- 1단계: RLS 활성화 (테이블 생성 직후 반드시 실행)
ALTER TABLE posts ENABLE ROW LEVEL SECURITY;

-- 기본 동작: RLS 활성화 후 정책 없으면 → 모두 거부 (deny-by-default)

-- 정책 구조
CREATE POLICY "정책 이름"
ON 테이블명
FOR [SELECT | INSERT | UPDATE | DELETE | ALL]
TO [authenticated | anon | service_role | public]  -- 생략하면 모든 역할
USING (/* SELECT, UPDATE, DELETE에서 조회 조건 */)
WITH CHECK (/* INSERT, UPDATE에서 데이터 유효성 검사 */);
```

### 필수 패턴 모음

```sql
-- ① 공개 읽기 + 본인만 수정
CREATE POLICY "Anyone can read published posts"
ON posts FOR SELECT
USING (status = 'published');

CREATE POLICY "Authors can manage own posts"
ON posts FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- ② 로그인 사용자만 접근
CREATE POLICY "Authenticated users only"
ON comments FOR SELECT
TO authenticated
USING (true);  -- 조건 없이 모든 인증 사용자 허용

-- ③ 본인 데이터만 (MY DATA 패턴 - 가장 흔함)
CREATE POLICY "Users can manage own profile"
ON profiles FOR ALL
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- ④ INSERT 시 user_id 자동 설정 강제
CREATE POLICY "Auto set user_id on insert"
ON posts FOR INSERT
WITH CHECK (auth.uid() = user_id);
-- 클라이언트가 다른 user_id로 삽입 시도 → 차단
```

---

## 2-3. 고급 RLS 패턴 (2h)

### 팀/조직 멤버십 기반

```sql
-- 팀 구조 테이블
CREATE TABLE teams (id UUID DEFAULT gen_random_uuid() PRIMARY KEY, name TEXT);
CREATE TABLE team_members (
  team_id UUID REFERENCES teams(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member')),
  PRIMARY KEY (team_id, user_id)
);

-- 팀 멤버만 팀 게시물 조회
CREATE POLICY "Team members can view team posts"
ON posts FOR SELECT
USING (
  team_id IN (
    SELECT team_id FROM team_members
    WHERE user_id = auth.uid()
  )
);

-- 팀 owner/admin만 삭제 가능
CREATE POLICY "Admins can delete team posts"
ON posts FOR DELETE
USING (
  team_id IN (
    SELECT team_id FROM team_members
    WHERE user_id = auth.uid()
    AND role IN ('owner', 'admin')
  )
);
```

### JWT 커스텀 클레임 기반 (RBAC)

```sql
-- ✅ 권장: auth.users에 role 저장 후 함수로 조회
CREATE OR REPLACE FUNCTION auth.user_role()
RETURNS TEXT LANGUAGE sql STABLE AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid()
$$;

CREATE POLICY "Admins can access all posts"
ON posts FOR ALL
USING (auth.user_role() = 'admin');

-- JWT 커스텀 클레임 활용 (Edge Function에서 설정)
-- auth.jwt()->'app_metadata'->>'role' = 'admin'
CREATE POLICY "JWT role check"
ON posts FOR ALL
USING (
  (auth.jwt()->'app_metadata'->>'role')::text = 'admin'
);
```

### 소프트 딜리트 패턴

```sql
ALTER TABLE posts ADD COLUMN deleted_at TIMESTAMPTZ;

-- 삭제된 항목 자동 필터링
CREATE POLICY "Hide soft deleted"
ON posts FOR SELECT
USING (deleted_at IS NULL);

-- UPDATE로 소프트 딜리트 허용
CREATE POLICY "Soft delete own posts"
ON posts FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);
```

---

## 2-4. RLS 성능 최적화 (0.5h)

```sql
-- 문제: 서브쿼리가 매 행마다 실행됨 (느림)
CREATE POLICY "Slow policy"
ON posts FOR SELECT
USING (
  team_id IN (SELECT team_id FROM team_members WHERE user_id = auth.uid())
);

-- ✅ 해결 1: SECURITY DEFINER 함수로 캐싱
CREATE OR REPLACE FUNCTION get_my_team_ids()
RETURNS UUID[] LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT ARRAY(SELECT team_id FROM team_members WHERE user_id = auth.uid())
$$;

CREATE POLICY "Fast policy with function"
ON posts FOR SELECT
USING (team_id = ANY(get_my_team_ids()));

-- ✅ 해결 2: 인덱스 추가
CREATE INDEX idx_team_members_user_id ON team_members(user_id);
CREATE INDEX idx_posts_team_id ON posts(team_id);
CREATE INDEX idx_posts_user_id ON posts(user_id);

-- RLS 정책 확인
SELECT schemaname, tablename, policyname, cmd, qual, with_check
FROM pg_policies
WHERE tablename = 'posts';
```

---

## 2-5. RLS 디버깅 (0.5h)

```sql
-- SQL Editor에서 특정 사용자로 테스트
SET LOCAL role = 'authenticated';
SET LOCAL request.jwt.claims = '{"sub": "user-uuid-here", "role": "authenticated"}';
SELECT * FROM posts;  -- RLS 적용된 결과 확인
RESET role;

-- RLS 우회해서 실제 데이터 확인 (관리자용)
SET LOCAL role = 'service_role';
SELECT * FROM posts;
```

```typescript
// 타입스크립트에서 RLS 디버깅
// anon key → RLS 적용 (일반 사용자)
const supabase = createClient(url, ANON_KEY);
const { data, error } = await supabase.from("posts").select();
console.log("RLS 적용:", data, error);

// service_role key → RLS 우회 (서버 전용!)
const supabaseAdmin = createClient(url, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const { data: allData } = await supabaseAdmin.from("posts").select();
console.log("전체 데이터:", allData);
```

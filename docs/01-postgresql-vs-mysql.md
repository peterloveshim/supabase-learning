# 모듈 1: PostgreSQL vs MySQL 핵심 차이 (4시간)

> MySQL을 알면 PostgreSQL은 70% 아는 것. 나머지 30%가 핵심.

---

## 1-1. 데이터 타입 차이 (1h)

### MySQL에는 없는 PostgreSQL 타입

```sql
-- UUID (MySQL은 VARCHAR로 흉내냄)
CREATE TABLE users (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  -- MySQL: id VARCHAR(36) DEFAULT (UUID())
);

-- JSONB (이진 JSON, 인덱싱 가능 - MySQL의 JSON보다 강력)
CREATE TABLE posts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  metadata JSONB DEFAULT '{}',
  tags TEXT[]  -- 배열 타입 (MySQL에 없음)
);

-- 배열 타입 활용
INSERT INTO posts (tags) VALUES (ARRAY['typescript', 'nextjs', 'supabase']);
SELECT * FROM posts WHERE 'typescript' = ANY(tags);
SELECT * FROM posts WHERE tags @> ARRAY['typescript'];  -- 포함 연산자

-- ENUM (MySQL과 문법 다름)
-- MySQL: ENUM('draft', 'published', 'archived')
-- PostgreSQL: 타입 먼저 생성
CREATE TYPE post_status AS ENUM ('draft', 'published', 'archived');
CREATE TABLE posts (
  status post_status DEFAULT 'draft'
);

-- TIMESTAMPTZ (타임존 포함 - 강력 권장)
CREATE TABLE events (
  created_at TIMESTAMPTZ DEFAULT NOW(),
  -- MySQL: DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- NUMERIC vs DECIMAL (PostgreSQL에서 동일, 금융 데이터 필수)
amount NUMERIC(10, 2)

-- SERIAL vs AUTO_INCREMENT
-- MySQL: id INT AUTO_INCREMENT PRIMARY KEY
-- PostgreSQL (구식): id SERIAL PRIMARY KEY
-- PostgreSQL (권장): id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY
-- Supabase 권장: id UUID DEFAULT gen_random_uuid() PRIMARY KEY
```

### JSONB 활용 (MySQL JSON과 차이점)

```sql
-- JSONB 쿼리 연산자
SELECT metadata->>'name' FROM posts;           -- 텍스트로 추출 (->>)
SELECT metadata->'config' FROM posts;           -- JSON으로 추출 (->)
SELECT metadata#>>'{config,theme}' FROM posts; -- 중첩 경로

-- JSONB 인덱스 (MySQL은 불가)
CREATE INDEX idx_posts_metadata ON posts USING GIN(metadata);
CREATE INDEX idx_posts_name ON posts ((metadata->>'name'));

-- JSONB 업데이트
UPDATE posts SET metadata = metadata || '{"featured": true}';    -- 병합
UPDATE posts SET metadata = metadata - 'old_key';                -- 키 삭제
UPDATE posts SET metadata = jsonb_set(metadata, '{theme}', '"dark"');

-- JSONB 필터링
SELECT * FROM posts WHERE metadata @> '{"status": "active"}';
SELECT * FROM posts WHERE metadata ? 'optional_field';  -- 키 존재 여부
```

---

## 1-2. SQL 문법 차이 (1h)

### 문자열 처리

```sql
-- 문자열 연결
-- MySQL: CONCAT(first_name, ' ', last_name) 또는 first_name || ' ' || last_name
-- PostgreSQL: || 연산자 권장
SELECT first_name || ' ' || last_name AS full_name FROM users;

-- 문자열 함수 차이
-- MySQL: IFNULL(col, 'default')
-- PostgreSQL: COALESCE(col, 'default')  ← 표준 SQL
SELECT COALESCE(nickname, username) AS display_name FROM users;
-- nickname, username 둘 다 NULL 일 경우 NULL 반환, 방지하려면 아래와 같이
SELECT COALESCE(nickname, username, '이름없음') AS display_name FROM users;

-- 테이블 생성
CREATE TABLE post_tags (
    id SERIAL PRIMARY KEY,
    post_id INT NOT NULL,
    tag VARCHAR(50) NOT NULL
);

-- 데이터 입력
INSERT INTO post_tags (post_id, tag) VALUES
    (1, 'PostgreSQL'),
    (1, 'Database'),
    (1, 'Backend'),
    (2, 'React'),
    (2, 'Frontend'),
    (3, 'Docker'),
    (3, 'DevOps'),
    (3, 'CI/CD'),
    (3, 'AWS');

-- MySQL: GROUP_CONCAT(name SEPARATOR ', ')
-- PostgreSQL: STRING_AGG(name, ', ')
SELECT STRING_AGG(tag, ', ' ORDER BY tag) FROM post_tags GROUP BY post_id;
```

### UPSERT - UPdate + inSERT (중요 차이!)

```sql
-- 1. id=1이 없으면 → 그냥 INSERT (WHERE 조건 무관)
-- 2. id=1이 있고, status != 'deleted'이면 → UPDATE 실행
-- 3. id=1이 있고, status = 'deleted'이면 → INSERT도 UPDATE도 안 함 (아무 일도 안 일어남)

-- MySQL: INSERT ... ON DUPLICATE KEY UPDATE
INSERT INTO users (id, email, name) VALUES (1, 'test@test.com', 'John')
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- PostgreSQL: INSERT ... ON CONFLICT DO UPDATE (더 명시적)
INSERT INTO users (id, email, name) VALUES (1, 'test@test.com', 'John')
ON CONFLICT (id) DO UPDATE
  SET name = EXCLUDED.name,          -- EXCLUDED = 삽입하려던 값
      updated_at = NOW()
WHERE users.status != 'deleted';     -- 조건부 업데이트도 가능

-- 충돌 시 무시
INSERT INTO logs (id, message) VALUES (1, 'test')
ON CONFLICT DO NOTHING;
```

### LIMIT/OFFSET vs FETCH

```sql
-- 둘 다 PostgreSQL에서 동작하지만 표준은 FETCH
SELECT * FROM posts ORDER BY created_at DESC LIMIT 10 OFFSET 20;

-- 표준 SQL 방식 (동일 결과)
SELECT * FROM posts ORDER BY created_at DESC
FETCH FIRST 10 ROWS ONLY OFFSET 20 ROWS;
```

### 날짜/시간 처리

```sql
-- MySQL: DATE_FORMAT(created_at, '%Y-%m-%d')
-- PostgreSQL: TO_CHAR(created_at, 'YYYY-MM-DD')
SELECT TO_CHAR(created_at, 'YYYY-MM-DD HH24:MI') FROM posts;

-- MySQL: DATE_ADD(NOW(), INTERVAL 7 DAY)
-- PostgreSQL: NOW() + INTERVAL '7 days'
SELECT NOW() + INTERVAL '7 days';
SELECT NOW() - INTERVAL '1 month 3 days';

-- 타임존 변환
-- created_at이 TIMESTAMPTZ (타임존 포함)인 경우:
-- - 첫 번째 AT TIME ZONE 'UTC' → 타임존 정보를 떼고 UTC 기준 TIMESTAMP(타임존 없음)로 변환
-- - 두 번째 AT TIME ZONE 'Asia/Seoul' → 이 값을 서울 시간대로 해석해서 다시 TIMESTAMPTZ로 변환
-- created_at이 TIMESTAMP (타임존 없음)인 경우:
-- - 첫 번째 AT TIME ZONE 'UTC' → "이 값은 UTC야"라고 지정하여 TIMESTAMPTZ로 변환
-- - 두 번째 AT TIME ZONE 'Asia/Seoul' → 서울 시간대 기준 TIMESTAMP로 변환
SELECT created_at AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Seoul' FROM posts;

-- 날짜 추출
SELECT EXTRACT(YEAR FROM created_at), DATE_PART('month', created_at) FROM posts;
SELECT EXTRACT(YEAR FROM created_at), EXTRACT(MONTH FROM created_at) FROM posts; -- DATE_PART 대신 EXTRACT 권장
SELECT DATE_TRUNC('day', created_at) FROM posts;  -- 일 단위로 절삭, 시간을 00:00:00.000
```

---

## 1-3. PostgreSQL 고유 기능 (1.5h)

### CTE (WITH 절) - MySQL 8.0+과 유사하지만 더 강력

```sql
-- 테스트용 테이블 생성
CREATE TABLE comments (
  id       SERIAL PRIMARY KEY,
  content  TEXT NOT NULL,
  parent_id INT REFERENCES comments(id)
);

-- 테스트 데이터 입력
INSERT INTO comments (id, content, parent_id) VALUES
  (1, '최상위 댓글 A', NULL),
  (2, '최상위 댓글 B', NULL),
  (3, 'A의 답글 1',   1),
  (4, 'A의 답글 2',   1),
  (5, 'A의 답글 1-1', 3),
  (6, 'B의 답글 1',   2);
```

```sql
-- 재귀 CTE (계층 구조 - 카테고리 트리, 댓글 등)
-- 기본 케이스가 최초에 한번 실행 되고 이후 UNION ALL 아래 부분이 재귀적으로 실행
-- 더 이상 매칭되는 데이터가 없으면 재귀가 자동으로 정지
WITH RECURSIVE comment_tree AS (
  -- 기본 케이스: 최상위 댓글
  SELECT id, content, parent_id, 0 AS depth
  FROM comments
  WHERE parent_id IS NULL

  UNION ALL

  -- 재귀 케이스: 자식 댓글
  SELECT c.id, c.content, c.parent_id, ct.depth + 1
  FROM comments c
  JOIN comment_tree ct ON c.parent_id = ct.id
)
SELECT * FROM comment_tree ORDER BY depth;
```

### Window Functions (분석 함수) - MySQL 8.0+과 유사

- GROUP BY처럼 집계를 하되, 행을 합치지 않고 각 행을 그대로 유지하면서 계산 결과를 붙여주는 함수입니다.

```sql
-- 테스트용 테이블 생성
CREATE TABLE leaderboard (
  id    SERIAL PRIMARY KEY,
  name  TEXT NOT NULL,
  score INT  NOT NULL
);

INSERT INTO leaderboard (name, score) VALUES
  ('Alice', 95),
  ('Bob',   80),
  ('Carol', 95),
  ('Dave',  70),
  ('Eve',   88);

CREATE TABLE daily_revenue (
  date    DATE           NOT NULL PRIMARY KEY,
  revenue NUMERIC(12, 2) NOT NULL
);

INSERT INTO daily_revenue (date, revenue) VALUES
  ('2024-01-01', 120000),
  ('2024-01-02',  95000),
  ('2024-01-03', 150000),
  ('2024-01-04', 110000),
  ('2024-01-05', 130000),
  ('2024-01-06',  98000),
  ('2024-01-07', 175000);

CREATE TABLE products (
  id           SERIAL         PRIMARY KEY,
  category     TEXT           NOT NULL,
  product_name TEXT           NOT NULL,
  sales        NUMERIC(12, 2) NOT NULL
);

INSERT INTO products (category, product_name, sales) VALUES
  ('전자제품', '노트북 A',    5000000),
  ('전자제품', '스마트폰 B',  3000000),
  ('전자제품', '태블릿 C',    1500000),
  ('전자제품', '이어폰 D',     800000),
  ('의류',    '재킷 A',       200000),
  ('의류',    '티셔츠 B',      80000),
  ('의류',    '바지 C',       120000),
  ('식품',    '원두커피 A',    50000),
  ('식품',    '초콜릿 B',      30000),
  ('식품',    '과자 C',        20000);
```

```sql
-- 순위 매기기
SELECT
  name,
  score,
  RANK() OVER (ORDER BY score DESC) AS rank,
  DENSE_RANK() OVER (ORDER BY score DESC) AS dense_rank,
  ROW_NUMBER() OVER (ORDER BY score DESC) AS row_num
FROM leaderboard;

-- 누적 합계
SELECT
  date,
  revenue,
  SUM(revenue) OVER (ORDER BY date) AS cumulative_revenue,
  AVG(revenue) OVER (
    ORDER BY date
    ROWS BETWEEN 6 PRECEDING AND CURRENT ROW
  ) AS moving_avg_7d
FROM daily_revenue;

-- 파티션별 순위 (카테고리별 TOP N)
SELECT * FROM (
  SELECT
    category,
    product_name,
    sales,
    ROW_NUMBER() OVER (PARTITION BY category ORDER BY sales DESC) AS rank_in_category
  FROM products
) ranked
WHERE rank_in_category <= 3;
```

### Full Text Search (MySQL보다 훨씬 강력)

```sql
-- 테스트용 테이블 생성
-- to_tsvector는 텍스트를 검색 가능한 토큰(단어) 목록으로 변환하는 함수
-- SELECT to_tsvector('english', 'Supabase Realtime은 PostgreSQL 변경사항을 실시간으로');
-- 'postgresql':3 'realtime은':2 'supabase':1 '변경사항을':4 '실시간으로':5
-- 소문자로 정규화하고, 각 단어에 위치 번호를 붙여서 저장합니다.
-- 'english'는 영어 기준으로 불용어(the, is, a 등) 제거와 어간 추출(running → run)을 하라는 설정, 한국어 별도 처리 필요
-- 한국어 등 언어 설정, 각 행의 제목+본문을 토큰으로 쪼개서 GIN 인덱스에 미리 저장하는 인덱스

CREATE TABLE fts_posts (
  id      SERIAL PRIMARY KEY,
  title   TEXT NOT NULL,
  content TEXT NOT NULL,
  fts     tsvector GENERATED ALWAYS AS (to_tsvector('english', title || ' ' || content)) STORED
);

INSERT INTO fts_posts (title, content) VALUES
  ('Supabase Realtime 소개',      'Supabase Realtime은 PostgreSQL 변경사항을 실시간으로 구독할 수 있는 기능입니다.'),
  ('Next.js와 Supabase 연동',     'Next.js App Router에서 Supabase 클라이언트를 사용하는 방법을 알아봅니다.'),
  ('PostgreSQL 전문 검색 활용',    'Full Text Search를 사용하면 대용량 텍스트 데이터를 효율적으로 검색할 수 있습니다.'),
  ('Supabase Storage 파일 업로드', 'Supabase Storage로 이미지와 파일을 안전하게 저장하고 관리하는 방법입니다.');
```

```sql
CREATE INDEX idx_posts_fts ON fts_posts USING GIN(fts);

-- 검색 쿼리
-- plainto_tsquery — 검색어를 검색용 토큰으로 변환
-- SELECT plainto_tsquery('english', 'supabase realtime')
-- 결과: 'supabas' & 'realtime', AND 조건
-- ts_rank : 매칭되는지 관련도 점수, 검색어 토큰이 문서에 많이 가까이 나타날수록 점수가 높음

SELECT *, ts_rank( --
  to_tsvector('english', title || ' ' || content),
  plainto_tsquery('english', 'supabase realtime')
) AS relevance
FROM fts_posts
WHERE to_tsvector('english', title || ' ' || content)
  @@ plainto_tsquery('english', 'supabase realtime') -- supabase, reatime 모두 포함
ORDER BY relevance DESC;

-- Supabase 클라이언트로 FTS
const { data } = await supabase
  .from('fts_posts')
  .select()
  .textSearch('fts', 'supabase realtime', {
    type: 'websearch',
    config: 'english'
  })
```

### Stored Functions & Procedures

- Functions: 값을 반환, 쿼리 안에서 호출이 가능, 내부에서 트랜잭션 제어 불가
- Procedures: 값을 반환하지 않고 작업을 수행, 내부에서 트랜잭션을 제어할 수 있음
- 실무에서는 supabase rpc로 호출 가능하나 실무에서는 function을 많이 쓴다

```sql
-- 테스트용 테이블 생성 (user_id 포함 버전으로 재생성)
DROP TABLE IF EXISTS comments CASCADE;
DROP TABLE IF EXISTS posts    CASCADE;

CREATE TABLE posts (
  id         UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id    UUID,
  title      TEXT           NOT NULL,
  updated_at TIMESTAMPTZ    DEFAULT NOW()
);

CREATE TABLE comments (
  id        SERIAL PRIMARY KEY,
  content   TEXT NOT NULL,
  parent_id INT  REFERENCES comments(id),
  user_id   UUID
);

-- 테스트 데이터
INSERT INTO posts (user_id, title) VALUES
  ('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::UUID, '첫 번째 글'),
  ('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::UUID, '두 번째 글'),
  ('b1ffd000-0d1c-4ef8-bb6d-6bb9bd380b22'::UUID, '세 번째 글');

INSERT INTO comments (content, user_id) VALUES
  ('댓글 1', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::UUID),
  ('댓글 2', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::UUID),
  ('댓글 3', 'b1ffd000-0d1c-4ef8-bb6d-6bb9bd380b22'::UUID);
```

```sql
-- MySQL stored procedure와 달리 PostgreSQL은 함수 중심
-- Supabase에서 .rpc()로 호출 가능

-- 기본 함수 (RETURNS 타입 명시)
-- RETURN QUERY는 뒤에 오는 SELECT 결과를 함수의 반환값으로 내보냄
CREATE OR REPLACE FUNCTION get_user_stats(user_uuid UUID)
RETURNS TABLE(post_count BIGINT, comment_count BIGINT)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT
    (SELECT COUNT(*) FROM posts WHERE user_id = user_uuid),
    (SELECT COUNT(*) FROM comments WHERE user_id = user_uuid);
END;
$$;


-- 위 함수 확인
SELECT * FROM get_user_stats('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11')

-- 클라이언트 호출
const { data } = await supabase.rpc('get_user_stats', { user_uuid: userId })

-- 트리거 함수 (updated_at 자동 갱신)
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON posts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
```

---

## 1-4. Supabase 특화 PostgreSQL 설정 (0.5h)

```sql
-- auth.uid() - 현재 인증된 사용자 UUID (RLS의 핵심)
SELECT auth.uid();

-- auth.role() - 현재 역할 ('anon', 'authenticated', 'service_role')
SELECT auth.role();

-- auth.jwt() - 전체 JWT 클레임 조회
SELECT auth.jwt();

-- 확장 기능 (Supabase에서 기본 활성화)
-- uuid-ossp: gen_random_uuid()
-- pgcrypto: 암호화 함수
-- pgjwt: JWT 처리
-- pg_stat_statements: 쿼리 성능 분석

-- 자주 쓰는 Supabase 시스템 스키마
-- public: 사용자 테이블 (기본)
-- auth: 인증 관련 (users 테이블 등)
-- storage: 파일 스토리지
-- realtime: Realtime 구독 관련

-- auth.users와 public.profiles 연동 패턴 (필수 패턴!)
CREATE TABLE public.profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  username TEXT UNIQUE,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 신규 가입 시 자동으로 profiles 생성하는 트리거
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO public.profiles (id, username)
  VALUES (NEW.id, NEW.raw_user_meta_data->>'username');
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

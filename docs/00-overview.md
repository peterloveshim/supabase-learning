# Supabase 핵심 기능 학습 가이드 (20시간 완성 커리큘럼)

> 대상: 9년차 풀스택 개발자 | MySQL 경험 있음 | Supabase 입문
> 총 학습 시간: 20시간 | 실습 중심 구성

---

## 전체 커리큘럼 요약

| 모듈 | 주제                          | 시간 | 파일                                                     |
| ---- | ----------------------------- | ---- | -------------------------------------------------------- |
| 1    | PostgreSQL vs MySQL 핵심 차이 | 4h   | [01-postgresql-vs-mysql.md](./01-postgresql-vs-mysql.md) |
| 2    | RLS (Row Level Security)      | 5h   | [02-rls.md](./02-rls.md)                                 |
| 3    | Realtime                      | 4h   | [03-realtime.md](./03-realtime.md)                       |
| 4    | Edge Functions                | 5h   | [04-edge-functions.md](./04-edge-functions.md)           |
| 5    | 통합 미니 프로젝트            | 2h   | [05-mini-project.md](./05-mini-project.md)               |

---

## 학습 진행 체크리스트

### 모듈 1: PostgreSQL (4h)

- [ ] UUID, JSONB, 배열 타입 사용해보기
- [ ] UPSERT ON CONFLICT 작성
- [ ] 재귀 CTE로 트리 구조 쿼리
- [ ] Window Function으로 순위 쿼리
- [ ] auth.users + profiles 연동 트리거 작성

### 모듈 2: RLS (5h)

- [ ] 테이블에 RLS 활성화 후 정책 없을 때 동작 확인
- [ ] 기본 4가지 정책(SELECT/INSERT/UPDATE/DELETE) 작성
- [ ] 팀 멤버십 기반 정책 구현
- [ ] SQL Editor에서 특정 사용자로 전환하여 RLS 테스트
- [ ] anon vs authenticated vs service_role 차이 확인

### 모듈 3: Realtime (4h)

- [ ] postgres_changes로 INSERT/UPDATE/DELETE 모두 구독
- [ ] filter 옵션으로 특정 데이터만 수신
- [ ] Broadcast로 실시간 메시지 전송/수신
- [ ] Presence로 온라인 사용자 목록 구현
- [ ] 컴포넌트 unmount 시 채널 cleanup 확인

### 모듈 4: Edge Functions (5h)

- [ ] 로컬에서 함수 실행 및 curl로 테스트
- [ ] JWT 인증 처리 구현
- [ ] Stripe 웹훅 또는 이메일 발송 구현
- [ ] 환경변수 설정 및 배포
- [ ] 크론잡 등록 및 실행 확인

### 모듈 5: 통합 프로젝트 (2h)

- [ ] 4가지 기능 모두 통합한 기능 구현
- [ ] TypeScript 타입 생성 및 적용
- [ ] pnpm typecheck && pnpm lint 통과

---

## 빠른 참고: MySQL vs PostgreSQL 주요 차이

| 항목           | MySQL                         | PostgreSQL                         |
| -------------- | ----------------------------- | ---------------------------------- |
| AUTO_INCREMENT | `AUTO_INCREMENT`              | `GENERATED ALWAYS AS IDENTITY`     |
| 문자열 합치기  | `CONCAT()`                    | `\|\|` 연산자                      |
| NULL 처리      | `IFNULL()`                    | `COALESCE()`                       |
| UPSERT         | `ON DUPLICATE KEY UPDATE`     | `ON CONFLICT DO UPDATE`            |
| JSON           | `JSON` (텍스트)               | `JSONB` (바이너리, 인덱싱 가능)    |
| 배열           | 없음                          | `TEXT[]`, `INT[]` 등               |
| 날짜 연산      | `DATE_ADD(d, INTERVAL 1 DAY)` | `d + INTERVAL '1 day'`             |
| 그룹 합치기    | `GROUP_CONCAT()`              | `STRING_AGG()`                     |
| 타임존         | `DATETIME`                    | `TIMESTAMPTZ` (권장)               |
| 대소문자 비교  | 기본 case-insensitive         | 기본 case-sensitive (`ILIKE` 사용) |
| Enum 정의      | 컬럼 인라인                   | 타입 먼저 생성 후 사용             |

---

## 유용한 리소스

- [Supabase 공식 문서](https://supabase.com/docs)
- [PostgreSQL 공식 문서](https://www.postgresql.org/docs/)
- [Supabase GitHub Examples](https://github.com/supabase/supabase/tree/master/examples)
- [RLS 정책 가이드](https://supabase.com/docs/guides/auth/row-level-security)
- [Edge Functions 예제](https://github.com/supabase/supabase/tree/master/examples/edge-functions)
- [Deno 표준 라이브러리](https://deno.land/std)

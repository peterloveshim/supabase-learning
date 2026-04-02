# Supabase 핵심 기능 학습 저장소

> 대상: 9년차 풀스택 개발자 | MySQL 경험 있음 | Supabase 입문  
> 총 학습 시간: 20시간 | 실습 중심 구성

---

## 학습 모듈

| 모듈 | 주제 | 시간 | 내용 |
|------|------|------|------|
| 0 | 전체 커리큘럼 & 체크리스트 | - | [docs/00-overview.md](./docs/00-overview.md) |
| 1 | PostgreSQL vs MySQL 핵심 차이 | 4h | [docs/01-postgresql-vs-mysql.md](./docs/01-postgresql-vs-mysql.md) |
| 2 | RLS (Row Level Security) | 5h | [docs/02-rls.md](./docs/02-rls.md) |
| 3 | Realtime | 4h | [docs/03-realtime.md](./docs/03-realtime.md) |
| 4 | Edge Functions | 5h | [docs/04-edge-functions.md](./docs/04-edge-functions.md) |
| 5 | 통합 미니 프로젝트 | 2h | [docs/05-mini-project.md](./docs/05-mini-project.md) |

---

## 모듈별 주요 내용

### [모듈 0: 전체 커리큘럼](./docs/00-overview.md)
- 학습 진행 체크리스트
- MySQL vs PostgreSQL 빠른 비교표
- 유용한 리소스 링크 모음

### [모듈 1: PostgreSQL vs MySQL](./docs/01-postgresql-vs-mysql.md)
- UUID, JSONB, 배열 타입 등 PostgreSQL 고유 타입
- UPSERT (`ON CONFLICT DO UPDATE`) 문법 차이
- Window Function, 재귀 CTE
- 날짜/타임존 처리 (`TIMESTAMPTZ`, `AT TIME ZONE`)
- `auth.users` 연동 트리거 패턴

### [모듈 2: RLS (Row Level Security)](./docs/02-rls.md)
- RLS 개념과 `deny-by-default` 동작 방식
- `USING` / `WITH CHECK` 기본 패턴 4가지
- 팀/조직 멤버십 기반 고급 정책
- JWT 커스텀 클레임 RBAC 패턴
- 성능 최적화 (`SECURITY DEFINER` 함수, 인덱스)
- SQL Editor에서 특정 사용자로 전환하여 RLS 디버깅

### [모듈 3: Realtime](./docs/03-realtime.md)
- WAL 기반 아키텍처 이해
- `postgres_changes`로 INSERT/UPDATE/DELETE 구독
- Broadcast (클라이언트 간 실시간 메시지, DB 저장 없음)
- Presence (온라인 사용자 추적, 커서 공유)
- 채널 cleanup 및 중복 생성 방지 패턴

### [모듈 4: Edge Functions](./docs/04-edge-functions.md)
- Deno 런타임 특징 및 사용 시점
- JWT 인증 처리 기본 구조
- Stripe 결제 웹훅 구현 예제
- Resend를 이용한 이메일 발송
- 로컬 개발, 환경변수 설정, 배포 명령어
- `pg_cron`을 활용한 크론잡 등록

### [모듈 5: 통합 미니 프로젝트](./docs/05-mini-project.md)
- 실시간 댓글 시스템 (PostgreSQL + RLS + Realtime + Edge Function 통합)
- 스키마 설계 및 마이그레이션
- `useComments` 훅 구현
- DB Webhook 기반 댓글 알림 Edge Function

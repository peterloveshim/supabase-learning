# SECURITY DEFINER: 성능 최적화 및 보안 관점에서의 용도

`SECURITY DEFINER`는 PostgreSQL 함수 정의 시 사용하는 옵션으로, **함수가 어떤 권한으로 실행될지를 결정**합니다. 이 한 줄이 보안 모델 전체를 바꿔놓을 수 있을 만큼 중요한 키워드입니다.

## 기본 개념: INVOKER vs DEFINER

PostgreSQL 함수에는 두 가지 보안 모드가 있습니다:

**`SECURITY INVOKER` (기본값)**

- 함수를 **호출한 사용자**의 권한으로 실행됩니다.
- 사용자가 직접 SELECT 못 하는 테이블은, 함수 안에서도 SELECT 못 합니다.
- RLS 정책도 호출자 기준으로 적용됩니다.

**`SECURITY DEFINER`**

- 함수를 **만든(소유한) 사용자**의 권한으로 실행됩니다.
- 보통 `postgres`(슈퍼유저)가 만들기 때문에, 호출자가 권한이 없는 테이블에도 접근할 수 있습니다.
- RLS도 함수 소유자 기준으로 평가되므로 사실상 RLS를 우회합니다.

비유하자면 `INVOKER`는 "내 신분증으로 들어가기"이고, `DEFINER`는 "함수 작성자가 발급한 출입증으로 들어가기"입니다.

## 보안 관점에서의 용도

### 1. RLS 재귀 문제 해결

`team_members` 정책 안에서 `team_members`를 다시 조회하면 정책이 또 발동되어 무한 재귀가 일어납니다. `SECURITY DEFINER` 함수로 감싸면 함수 내부 쿼리는 RLS를 우회하므로 재귀가 끊깁니다.

```sql
CREATE OR REPLACE FUNCTION is_team_admin(_team_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM team_members
    WHERE team_id = _team_id
      AND user_id = auth.uid()
      AND role IN ('owner', 'admin')
  );
$$;
```

### 2. 권한 격리 (Privilege Separation)

사용자에게 테이블 직접 접근을 막고, **검증된 함수를 통해서만** 작업하게 만드는 패턴입니다.

```sql
-- 일반 사용자는 audit_logs 테이블에 직접 INSERT 못 함
REVOKE ALL ON audit_logs FROM authenticated;

-- 그러나 이 함수를 통해서는 기록할 수 있음
CREATE FUNCTION log_action(action_name text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  INSERT INTO audit_logs (user_id, action, created_at)
  VALUES (auth.uid(), action_name, now());
$$;

GRANT EXECUTE ON FUNCTION log_action TO authenticated;
```

이렇게 하면 사용자는 audit_logs를 직접 수정할 수 없고, 오직 정해진 형식으로만 기록을 남길 수 있습니다. 데이터 무결성을 강제하는 강력한 패턴입니다.

### 3. 민감한 컬럼 노출 제어

profiles 테이블에 `email`, `phone` 같은 민감 정보가 있다면, 일반 SELECT는 막고 일부 컬럼만 반환하는 함수를 제공할 수 있습니다.

```sql
CREATE FUNCTION get_public_profile(_user_id uuid)
RETURNS TABLE(id uuid, name text, avatar_url text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id, name, avatar_url FROM profiles WHERE id = _user_id;
$$;
```

## 성능 관점에서의 용도

### 1. RLS 정책 평가 비용 절감

RLS 정책은 쿼리에 추가 조건을 덧붙입니다. 정책이 복잡하거나 서브쿼리·조인을 포함하면, 행마다 평가되어 성능이 떨어질 수 있습니다. `SECURITY DEFINER` 함수 안에서는 RLS가 우회되므로, 정책 평가 비용이 사라집니다.

특히 RLS 정책 안에서 같은 테이블을 다시 조회하는 경우, 매 행마다 서브쿼리가 돌면서 N+1과 비슷한 문제가 생길 수 있습니다. 이런 권한 체크를 `SECURITY DEFINER` + `STABLE` 함수로 빼면, PostgreSQL이 결과를 캐시·재사용해서 호출 횟수를 크게 줄여줍니다.

### 2. 쿼리 플래너 최적화

`SECURITY DEFINER`와 함께 `STABLE` 또는 `IMMUTABLE`을 명시하면, 옵티마이저가 함수 결과를 한 트랜잭션 내에서 캐시할 수 있습니다. 같은 쿼리에서 권한 체크 함수가 100번 호출되어도 실제 실행은 1~2번으로 줄어들 수 있습니다.

```sql
-- 정책 안에서 호출되는 권한 함수
CREATE POLICY "Members only"
ON posts FOR SELECT
USING (auth.user_role() = 'member');
-- auth.user_role()이 STABLE + SECURITY DEFINER면
-- 1000행을 SELECT해도 함수는 거의 한 번만 평가됨
```

### 3. 네트워크/라운드트립 절감

클라이언트에서 "권한 확인 → 데이터 조회 → 로그 기록" 같은 흐름을 세 번의 API 호출로 나누는 대신, 하나의 `SECURITY DEFINER` RPC 함수로 묶으면 한 번의 호출로 끝납니다. Supabase의 `rpc()` 호출과 결합하면 특히 효과적입니다.

## 주의사항: 강력한 만큼 위험

`SECURITY DEFINER`는 RLS를 우회하기 때문에 잘못 쓰면 **권한 상승(privilege escalation) 취약점**이 됩니다. 반드시 지켜야 할 모범 사례:

### 1. `SET search_path`를 항상 명시

```sql
SECURITY DEFINER
SET search_path = public, pg_temp
```

이게 없으면 공격자가 자기 스키마에 같은 이름의 악성 함수/테이블을 만들어 함수가 그걸 호출하게 만들 수 있습니다 (search_path hijacking).

### 2. 함수 내부에서 입력값 검증

호출자가 임의의 user_id, team_id를 넘길 수 있으므로, 함수 안에서 `auth.uid()`로 실제 호출자를 확인해야 합니다.

```sql
CREATE FUNCTION delete_my_post(_post_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM posts
  WHERE id = _post_id
    AND author_id = auth.uid();  -- 반드시 본인 확인!
END;
$$;
```

### 3. EXECUTE 권한을 최소화

```sql
REVOKE EXECUTE ON FUNCTION sensitive_func FROM PUBLIC;
GRANT EXECUTE ON FUNCTION sensitive_func TO authenticated;
```

`PUBLIC`에 EXECUTE가 남아 있으면 익명 사용자도 호출할 수 있습니다.

### 4. 함수는 최대한 작고 단순하게

`SECURITY DEFINER` 함수가 복잡할수록 감사(audit)가 어려워지고 보안 구멍이 생길 가능성이 커집니다.

## 정리

`SECURITY DEFINER`는 한마디로 **"신뢰받는 게이트웨이"** 를 만드는 도구입니다. 보안 관점에서는 RLS 재귀 회피, 권한 격리, 민감 데이터 보호에 사용되고, 성능 관점에서는 RLS 평가 비용과 함수 호출 횟수를 줄여줍니다. 다만 그 강력함 때문에 `SET search_path`, 입력 검증, EXECUTE 권한 통제 같은 안전장치를 반드시 함께 적용해야 합니다. Supabase 환경에서는 RLS와 짝을 이뤄 거의 필수적으로 등장하는 패턴이니 잘 익혀두면 유용합니다.

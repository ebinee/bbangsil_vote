# club-signup

동아리용 **투표(설문) 시스템**. 카카오톡 투표(선착순 순서 확인 불가, 항목을 바꾸면 다른 항목 순서까지 밀림)를 대체한다.
관리자가 투표(제목 + 항목/날짜 목록)를 만들면 발행 시각부터 회원들 투표 목록에 바로 뜨고, 참여 현황(누가 몇 번째인지)을 모두가 실시간에 가깝게 볼 수 있다.

## 목표

- 카톡 투표 같은 단순한 UX지만, 관리자가 자유롭게 설계: 제목 + 항목(텍스트 또는 날짜) 목록, 익명 여부, 복수선택 여부, 마감 시각, **예약 발행**(미래 시각에 자동 공개)
- **정원 없음**: 선착순 + 복수선택 투표라 정원 제한은 애초에 의미가 없다. 모든 투표는 즉시 확정되고 대기열도 없다.
- 순서(몇 번째로 투표했는지)는 **서버 시각 기준**으로만 결정하고, 참고용으로만 보여준다.
- **항목은 서로 완전히 독립적으로 취소/재투표된다**: 한 항목을 취소해도 다른 항목에 투표한 순서/시각은 전혀 건드리지 않는다(화수목 투표 후 목만 취소해도 화/수 순서는 그대로 — 카톡에서 겪던 문제의 핵심 해결책). 취소는 해당 항목의 투표 기록만 삭제하고, 같은 항목에 다시 투표하면 그 시점 기준으로 새로 줄을 선다(맨 뒤로).
- **학기(Term) 단위 계정 접근 제한**: 회원은 특정 학기에 배정되고, 학기 기간이 지나면 로그인 자체가 막힌다. 학기 배정은 **관리자 전용 기능**(`PATCH /admin/members/{id}`)이라 **회원가입 절차 자체는 이름+학번+PIN만으로 그대로 짧게** 유지된다 — 가입 직후에는 term이 비어 있어 로그인이 막혀 있고, 관리자가 학기를 배정해야 로그인이 열린다.
- 오래 유지할 수 있게: 마이그레이션, 테스트, 백업, 로깅 포함

## 스택

| 영역 | 선택 |
| --- | --- |
| 백엔드 | Spring Boot 3.x (Java 17), Spring Data JPA(Hibernate), Gradle(Kotlin DSL) |
| DB | MySQL 8 (Railway 관리형) |
| 마이그레이션 | Flyway |
| 실시간 | 폴링 3초(기본) → 필요 시 SSE |
| 프론트 | Next.js(React) PWA |
| 테스트 | JUnit 5, Spring Boot Test, k6 또는 locust(부하) |
| 배포 | 프론트 **Vercel**, 백엔드+DB **Railway**(Docker 이미지, git push로 자동 배포) |

**배포 결정(2026-11):** 다음 학기부터는 운영진이 서버 관리를 전혀 모르는 상태로 인수인계될 가능성이 높아, VPS 직접 운영 대신 완전 관리형 플랫폼(Vercel+Railway)으로 간다. 레포는 모노레포(`backend/` + `frontend/`)로 유지하고, 각 플랫폼이 해당 하위 디렉토리만 보고 빌드하도록 설정한다. 로컬 개발 PC에는 Docker가 없어 MySQL을 네이티브로 설치해 사용한다.

## 도메인 모델

- `term`: id, name(예: "2026-2"), start_date, end_date — 학기. 회원은 학기에 배정되고 그 기간에만 로그인 가능
- `member`: id, name, student_id(학번, UNIQUE), pin_hash, role(member/admin), is_active, failed_pin_attempts, locked_until, term_id(FK, 가입 시 NULL, 관리자가 배정), created_at
  - 로그인 허용 조건(스테이지2에서 구현): `is_active = true` AND `term_id`가 배정되어 있고 `now`가 그 `term`의 `[start_date, end_date]` 이내
- `auth_session`: id, member_id, token_hash, created_at, last_seen_at, expires_at (로그인 세션 — 쿠키로 전달되는 서버 세션, 슬라이딩 만료)
- `poll`: id, title, anonymous, multi_select, opens_at(이 시각부터 목록 공개 + 투표 가능 = "예약 발행"), closes_at, status(ACTIVE/CANCELLED), created_at
- `poll_item`: id, poll_id(FK), label, item_date(날짜형 항목일 때), display_order, created_at
- `vote`: id, poll_item_id(FK), member_id(FK), created_at — 존재 = 투표함, 취소 시 행 자체를 삭제(소프트 취소 아님)
- `audit_log`: id, actor_id, action, target, created_at

제약:

- `UNIQUE (poll_item_id, member_id)` 같은 항목 중복투표 방지. 취소는 행을 삭제하므로 취소 후 같은 항목에 재투표 가능(그때는 새 행 → 줄 맨 뒤)
- `UNIQUE (student_id)`
- 중복 투표 판단은 항상 DB 트랜잭션 안에서 수행
- PIN은 bcrypt 해시로만 저장. 평문 저장·로그 출력 금지

## 핵심 설계 원칙

1. **정합성은 DB가 보장한다.** 투표/취소 트랜잭션에서 JPA `PESSIMISTIC_WRITE` 락(`SELECT ... FOR UPDATE`)으로 `poll_item` 행을 잠그고, 그 안에서 중복 투표 여부를 확인한 뒤 삽입/삭제한다(항목마다 독립된 락 — 다른 항목과는 경합하지 않아 동시성에 유리).
   - MySQL 기본 격리수준(REPEATABLE READ)에서는 락 획득 **이전에** 실행된 일반 SELECT가 트랜잭션의 스냅샷을 고정시켜, 락 획득 후의 조회가 오래된 스냅샷을 보는 문제가 생길 수 있다. 그래서 투표/취소 트랜잭션은 `READ_COMMITTED`로 명시한다(`VoteService` 참고).
2. **클라이언트 시각을 믿지 않는다.** 순서와 오픈 시각 판정은 서버 시각만 사용한다.
3. **항목은 서로 독립적이다.** `vote`가 `poll_item` 단위로 저장/정렬되므로, 한 항목을 취소해도 다른 항목에 투표한 시각·순서는 전혀 바뀌지 않는다. 취소는 소프트 삭제가 아니라 행 삭제이므로 재투표 시 새 행(= 새 시각)으로 다시 줄을 선다.
4. **응답에 결과를 담는다.** 투표 응답에 `position`(몇 번째로 투표했는지, 참고용)을 즉시 반환한다.
5. **모든 변경은 audit_log에 남긴다.** 분쟁 시 근거가 된다.
6. **로그인은 최대한 간단하게.** 이름 + 학번 + 4자리 PIN만으로 등록/로그인한다. 이메일 인증, 외부 OAuth 없음. 가입 시 학기 선택 같은 추가 입력은 없음 — 학기 배정은 가입 이후 관리자가 처리한다. PIN 분실 시 본인 재발급 절차 없이 관리자가 재설정한다.
7. **세션은 쿠키로 오래 유지한다.** 로그인 성공 시 HttpOnly·Secure 쿠키로 세션 토큰을 내려주고, 서버는 `auth_session`에서 상태를 관리한다. 만료는 90일, 활동 시마다 슬라이딩 갱신하여 재로그인 빈도를 최소화한다. **프론트(Vercel)와 백엔드(Railway)가 서로 다른 도메인**이지만, 프론트가 Next.js rewrites로 백엔드를 서버사이드 프록시해서 브라우저 입장에선 항상 같은 origin만 본다 — 그래서 쿠키는 `SameSite=Lax; Secure`로 충분하다(과거엔 브라우저가 Railway를 직접 호출 + `SameSite=None`이었는데, iOS Safari 등의 third-party 쿠키 차단에 걸려 모바일 로그인이 끊기는 문제가 있어서 프록시 구조로 바꿨다 — 아래 "프론트 아키텍처 메모" 참고).
8. **PIN 무차별 대입을 막는다.** 학번 단위로 연속 5회 실패 시 10분 잠금(`failed_pin_attempts`, `locked_until`). 잠금 해제와 PIN 재설정은 관리자 페이지에서만 가능하다.
   - 학번별 잠금은 "흔한 PIN 하나를 여러 학번에 돌려보는" 공격을 못 막으므로 **IP별 실패 제한**도 둔다: 같은 IP에서 15분 안에 20번 틀리면 그 IP 로그인을 1시간 차단(`LoginThrottleService`, 메모리 보관 — 재배포 시 초기화). 동아리방 와이파이처럼 여러 명이 한 IP를 쓸 수 있어 관리자 화면 "로그인 차단" 탭에서 바로 풀 수 있다. 값은 `LOGIN_THROTTLE_MAX_FAILURES`/`_WINDOW_MINUTES`/`_BLOCK_MINUTES` 환경변수로 조정. 클라이언트 IP는 `X-Forwarded-For`의 **마지막** 값(Railway 엣지가 붙인 값, 위조 불가)으로 판단한다.
   - **초기 PIN(학번 뒷 4자리)은 강제 변경.** 학번은 사실상 공개 정보라, 초기 PIN으로 로그인하면 `member.must_change_pin`이 켜지고 PIN을 바꾸기 전까지 서버가 `GET /auth/me`·`PATCH /account/pin` 외 모든 API를 403으로 막는다(UI만 막으면 쿠키로 API를 직접 부를 수 있어서 서버에서 막음). 새 PIN으로 학번 뒷자리는 쓸 수 없다. 관리자 PIN 재설정 후에도 같은 흐름.
9. **학기가 지나면(또는 아직 배정되지 않았으면) 로그인 자체를 막는다.** `is_active` 수동 비활성화, 학기 미배정, 학기 만료는 모두 "로그인 차단"이라는 같은 효과로 취급한다. 신규 가입자는 관리자가 학기를 배정하기 전까지 로그인할 수 없다 — 이게 가입 절차를 짧게 유지하면서도 학기 단위 접근 제어를 관리자가 전적으로 통제하는 방법이다.

## API (초안)

전부 구현됨(`/auth/login`, `/auth/logout`, `/healthz` 제외 — 나머지는 로그인 세션 쿠키 필요, `/admin/**`는 ADMIN 역할도 필요).

```
POST   /auth/login                              # 학번+PIN 로그인, 세션 쿠키 발급
POST   /auth/logout                             # 멱등 — 쿠키 없거나 이미 만료돼도 204
GET    /auth/me                                 # 내 정보(id/name/studentId/role/emoji) — 프론트가 로그인 상태 확인용
PATCH  /account/emoji                           # 본인 이모지 변경(이름 옆에 표시됨, 기본값 🍞) — 이름은 본인이 못 바꾸고 관리자만 바꿀 수 있음
PATCH  /account/pin                             # 본인 PIN 변경(현재 PIN 확인, 틀리면 로그인과 같은 5회/10분 잠금에 합산, 성공 시 다른 기기 세션 로그아웃)
GET    /polls                                   # 발행된(opens_at 도달) 투표 목록 + 항목별 참여자 목록
POST   /polls/{pollId}/items/{itemId}/vote      # 투표 (몇 번째인지 position 반환, 본인만 — memberId는 세션에서 가져옴)
DELETE /polls/{pollId}/items/{itemId}/vote      # 본인 투표 취소 (해당 항목만 삭제, 다른 항목엔 영향 없음)
GET    /admin/members                           # 회원 목록, 잠금/활성/학기 상태 확인
PATCH  /admin/members/{id}                      # 이름/활성화/잠금 해제/역할/학기 배정 변경 — 가입 후 관리자가 이걸로 학기를 배정해야 로그인 가능. 이름은 투표 참여자 목록에 쓰이는 걸 관리자가 직접 관리하려고 본인 변경이 아니라 여기로 뺌
POST   /admin/members/bulk-import               # 이름,학번 CSV 텍스트로 회원 일괄 등록
POST   /admin/members/{id}/reset-pin            # PIN을 학번 뒷 4자리 기본값으로 재설정 + 잠금 해제
POST   /admin/members/bulk-update               # 선택한 회원들에 활성/학기/역할/잠금해제를 한 번에 적용(하나라도 실패 시 전체 롤백)
POST   /admin/members/bulk-reset-pin            # 선택한 회원들 PIN 일괄 재설정
POST   /admin/members/bulk-delete               # 선택한 회원 삭제 — 그 회원의 투표/세션도 삭제, 감사로그는 남기고 작성자 연결만 끊음
GET    /admin/login-blocks                      # IP별 로그인 실패/차단 현황
DELETE /admin/login-blocks?ip=...               # IP 차단 해제(실패 기록도 삭제, 감사로그 남김)
GET    /admin/terms                             # 학기 목록
POST   /admin/terms                             # 학기 생성
GET    /admin/polls                             # 전체 투표 목록(미발행 포함)
POST   /admin/polls                             # 투표 생성(항목, 익명/복수선택, 예약발행 시각 등)
PATCH  /admin/polls/{id}                        # 제목/시각/상태(취소) 수정
POST   /admin/polls/{pollId}/items/{itemId}/votes  # 수동 추가 (관리자가 타인 대신 추가 — memberId 명시)
DELETE /admin/votes/{id}                        # 수동 취소
GET    /admin/audit-logs                        # 감사로그 최근 200건(최신순, actorName은 시스템 액션이면 null)
GET    /healthz
```

### 회원 일괄 등록 (`POST /admin/members/bulk-import`)

학기 중간에 관리자가 학생들을 수동으로 한꺼번에 등록할 때 쓴다. 회원가입 API는 없다 — 회원은 전부 관리자가 이걸로 직접 만든다.

- 요청: `{ "csv": "이름,학번\n...", "hasHeader": true, "termId": 1 }` — 엑셀/구글시트 범위를 그대로 복사해서 붙여넣으면 된다. 쉼표든 탭(엑셀 붙여넣기)이든 구분자는 알아서 인식하고, `이름,학번`/`학번,이름` 순서도 숫자로만 된 쪽을 학번으로 자동 판별해서 둘 다 받는다(`MemberService.parseRow`). 전화번호 같은 개인정보는 받지 않는다.
- **PIN 기본값**: 학번 뒷 4자리를 PIN으로 사용한다(숫자만 추출 후 뒤에서 4자리). 관리자는 이 규칙만 공지하면 되고, 서버는 생성된 PIN 평문을 응답에 담지 않는다(바로 bcrypt 해시로 저장).
- 이미 등록된 학번이 CSV에 섞여 있으면, 실제로 등록하기 전에 `POST /admin/members/bulk-import/preview`로 먼저 겹치는 회원(이름/현재 학기)을 보여주고 "이 학기로 재배정할지" 확인받는다(프론트 `BulkImportForm`). 재배정을 선택하면(`reassignExisting: true`) 그 회원의 학기를 이번 CSV의 학기로 바꾸고, 선택하지 않으면 그 줄만 건너뛰고(스킵) 나머지는 계속 등록한다. 응답에 줄 번호별 성공/건너뜀/재배정 결과가 담긴다.
- 학기(`termId`)는 요청 1건 전체에 공통으로 적용된다(업로드 1번 = 한 학기 배정). 학생마다 다른 학기를 섞어 넣고 싶으면 CSV를 학기별로 나눠서 여러 번 업로드한다.

### 로그인/세션 (2단계)

- 세션은 `HandlerInterceptor`(`SessionInterceptor`) 하나로 처리한다. Spring Security 전체 스타터는 안 씀 — "로그인 필요" / "관리자 전용" 두 단계뿐이고 `/admin/**` prefix로 이미 구분돼 있어서 인터셉터 하나로 충분하다고 판단.
  인터셉터는 매 요청마다 `member.canLogIn(now)`을 다시 확인한다 — 관리자가 비활성화하거나 학기가 끝나면 **이미 로그인된 세션도 다음 요청부터 즉시 막힌다**(로그아웃/재로그인 없이).
- 세션 쿠키는 매 요청마다 갱신하지 않는다. `app.session.slide-threshold-hours`(기본 24시간)보다 조용했을 때만 DB write + `Set-Cookie`를 다시 보낸다 — 투표 중 3초 폴링으로 매번 쓰기를 하면 낭비가 커서 스로틀링함.
- `/auth/login`, `/auth/logout`, `/healthz`, `/error`는 인터셉터 제외 대상이다. **`/error`를 빼먹으면 Spring Boot가 404/405를 내부적으로 `/error`로 포워드할 때 인터셉터가 그걸 다시 가로채서 전부 401로 덮어써 버린다** — 실제로 겪은 회귀라 `SessionInterceptorTest`에 회귀 테스트로 남겨둠. 같은 이유로 정적 리소스 핸들러도 꺼뒀다(`spring.web.resources.add-mappings: false` — 순수 JSON API라 정적 파일을 서빙할 일이 없고, 꺼두지 않으면 `/**`에 걸린 인터셉터가 존재하지 않는 경로에도 붙어서 404 대신 401을 내보낸다).
- 쿠키 속성 중 `Secure`만 환경변수로 전환한다: `SESSION_SECURE_COOKIE=false`(기본, 로컬 개발 — `http://localhost`에서는 `Secure` 쿠키를 브라우저가 버림)/`true`(운영, `https`). `SameSite`는 항상 `Lax`다 — 브라우저는 프론트 origin의 `/api/*`만 호출하고 Next.js rewrites가 서버사이드로 백엔드에 중계하므로 쿠키가 1st-party이기 때문. CORS 허용 origin은 `FRONTEND_ORIGIN`(기본 `http://localhost:3000`, 브라우저가 백엔드를 직접 호출하는 경로는 없지만 안전망으로 유지).
- **최초 관리자 계정은 환경변수로 만든다.** 회원가입 API가 없고 회원 관리 API는 ADMIN 전용이라(닭과 달걀) 첫 관리자만 따로 만든다. 서버 환경변수에 아래를 넣고 한 번 재시작하면 된다(`AdminBootstrapRunner`):
  ```
  BOOTSTRAP_ADMIN_NAME=홍길동
  BOOTSTRAP_ADMIN_STUDENT_ID=2023123456
  BOOTSTRAP_ADMIN_PIN=1234
  ```
  DB에 ADMIN이 **한 명도 없을 때만** 동작한다(이미 있으면 아무것도 안 함 — 변수를 남겨둬도 기존 계정을 덮어쓰지 않음). 같은 학번 회원이 이미 있으면 그 회원을 관리자로 올리고 PIN은 바꾸지 않는다. 오늘 날짜가 포함된 학기가 있으면 자동 배정하고, 없으면 로그에 경고를 남긴다(학기를 만든 뒤 `member.term_id`를 지정해야 로그인 가능). 만든 뒤에는 변수를 지우고, 추가 관리자는 관리자 화면에서 지정한다.
- 관리자는 **본인**의 관리자 해제·비활성화·삭제를 할 수 없다(`InvalidAdminActionException`) — 마지막 관리자가 실수로 스스로를 잠그는 사고 방지.
- 로그인 실패 카운트/잠금은 예외를 던진 뒤에도 커밋돼야 해서 `AuthService.login`은 `noRollbackFor`를 쓴다. 이게 없으면 예외와 함께 롤백돼서 5회 잠금이 운영에서 안 걸린다(`LoginLockoutPersistenceTest` — 테스트 트랜잭션 없이 검증).
- `UpdateMemberRequest.termId`는 "학기 배정"만 가능하고 "배정 해제(null로 되돌리기)"는 못 한다(PATCH의 null-vs-필드없음 구분 불가 문제 — `UpdatePollRequest`도 같은 한계). 학기를 끝내고 싶으면 그 학기의 `end_date`가 지나게 두거나 `active=false`로 비활성화한다.

## 개발 단계

- [x] **1단계** 프로젝트 구조, DB 스키마(Flyway), 투표/취소 API(`PollService`/`VoteService`), **동시 투표 동시성 테스트** — 완료. `GET /polls`, `POST|DELETE /polls/{pollId}/items/{itemId}/vote`, `/admin/polls`, `/admin/votes/{id}` 구현 및 테스트 통과. 정원 모드는 선착순+복수선택 투표에는 불필요하다고 판단해 제거(`V2__remove_capacity_mode.sql`) — 모든 투표는 즉시 확정, 취소는 해당 항목 행만 삭제하고 재투표 가능.
- [x] **2단계** 로그인(이름+학번+4자리 PIN), 쿠키 기반 세션 발급·유지(90일, 24시간 스로틀 슬라이딩), PIN 시도 제한(5회/10분 잠금), **학기 기반 로그인 제한**(매 요청 재확인), 관리자 API(회원 목록/활성화/잠금 해제/PIN 재설정/역할·학기 배정, 학기 생성) — 완료. 관리자 페이지 "화면"(프론트)은 3~4단계.
- [x] **3단계** 프론트(Next.js 16, App Router, TypeScript, Tailwind) — 로그인/가입 한 화면(`(auth)/login`), 투표 목록/투표/취소(3초 폴링, `(protected)/`), PWA(매니페스트+아이콘+설치용 no-op 서비스워커) — 완료. 관리자 화면은 4단계.
- [x] **4단계** 운영진 화면(`(admin)/admin/`) — 투표 생성/전체 목록/투표 전체 취소, 항목별 수동 투표 추가·개별 취소, 회원 관리(활성화/학기 재배정/역할/잠금해제/PIN재설정/CSV 일괄등록/학기 생성), 감사로그 조회(최근 200건) — 완료. 백엔드에 `voteId` 노출(관리자 전용)과 `GET /admin/audit-logs`를 이번에 추가.
- [~] **5단계** 배포 — 레포 쪽 준비(`backend/Dockerfile`, `PORT` 환경변수 지원, `.github/workflows/ci.yml` 테스트 게이트)는 완료. **Railway/Vercel 계정 생성·레포 연결·환경변수 입력은 대시보드에서 직접 해야 함**(아래 "배포 런북" 참고) — 아직 실제 배포는 안 됨. 백업 자동화도 아직.

## 디렉터리 구조

모노레포. 프론트(Vercel)와 백엔드(Railway)가 각자 자기 하위 디렉토리만 보고 빌드하도록 플랫폼 쪽 Root Directory 설정을 잡는다.

```
.
├── .github/workflows/ci.yml  # PR/push마다 백엔드 테스트 + 프론트 빌드/린트 (배포는 Railway/Vercel이 각자 담당)
├── backend/                 # Railway가 이 디렉토리를 보고 빌드
│   ├── Dockerfile           # Railway 배포용 멀티스테이지 빌드
│   ├── build.gradle.kts
│   ├── settings.gradle.kts
│   ├── src/
│   │   ├── main/
│   │   │   ├── java/com/bbangsil/clubsignup/
│   │   │   │   ├── ClubSignupApplication.java
│   │   │   │   ├── domain/          # 엔티티 + 리포지토리 (term, member, authsession, poll, pollitem, vote, audit)
│   │   │   │   ├── service/         # PollService, VoteService, MemberService, TermService, AuthService, SessionService 등 — 트랜잭션 경계
│   │   │   │   ├── web/             # REST 컨트롤러 + SessionInterceptor
│   │   │   │   ├── dto/             # 요청/응답 record
│   │   │   │   ├── exception/       # 예외 + 전역 핸들러
│   │   │   │   └── config/          # Clock, PasswordEncoder, SessionProperties, WebConfig(CORS+인터셉터 등록) 설정
│   │   │   └── resources/
│   │   │       ├── application.yml
│   │   │       └── db/migration/    # Flyway (V1__init.sql, V2__remove_capacity_mode.sql ...)
│   │   └── test/java/com/bbangsil/clubsignup/
│   │       ├── vote/                # 투표/취소/재투표/항목 간 독립성 테스트
│   │       ├── concurrency/         # 동시 투표 테스트 (중복 방지 — 핵심)
│   │       ├── member/              # 회원 일괄 등록 테스트
│   │       ├── auth/                # 로그인/세션/PIN 잠금/인터셉터 테스트
│   │       ├── poll/                # 투표 조회/익명 마스킹/voteId 노출 테스트
│   │       └── audit/               # 감사로그 조회 테스트
│   └── scripts/init-db.sql  # 로컬 MySQL 스키마/계정 생성 1회용 스크립트
├── frontend/                 # Vercel이 이 디렉토리를 보고 빌드
│   ├── src/
│   │   ├── app/
│   │   │   ├── layout.tsx           # SWRProvider, 서비스워커 등록, PWA 메타데이터
│   │   │   ├── manifest.ts          # PWA 매니페스트(Next 메타데이터 컨벤션)
│   │   │   ├── icon.tsx / apple-icon.tsx / icon-192, icon-512  # 전부 코드로 생성(next/og), 실제 로고 생기면 교체
│   │   │   ├── (auth)/login/        # 로그인/가입 토글 화면
│   │   │   ├── (protected)/         # useAuth() 게이트 + 투표 목록("/")
│   │   │   └── (admin)/admin/       # role===ADMIN 게이트 + 투표 관리/회원 관리/감사로그
│   │   ├── components/              # AppShell, AuthForm, PollCard, PollItemRow, VoterList, SWRProvider
│   │   ├── components/admin/        # CreatePollForm, AdminPollCard, AdminPollItemRow, MemberTable, BulkImportForm, CreateTermForm
│   │   ├── lib/                     # api.ts(fetch 래퍼), types.ts(백엔드 record와 1:1)
│   │   └── hooks/useAuth.ts
│   └── public/sw.js                 # 캐싱 없는 no-op 서비스워커(설치 가능성만 충족)
├── CLAUDE.md
└── README.md
```

### 프론트 아키텍처 메모
- **브라우저는 백엔드를 직접 호출하지 않는다.** `apiFetch`는 항상 같은 origin의 `/api/*`를 부르고,
  `next.config.ts`의 `rewrites()`가 그 요청을 서버사이드로 `BACKEND_ORIGIN`(Railway)에 중계한다.
  브라우저 입장에선 쿠키가 항상 프론트 origin의 1st-party 쿠키라 iOS Safari 등의 third-party
  쿠키 차단에 걸리지 않는다(과거엔 브라우저가 Railway를 직접 호출해서 모바일 로그인이 끊기는
  문제가 있었다).
- **인증이 필요한 화면은 전부 클라이언트 컴포넌트에서 직접 fetch한다.** 서버 사이드 프록시를 거치긴
  하지만 로그인 상태 자체는 Next.js 서버 컴포넌트/미들웨어가 들고 있는 게 아니라 브라우저의 SWR
  캐시로만 관리하므로, 라우트 보호도 미들웨어가 아니라 `(protected)/layout.tsx`에서 `useAuth()`로
  처리한다. `next.config.ts`의 `experimental.instantInsights.validationLevel: "manual-warning"`도
  같은 이유 — 이 앱은 거의 모든 라우트가 Cache Components의 "instant navigation" 대상이 될 수
  없어서, 명시적으로 opt-in한 세그먼트만 검증하도록 기본값을 바꿔뒀다.
- **로그인 상태 공유는 SWR 캐시 자체를 스토어로 쓴다.** 별도 Context 없이 `useAuth()`(`useSWR('/auth/me', ...)`)를
  아무 데서나 불러도 같은 캐시를 본다.
- 로컬 개발 시 `.env.local`에 `BACKEND_ORIGIN`(기본 `http://localhost:8080`) 필요 —
  `.env.local.example` 참고. 브라우저에 노출될 필요가 없어서 `NEXT_PUBLIC_` 접두사를 쓰지 않는다
  (next.config.ts의 rewrites는 서버에서만 평가됨).
- **관리자 화면(`(admin)/admin/`)**: `(admin)/layout.tsx`에서 `useAuth().user.role === 'ADMIN'`을
  확인하고 아니면 `/`로 리다이렉트. 투표 참여자 목록의 `VoterSummary.voteId`는 관리자 조회일 때만
  채워지므로(회원용 공개 조회는 항상 `null`), 수동 투표 취소 버튼은 관리자 화면에서만 뜬다. 관리자
  화면은 3초 폴링을 쓰지 않는다(실시간성보다 조작 후 즉시 반영이 중요해서 액션 성공 시 `mutate()`로만
  갱신).

## 로컬 실행

```bash
# 1. MySQL을 네이티브로 설치(Docker 미사용 PC 기준)하고 최초 1회만:
mysql -u root -p < backend/scripts/init-db.sql

# 2. 애플리케이션 실행 (backend/ 디렉토리에서, MySQL 접속 정보는 환경변수로 주입)
# FRONTEND_ORIGIN/SESSION_SECURE_COOKIE는 생략하면 로컬 개발 기본값(localhost:3000, non-secure 쿠키) 사용
cd backend
DB_USERNAME=club_signup_app DB_PASSWORD=club_signup_local_dev ./gradlew bootRun

# 3. 테스트 (로컬 MySQL의 club_signup_test 스키마 사용)
DB_USERNAME=club_signup_app DB_PASSWORD=club_signup_local_dev ./gradlew test

# 4. 프론트 (별도 터미널, frontend/ 디렉토리에서)
cd frontend
cp .env.local.example .env.local   # 최초 1회
npm install
npm run dev   # http://localhost:3000
```

## 반드시 지킬 테스트

- [x] 동시에 N(≥150)개의 투표를 같은 항목에 보내도 중복 없이 전원 확정(`ConcurrentVoteTest`)
- [x] 같은 사람이 같은 항목에 동시에 여러 번 투표를 시도해도 1건만 성공(`ConcurrentVoteTest`)
- [x] 같은 사람의 같은 항목 중복 투표는 1건만 인정, 복수선택 비허용 투표에서 다른 항목 중복 투표 거부
- [x] 한 항목을 취소해도 다른 항목에 투표한 순서/시각은 바뀌지 않는다(`cancel_doesNotShiftOtherItemsOrder`)
- [x] 취소 후 같은 항목에 재투표하면 새 투표로 줄 맨 뒤에 선다(`cancel_allowsRevote_asNewEntryAtBackOfQueue`)
- [x] 오픈 전/마감 후 투표 거부
- [x] 학기 미배정/만료 시 로그인 차단, PIN 맞아도 거부되면 실패 카운터는 리셋(`AuthServiceTest`)
- [x] 연속 5회 PIN 실패 시 잠금, 잠긴 동안은 PIN 맞아도 거부(`AuthServiceTest`)
- [x] 로그인 세션 쿠키로 보호된 엔드포인트 접근, 관리자 전용 엔드포인트는 ADMIN만(`SessionInterceptorTest`)
- [x] 매핑 없는 경로/405는 인터셉터가 가로채지 않고 그대로 404/405(`SessionInterceptorTest` — `/error` 포워드 하이재킹 회귀 테스트)
- [ ] 부하 테스트(k6/locust): 150명 동시 투표 시 응답 지연 확인
- [x] 일괄 등록 시 학번 뒷 4자리로 PIN 생성, 중복 학번은 해당 줄만 건너뛰고 나머지는 계속 등록(`MemberServiceTest`)
- [x] 익명 투표에서 본인 항목만 memberId 노출(표시 이름은 마스킹 유지), 타인에게는 완전 마스킹, 비익명/관리자 조회는 그대로 노출(`PollServiceTest`)
- [x] 프론트 수동 검증(Playwright로 실제 브라우저 구동, 자동화 테스트는 아직 없음): 로그인→투표 목록, 비익명 투표 투표/취소, **익명 투표에서 2명 계정으로 교차 확인**(본인 항목만 취소 버튼+"(나)" 표시, 상대 계정에서는 "익명N"만 보이고 취소 버튼 없음), 로그아웃→`/login` 리다이렉트, 로그아웃 상태로 `/` 접근 시 리다이렉트, `/manifest.webmanifest` 응답 확인
- [x] 관리자 조회에서만 `voteId` 노출, 회원용 공개 조회에서는 `null`(`PollServiceTest`)
- [x] 감사로그 조회가 행위자 이름(actor가 없는 시스템 액션은 null)과 최신순 정렬을 정확히 반환(`AuditLogServiceTest`)
- [x] 관리자 화면 수동 검증(Playwright): 투표 생성→회원 투표→관리자 화면에서 해당 투표만 개별 취소(전체 취소 버튼과 구분됨)→다른 회원 수동 추가→회원 비활성화 시 그 회원 로그인이 즉시 차단(403)→감사로그에 VOTE/VOTE_CANCELLED/MEMBER_UPDATED/LOGIN_SUCCESS 전부 기록 확인

---

## Claude Code로 작업하기 (VS Code)

### 시작

1. VS Code에 Claude Code 확장 설치 후 이 폴더를 연다.
2. 프로젝트 루트의 `CLAUDE.md`에 아래 "CLAUDE.md 초안"을 넣어 둔다. 매 세션마다 자동으로 읽힌다.
3. 큰 작업은 단계(위 "개발 단계")별로 쪼개서 요청한다. 한 번에 "전부 만들어줘"보다 1단계 → 테스트 통과 → 다음 단계가 안정적이다.

### CLAUDE.md 초안

```markdown
# club-signup

## 규칙
- 투표는 정원 제한이 없다(선착순+복수선택이라 의미 없음 — 정원 모드는 2026-11 제거됨). 투표/취소는 DB 트랜잭션에서 JPA `PESSIMISTIC_WRITE` 락으로 `poll_item` 행을 잠근 뒤 중복 여부만 확인한다(`VoteService.lockItem`).
- 취소는 소프트 삭제가 아니라 `vote` 행 자체를 삭제한다. 그래야 (a) 취소 후 같은 항목에 재투표가 가능하고 (b) 한 항목 취소가 다른 항목의 투표 순서(시각)에 전혀 영향을 주지 않는다.
- 투표/취소 트랜잭션은 반드시 `@Transactional(isolation = Isolation.READ_COMMITTED)`로 선언한다. MySQL REPEATABLE READ 기본값에서는 락 획득 후의 조회가 락 이전 스냅샷을 볼 수 있어 중복 투표 체크가 깨진다.
- 투표/취소 로직은 service 패키지에만 둔다. 컨트롤러에 비즈니스 로직을 넣지 않는다.
- DB 스키마 변경은 항상 Flyway 마이그레이션(resources/db/migration)으로 한다. 엔티티만 고치고 끝내지 않는다.
- 새 기능에는 JUnit 테스트를 같이 작성한다. 동시성 관련 변경은 concurrency 패키지의 테스트를 반드시 통과해야 한다.
- 시크릿은 코드에 넣지 않고 환경변수로만 다룬다.
- PIN은 BCrypt 해시로만 저장한다. 평문 PIN을 로그/응답에 남기지 않는다.
- 세션 쿠키의 `Secure` 속성은 `SESSION_SECURE_COOKIE` 환경변수로 전환한다(로컬=false, 운영=true). `SameSite`는 항상 `Lax`로 고정한다 — 브라우저가 Next.js rewrites를 거쳐 같은 origin만 호출하므로 크로스 사이트 쿠키가 필요 없다. 하드코딩하지 않는다. 만료·슬라이딩 갱신 로직은 `SessionService`/`SessionCookieFactory`에 둔다.
- 회원가입 API는 없다. 회원은 관리자가 CSV 일괄 등록으로만 만들고, 첫 관리자만 `BOOTSTRAP_ADMIN_*` 환경변수로 만든다.
- 로그인 허용 조건은 `member.is_active AND member.term_id IS NOT NULL AND now in [term.start_date, term.end_date]`를 모두 확인한다(`Member.canLogIn`). **로그인 시점뿐 아니라 매 요청마다**(`SessionInterceptor`) 다시 확인해서, 관리자가 비활성화하거나 학기가 끝나면 이미 로그인된 세션도 바로 끊긴다.
- `SessionInterceptor`처럼 `/**`에 전역으로 거는 인터셉터를 추가/수정할 때는 `/error`를 반드시 exclude 패턴에 포함한다. 빠뜨리면 Spring Boot의 내부 404/405 → `/error` 포워드까지 가로채서 전부 401로 바뀐다(`SessionInterceptorTest`에 회귀 테스트 있음). `spring.web.resources.add-mappings: false`도 같은 이유로 유지한다(정적 리소스 핸들러가 `/**`를 먹어서 존재하지 않는 경로가 404 대신 401이 됨).
- 모노레포 구조다. 백엔드 작업은 전부 `backend/` 안에서, 그래들 명령도 `backend/`로 이동한 뒤 실행한다.

## 명령어 (backend/ 디렉토리에서 실행)
- 실행: DB_USERNAME=club_signup_app DB_PASSWORD=club_signup_local_dev ./gradlew bootRun
- 테스트: DB_USERNAME=club_signup_app DB_PASSWORD=club_signup_local_dev ./gradlew test
- 빌드: ./gradlew build
```

### 쓰면 좋은 Claude Code 기능

- **CLAUDE.md**: 위처럼 프로젝트 규칙과 명령어를 적어 두면 매번 설명하지 않아도 된다.
- **Plan 모드**: 구조가 바뀌는 작업(예: 도메인 모델 변경, 정원 모드처럼 핵심 개념을 추가/제거)은 먼저 계획을 받고 검토한 뒤 진행한다.
- **Skills (`.claude/skills/`)**: 반복 절차를 `SKILL.md`로 저장해 두고 필요할 때 불러 쓴다. 이 프로젝트에 맞는 예시:
  - `add-migration`: 엔티티 변경 → Flyway 마이그레이션 파일 생성 → 적용 → 테스트까지의 절차
  - `concurrency-check`: 동시성 테스트와 부하 테스트를 돌려 중복/락 정합성을 확인하는 절차
  - `deploy-checklist`: 배포 전 점검(환경변수, 마이그레이션, 백업, 헬스체크)
- **Slash commands / Hooks**: 파일 저장이나 커밋 시 린트와 `./gradlew test`를 자동 실행하게 하면 테스트 누락을 줄인다. 설정은 `.claude/settings.json`에서 한다.
- **Subagents**: 코드 리뷰나 보안 점검처럼 컨텍스트를 분리하고 싶은 작업에 쓴다. 투표 동시성 로직과 인증 부분은 별도 리뷰를 한 번 거치는 걸 추천한다.
- **MCP 서버**: GitHub MCP를 연결하면 이슈와 PR 관리를 Claude Code 안에서 할 수 있다. 개발 DB를 읽기 전용으로 연결하는 것도 디버깅에 유용하다. 운영 DB에는 연결하지 않는다.

### 요청 예시

- "3단계를 진행하자. frontend/에 Next.js를 올리고 로그인(이름/학번/PIN 한 화면), 투표 목록/투표/취소부터 붙여줘."
- "투표 항목에 '마감 10분 전 알림' 같은 걸 추가하고 싶은데 plan 모드로 먼저 설계해줘."
- "이 PR의 동시성 위험을 리뷰해줘. VoteService의 락 전략 위주로."

### 주의

- 운영 DB 접속 정보와 시크릿은 Claude Code가 읽는 파일에 넣지 않는다. `.env`는 `.gitignore`에 포함한다.
- 배포(서버 접속, 인프라 변경) 명령은 직접 확인한 뒤에 실행한다.

## 배포 메모

- **프론트: Vercel** — `frontend/`를 Root Directory로 지정, GitHub 연결만 하면 push 시 자동 배포·HTTPS·커스텀 도메인까지 자동.
- **백엔드+DB: Railway** — `backend/`를 Root Directory로 지정(`backend/Dockerfile`로 빌드), MySQL은 Railway 관리형 플러그인 사용. Hobby 플랜($5/월 기본 + 사용량)이면 이 규모(상시 저트래픽, 투표 시점에만 150명 내외 버스트)엔 충분. 서버 OS 패치·보안 업데이트를 관리자가 직접 할 필요가 없다는 게 이 조합을 고른 핵심 이유 — 내년 운영진이 서버 지식이 없어도 git push만으로 운영 가능.
- 비용은 당분간 본인이 부담(동아리 서버비 청구 전까지).
- 브라우저↔백엔드는 항상 프론트 origin을 거친다: Vercel의 `BACKEND_ORIGIN` 환경변수로 Next.js rewrites가 `/api/*`를 Railway로 서버사이드 중계한다. 그래서 (a) 세션 쿠키가 브라우저 입장에서 1st-party가 되어 iOS Safari 등의 third-party 쿠키 차단을 피하고, (b) 브라우저가 Railway를 직접 호출하는 경로가 없다.
- CORS: 백엔드에서 프론트 도메인 **하나만** 명시적으로 허용(`WebConfig.addCorsMappings` — `allowedOrigins`가 문자열 하나라 복수 도메인 불가). 위 프록시 구조에서는 브라우저가 Railway를 직접 호출하지 않아 실제로는 거의 안 타지만, 안전망으로 유지한다. Vercel 프리뷰 배포(PR마다 생기는 임의 도메인)에서 API 연동을 확인하려면 `allowedOrigins`를 리스트로 바꾸고 프리뷰 쪽 `BACKEND_ORIGIN`도 맞춰줘야 한다.
- 쿠키: `SESSION_SECURE_COOKIE=true`로 켜면 `Secure`가 붙는다(로컬 개발 기본값은 `false`). `SameSite`는 항상 `Lax`다.
- 백업: Railway MySQL 백업 기능 + 주기적으로 `mysqldump`를 별도 저장소(Google Drive 등)에도 복제. 복구 절차를 한 번 직접 테스트해 둔다. 자동화(GitHub Actions 스케줄 등)는 아직 안 함 — 저장 위치가 정해지면 추가.
- CI: `.github/workflows/ci.yml` — PR/main push마다 백엔드 테스트(MySQL 서비스 컨테이너)와 프론트 빌드/린트를 돌린다. 실제 배포 트리거는 Railway/Vercel의 GitHub 연동이 각자 담당(이 워크플로우는 순수 테스트 게이트, 배포는 안 함).

### 배포 런북 (처음 배포할 때 순서대로)

아래는 Railway/Vercel 대시보드에서 **직접** 해야 하는 단계다(계정 생성, 레포 연결, 환경변수 입력은
API로 대신할 수 없음).

1. **Railway — 백엔드+DB 먼저**
   1. Railway에서 새 프로젝트 생성 → GitHub 레포 연결, 서비스의 **Root Directory를 `backend`**로 지정(Dockerfile 자동 인식됨).
   2. 같은 프로젝트에 **MySQL 플러그인 추가**.
   3. 백엔드 서비스의 Variables에 다음을 설정(MySQL 플러그인 값은 Railway가 `${{MySQL.MYSQLHOST}}` 식으로 참조 가능하게 해줌):
      ```
      DB_URL=jdbc:mysql://${{MySQL.MYSQLHOST}}:${{MySQL.MYSQLPORT}}/${{MySQL.MYSQLDATABASE}}?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=Asia/Seoul
      DB_USERNAME=${{MySQL.MYSQLUSER}}
      DB_PASSWORD=${{MySQL.MYSQLPASSWORD}}
      SESSION_SECURE_COOKIE=true
      FRONTEND_ORIGIN=(일단 아무 값, 3번에서 Vercel URL 나오면 다시 채움)
      ```
      (`PORT`는 Railway가 알아서 주입 — `application.yml`이 이미 `${PORT:${SERVER_PORT:8080}}`로 받게 되어 있음)
      - **주의(성능):** `MYSQLHOST`는 내부망 주소(`mysql.railway.internal`)여야 한다. `MYSQL_PUBLIC_URL`/`*.proxy.rlwy.net` 공개 프록시 주소를 쓰거나 백엔드와 MySQL 서비스의 Region이 다르면 DB 왕복마다 수백 ms가 붙어 요청 하나가 수 초씩 걸린다(2026-12 실측: 쿼리 1개짜리 요청 ~1.2초). 두 서비스 모두 사용자와 가까운 같은 Region(Southeast Asia)에 둔다.
   4. 배포 후 Railway가 주는 공개 도메인(예: `club-signup-production.up.railway.app`)을 기록해 둔다.
2. **Vercel — 프론트**
   1. Vercel에서 같은 GitHub 레포 Import → **Root Directory를 `frontend`**로 지정.
   2. 환경변수 `BACKEND_ORIGIN`에 1번에서 기록한 Railway 도메인(`https://...`, 끝에 슬래시 없이)을 설정. `NEXT_PUBLIC_` 접두사를 붙이지 않는다 — 브라우저에 노출되지 않고 Vercel 서버에서 rewrites가 쓴다.
   3. 배포 후 Vercel이 주는 프로덕션 도메인을 기록.
3. **Railway로 돌아가서 FRONTEND_ORIGIN 갱신**
   - 2번에서 받은 Vercel 도메인(`https://...`)을 Railway 백엔드 서비스의 `FRONTEND_ORIGIN`에 설정하고 재배포(브라우저가 Railway를 직접 호출하는 경로는 없지만, CORS 안전망 값이라 맞춰둔다).
4. **최초 관리자 생성** — 학기를 하나 만든 뒤(Railway MySQL에서 `INSERT INTO term ...`) 백엔드 서비스에 `BOOTSTRAP_ADMIN_NAME`/`BOOTSTRAP_ADMIN_STUDENT_ID`/`BOOTSTRAP_ADMIN_PIN`을 넣고 재배포한다. 로그에 "최초 관리자 생성 완료"가 뜨면 세 변수를 지운다(README 상단 "최초 관리자 계정은 환경변수로" 참고). 이미 관리자가 있는 운영 DB에서는 필요 없다.
5. **배포 확인** — Vercel 도메인으로 접속 → 관리자 로그인 → 회원 CSV 등록 → 투표 생성 → 회원 계정으로 투표까지 한 번 실제로 해본다.

## 라이선스

TBD

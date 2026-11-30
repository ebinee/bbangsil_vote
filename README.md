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
7. **세션은 쿠키로 오래 유지한다.** 로그인 성공 시 HttpOnly·Secure 쿠키로 세션 토큰을 내려주고, 서버는 `auth_session`에서 상태를 관리한다. 만료는 90일, 활동 시마다 슬라이딩 갱신하여 재로그인 빈도를 최소화한다. **프론트(Vercel)와 백엔드(Railway)가 서로 다른 도메인이라 크로스 도메인 쿠키**가 된다 — `SameSite=None; Secure`로 설정하고, 서버 CORS 설정에서 프론트 도메인만 `Access-Control-Allow-Origin` + `Access-Control-Allow-Credentials: true`로 허용한다(와일드카드 금지).
8. **PIN 무차별 대입을 막는다.** 학번 단위로 연속 5회 실패 시 10분 잠금(`failed_pin_attempts`, `locked_until`). 잠금 해제와 PIN 재설정은 관리자 페이지에서만 가능하다.
9. **학기가 지나면(또는 아직 배정되지 않았으면) 로그인 자체를 막는다.** `is_active` 수동 비활성화, 학기 미배정, 학기 만료는 모두 "로그인 차단"이라는 같은 효과로 취급한다. 신규 가입자는 관리자가 학기를 배정하기 전까지 로그인할 수 없다 — 이게 가입 절차를 짧게 유지하면서도 학기 단위 접근 제어를 관리자가 전적으로 통제하는 방법이다.

## API (초안)

```
POST   /auth/register                          # 최초 1회 등록: 이름+학번+PIN 설정
POST   /auth/login                              # 학번+PIN 로그인, 세션 쿠키 발급
POST   /auth/logout
GET    /polls                                   # 발행된(opens_at 도달) 투표 목록 + 항목별 참여자 목록
POST   /polls/{pollId}/items/{itemId}/vote      # 투표 (몇 번째인지 position 반환)
DELETE /polls/{pollId}/items/{itemId}/vote      # 본인 투표 취소 (해당 항목만 삭제, 다른 항목엔 영향 없음)
GET    /admin/members                           # 회원 목록, 잠금 상태 확인
PATCH  /admin/members/{id}                      # 활성화/잠금 해제/역할/학기 배정 변경 — 가입 후 관리자가 이걸로 학기를 배정해야 로그인 가능
POST   /admin/members/bulk-import               # 이름,학번 CSV 텍스트로 회원 일괄 등록(구현됨, 아래 설명 참고)
POST   /admin/members/{id}/reset-pin            # PIN 재설정(임시 PIN 발급)
POST   /admin/terms                             # 학기 생성
GET    /admin/polls                             # 전체 투표 목록(미발행 포함)
POST   /admin/polls                             # 투표 생성(항목, 익명/복수선택, 예약발행 시각 등)
PATCH  /admin/polls/{id}                        # 제목/시각/상태(취소) 수정
POST   /admin/polls/{pollId}/items/{itemId}/votes  # 수동 추가
DELETE /admin/votes/{id}                        # 수동 취소
GET    /healthz
```

### 회원 일괄 등록 (`POST /admin/members/bulk-import`)

학기 중간에 관리자가 학생들을 수동으로 한꺼번에 등록할 때 쓴다. 회원가입 절차(`/auth/register`)를 거치지 않고 관리자가 직접 계정을 만들어 준다.

- 요청: `{ "csv": "이름,학번\n...", "hasHeader": true, "termId": 1 }` — 엑셀에서 CSV로 내보낸 텍스트를 그대로 붙여넣으면 된다. 한 줄에 `이름,학번`. 전화번호 같은 개인정보는 받지 않는다.
- **PIN 기본값**: 학번 뒷 4자리를 PIN으로 사용한다(숫자만 추출 후 뒤에서 4자리). 관리자는 이 규칙만 공지하면 되고, 서버는 생성된 PIN 평문을 응답에 담지 않는다(바로 bcrypt 해시로 저장).
- 이미 등록된 학번은 해당 줄만 건너뛰고(스킵) 나머지는 계속 등록한다. 응답에 줄 번호별 성공/건너뜀 결과가 담긴다.
- 학기(`termId`)는 요청 1건 전체에 공통으로 적용된다(업로드 1번 = 한 학기 배정). 학생마다 다른 학기를 섞어 넣고 싶으면 CSV를 학기별로 나눠서 여러 번 업로드한다.

## 개발 단계

- [x] **1단계** 프로젝트 구조, DB 스키마(Flyway), 투표/취소 API(`PollService`/`VoteService`), **동시 투표 동시성 테스트** — 완료. `GET /polls`, `POST|DELETE /polls/{pollId}/items/{itemId}/vote`, `/admin/polls`, `/admin/votes/{id}` 구현 및 테스트 통과. 정원 모드는 선착순+복수선택 투표에는 불필요하다고 판단해 제거(`V2__remove_capacity_mode.sql`) — 모든 투표는 즉시 확정, 취소는 해당 항목 행만 삭제하고 재투표 가능.
- [ ] **2단계** 로그인(이름+학번+4자리 PIN), 쿠키 기반 세션 발급·유지(90일 슬라이딩), PIN 시도 제한(5회/10분 잠금), **학기 기반 로그인 제한**, 관리자 페이지 기초(회원 목록/잠금 해제/PIN 재설정/학기 관리). `POST /admin/members/bulk-import`(CSV 일괄 등록, `MemberService`)는 먼저 구현 완료 — 로그인/세션은 아직.
- [ ] **3단계** 프론트(투표 목록, 투표/취소, 갱신), PWA — 로그인 화면은 이름/학번/PIN 입력 한 화면으로
- [ ] **4단계** 운영진 기능 확장(투표 생성 UI, 수동 투표/취소 UI, 감사로그 조회)
- [ ] **5단계** 배포: 프론트 Vercel, 백엔드+DB Railway, GitHub Actions(테스트 게이트), 백업(Railway MySQL 스냅샷 + 별도 `mysqldump` 보관)

## 디렉터리 구조

모노레포. 프론트(Vercel)와 백엔드(Railway)가 각자 자기 하위 디렉토리만 보고 빌드하도록 플랫폼 쪽 Root Directory 설정을 잡는다.

```
.
├── backend/                 # Railway가 이 디렉토리를 보고 빌드
│   ├── build.gradle.kts
│   ├── settings.gradle.kts
│   ├── src/
│   │   ├── main/
│   │   │   ├── java/com/bbangsil/clubsignup/
│   │   │   │   ├── ClubSignupApplication.java
│   │   │   │   ├── domain/          # 엔티티 + 리포지토리 (term, member, poll, pollitem, vote, audit)
│   │   │   │   ├── service/         # PollService, VoteService, MemberService — 트랜잭션 경계
│   │   │   │   ├── web/             # REST 컨트롤러
│   │   │   │   ├── dto/             # 요청/응답 record
│   │   │   │   ├── exception/       # 예외 + 전역 핸들러
│   │   │   │   └── config/          # Clock, PasswordEncoder 등 설정
│   │   │   └── resources/
│   │   │       ├── application.yml
│   │   │       └── db/migration/    # Flyway (V1__init.sql, V2__remove_capacity_mode.sql ...)
│   │   └── test/java/com/bbangsil/clubsignup/
│   │       ├── vote/                # 투표/취소/재투표/항목 간 독립성 테스트
│   │       ├── concurrency/         # 동시 투표 테스트 (중복 방지 — 핵심)
│   │       └── member/              # 회원 일괄 등록 테스트
│   └── scripts/init-db.sql  # 로컬 MySQL 스키마/계정 생성 1회용 스크립트
├── frontend/                 # Vercel이 이 디렉토리를 보고 빌드 (3단계에서 생성)
├── CLAUDE.md
└── README.md
```

## 로컬 실행

```bash
# 1. MySQL을 네이티브로 설치(Docker 미사용 PC 기준)하고 최초 1회만:
mysql -u root -p < backend/scripts/init-db.sql

# 2. 애플리케이션 실행 (backend/ 디렉토리에서, MySQL 접속 정보는 환경변수로 주입)
cd backend
DB_USERNAME=club_signup_app DB_PASSWORD=club_signup_local_dev ./gradlew bootRun

# 3. 테스트 (로컬 MySQL의 club_signup_test 스키마 사용)
DB_USERNAME=club_signup_app DB_PASSWORD=club_signup_local_dev ./gradlew test
```

## 반드시 지킬 테스트

- [x] 동시에 N(≥150)개의 투표를 같은 항목에 보내도 중복 없이 전원 확정(`ConcurrentVoteTest`)
- [x] 같은 사람이 같은 항목에 동시에 여러 번 투표를 시도해도 1건만 성공(`ConcurrentVoteTest`)
- [x] 같은 사람의 같은 항목 중복 투표는 1건만 인정, 복수선택 비허용 투표에서 다른 항목 중복 투표 거부
- [x] 한 항목을 취소해도 다른 항목에 투표한 순서/시각은 바뀌지 않는다(`cancel_doesNotShiftOtherItemsOrder`)
- [x] 취소 후 같은 항목에 재투표하면 새 투표로 줄 맨 뒤에 선다(`cancel_allowsRevote_asNewEntryAtBackOfQueue`)
- [x] 오픈 전/마감 후 투표 거부
- [ ] 학기 미배정/만료 시 로그인 차단(스테이지2)
- [ ] 부하 테스트(k6/locust): 150명 동시 투표 시 응답 지연 확인
- [x] 일괄 등록 시 학번 뒷 4자리로 PIN 생성, 중복 학번은 해당 줄만 건너뛰고 나머지는 계속 등록(`MemberServiceTest`)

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
- 세션 쿠키는 HttpOnly/Secure/SameSite=None으로 설정한다(프론트 Vercel, 백엔드 Railway — 서로 다른 도메인). 만료·슬라이딩 갱신 로직은 config/session 관련 클래스에 둔다.
- 회원가입(`POST /auth/register`)은 이름+학번+PIN만 받는다. 학기 선택 등 추가 입력을 넣지 않는다 — 학기 배정은 가입 후 관리자가 `PATCH /admin/members/{id}`로만 한다.
- 로그인 허용 조건은 `member.is_active AND member.term_id IS NOT NULL AND now in [term.start_date, term.end_date]`를 모두 확인한다.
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

- "2단계를 진행하자. 이름+학번+PIN 로그인과 쿠키 세션부터 구현해줘. 학기 미배정/만료 시 로그인 차단도 같이."
- "투표 항목에 '마감 10분 전 알림' 같은 걸 추가하고 싶은데 plan 모드로 먼저 설계해줘."
- "이 PR의 동시성 위험을 리뷰해줘. VoteService의 락 전략 위주로."

### 주의

- 운영 DB 접속 정보와 시크릿은 Claude Code가 읽는 파일에 넣지 않는다. `.env`는 `.gitignore`에 포함한다.
- 배포(서버 접속, 인프라 변경) 명령은 직접 확인한 뒤에 실행한다.

## 배포 메모

- **프론트: Vercel** — `frontend/`를 Root Directory로 지정, GitHub 연결만 하면 push 시 자동 배포·HTTPS·커스텀 도메인까지 자동.
- **백엔드+DB: Railway** — `backend/`를 Root Directory로 지정(Dockerfile 또는 Nixpacks로 Spring Boot 빌드), MySQL은 Railway 관리형 플러그인 사용. Hobby 플랜($5/월 기본 + 사용량)이면 이 규모(상시 저트래픽, 투표 시점에만 150명 내외 버스트)엔 충분. 서버 OS 패치·보안 업데이트를 관리자가 직접 할 필요가 없다는 게 이 조합을 고른 핵심 이유 — 내년 운영진이 서버 지식이 없어도 git push만으로 운영 가능.
- 비용은 당분간 본인이 부담(동아리 서버비 청구 전까지).
- CORS: 백엔드에서 프론트 도메인만 명시적으로 허용(`Access-Control-Allow-Origin`), 쿠키는 `SameSite=None; Secure`.
- 백업: Railway MySQL 백업 기능 + 주기적으로 `mysqldump`를 별도 저장소(Google Drive 등)에도 복제. 복구 절차를 한 번 직접 테스트해 둔다.
- CI/CD: GitHub Actions에서 PR마다 `./gradlew test` 실행을 머지 전 게이트로 건다. 실제 배포 트리거는 Railway/Vercel의 GitHub 연동이 담당(별도 배포 스크립트 불필요).

## 라이선스

TBD

# club-signup

동아리용 **투표(설문) 시스템**. 카카오톡 투표(선착순 순서 확인 불가, 정원 제한 불가)를 대체한다.
관리자가 투표(제목 + 항목/날짜 목록)를 만들면 발행 시각부터 회원들 투표 목록에 바로 뜨고, 항목별 정원(선택)을 서버가 정확히 지키며, 참여 현황(누가 몇 번째인지)을 모두가 실시간에 가깝게 볼 수 있다.

## 목표

- 카톡 투표 같은 단순한 UX지만, 관리자가 자유롭게 설계: 제목 + 항목(텍스트 또는 날짜) 목록, 익명 여부, 복수선택 여부, 마감 시각, **예약 발행**(미래 시각에 자동 공개)
- 정원 모드를 관리자가 선택: **항목별(PER_ITEM) / 전체 공유(TOTAL) / 항목 일괄 동일값(UNIFORM_PER_ITEM) / 무제한(NONE)**
- 정원이 있는 모드에서는 **정원 초과 절대 불가**: 동시에 150명이 눌러도 정확히 N명만 확정
- 순서는 **서버 시각 기준**으로만 결정
- 정원 초과분은 대기열, 취소 시 대기 1번 자동 승급
- **학기(Term) 단위 계정 접근 제한**: 회원은 특정 학기에 배정되고, 학기 기간이 지나면 로그인 자체가 막힌다
- 오래 유지할 수 있게: 마이그레이션, 테스트, 백업, 로깅 포함

## 스택

| 영역 | 선택 |
| --- | --- |
| 백엔드 | Spring Boot 3.x (Java 17), Spring Data JPA(Hibernate), Gradle(Kotlin DSL) |
| DB | MySQL 8 |
| 마이그레이션 | Flyway |
| 실시간 | 폴링 3초(기본) → 필요 시 SSE |
| 프론트 | Next.js(React) PWA |
| 테스트 | JUnit 5, Spring Boot Test, k6 또는 locust(부하) |
| 배포 | Docker Compose + Caddy(HTTPS), GitHub Actions, 저가 VPS(2GB RAM 이상) |

배포 대상은 아직 미정이므로 코드는 호스팅 중립으로 유지한다. 로컬 개발 PC에는 Docker가 없어 MySQL을 네이티브로 설치해 사용한다.

## 도메인 모델

- `term`: id, name(예: "2026-2"), start_date, end_date — 학기. 회원은 학기에 배정되고 그 기간에만 로그인 가능
- `member`: id, name, student_id(학번, UNIQUE), pin_hash, role(member/admin), is_active, failed_pin_attempts, locked_until, term_id(FK), created_at
  - 로그인 허용 조건(스테이지2에서 구현): `is_active = true` AND `now`가 소속 `term`의 `[start_date, end_date]` 이내
- `auth_session`: id, member_id, token_hash, created_at, last_seen_at, expires_at (로그인 세션 — 쿠키로 전달되는 서버 세션, 슬라이딩 만료)
- `poll`: id, title, anonymous, multi_select, capacity_mode(NONE/PER_ITEM/TOTAL/UNIFORM_PER_ITEM), capacity_value(TOTAL/UNIFORM_PER_ITEM에서 사용), opens_at(이 시각부터 목록 공개 + 투표 가능 = "예약 발행"), closes_at, status(ACTIVE/CANCELLED), created_at
- `poll_item`: id, poll_id(FK), label, item_date(날짜형 항목일 때), capacity(PER_ITEM 모드에서 항목별 정원), display_order, created_at
- `vote`: id, poll_item_id(FK), member_id(FK), status(confirmed/waitlisted/cancelled), created_at
- `audit_log`: id, actor_id, action, target, created_at

제약:

- `UNIQUE (poll_item_id, member_id)` 같은 항목 중복투표 방지(취소 후 재투표도 불가 — 대기열 악용 방지)
- `UNIQUE (student_id)`
- 정원 판단은 항상 DB 트랜잭션 안에서 수행
- PIN은 bcrypt 해시로만 저장. 평문 저장·로그 출력 금지

## 핵심 설계 원칙

1. **정합성은 DB가 보장한다.** 투표 트랜잭션에서 JPA `PESSIMISTIC_WRITE` 락(`SELECT ... FOR UPDATE`)으로 정원 모드에 맞는 행을 잠그고, 확정 인원을 센 뒤 `confirmed` 또는 `waitlisted`로 삽입한다.
   - **PER_ITEM / UNIFORM_PER_ITEM**: `poll_item` 행을 잠근다(항목마다 독립된 정원 풀 — 다른 항목과는 경합하지 않아 동시성에 유리).
   - **TOTAL**: `poll` 행을 잠근다(투표 전체가 하나의 정원 풀 — 어느 항목에 투표하든 poll 전체 확정 수로 판단).
   - **NONE**: 정원 판단이 없으므로 `poll_item` 행만 잠궈 중복 투표를 막는다(항상 confirmed).
   - MySQL 기본 격리수준(REPEATABLE READ)에서는 락 획득 **이전에** 실행된 일반 SELECT가 트랜잭션의 스냅샷을 고정시켜, 락 획득 후의 COUNT가 오래된 스냅샷을 보는 문제가 생길 수 있다. 그래서 투표/취소 트랜잭션은 `READ_COMMITTED`로 명시한다(`VoteService` 참고).
2. **클라이언트 시각을 믿지 않는다.** 순서와 오픈 시각 판정은 서버 시각만 사용한다.
3. **취소 시 승급.** 확정자가 취소하면 같은 트랜잭션에서 대기 1번을 확정으로 올린다(TOTAL 모드는 poll 전체에서 가장 오래 기다린 사람을 올림).
4. **응답에 결과를 담는다.** 투표 응답에 `status`, `position`(확정 n번/대기 n번)을 즉시 반환한다.
5. **모든 변경은 audit_log에 남긴다.** 분쟁 시 근거가 된다.
6. **로그인은 최대한 간단하게.** 이름 + 학번 + 4자리 PIN만으로 등록/로그인한다. 이메일 인증, 외부 OAuth 없음. PIN 분실 시 본인 재발급 절차 없이 관리자가 재설정한다.
7. **세션은 쿠키로 오래 유지한다.** 로그인 성공 시 HttpOnly·Secure 쿠키로 세션 토큰을 내려주고, 서버는 `auth_session`에서 상태를 관리한다. 만료는 90일, 활동 시마다 슬라이딩 갱신하여 재로그인 빈도를 최소화한다.
8. **PIN 무차별 대입을 막는다.** 학번 단위로 연속 5회 실패 시 10분 잠금(`failed_pin_attempts`, `locked_until`). 잠금 해제와 PIN 재설정은 관리자 페이지에서만 가능하다.
9. **학기가 지나면 로그인 자체를 막는다.** `is_active` 수동 비활성화와 학기 만료는 "로그인 차단"이라는 같은 효과로 취급한다 — 로그인 허용 조건은 두 가지를 AND로 합친다.

## API (초안)

```
POST   /auth/register                          # 최초 1회 등록: 이름+학번+PIN 설정
POST   /auth/login                              # 학번+PIN 로그인, 세션 쿠키 발급
POST   /auth/logout
GET    /polls                                   # 발행된(opens_at 도달) 투표 목록 + 항목별 참여자 목록
POST   /polls/{pollId}/items/{itemId}/vote      # 투표 (확정/대기 결과 반환)
DELETE /polls/{pollId}/items/{itemId}/vote      # 본인 투표 취소 (승급 처리)
GET    /admin/members                           # 회원 목록, 잠금 상태 확인
PATCH  /admin/members/{id}                      # 활성화/잠금 해제/역할/학기 배정 변경
POST   /admin/members/{id}/reset-pin            # PIN 재설정(임시 PIN 발급)
POST   /admin/terms                             # 학기 생성
GET    /admin/polls                             # 전체 투표 목록(미발행 포함)
POST   /admin/polls                             # 투표 생성(항목, 익명/복수선택, 정원모드, 예약발행 시각 등)
PATCH  /admin/polls/{id}                        # 제목/시각/상태(취소) 수정
POST   /admin/polls/{pollId}/items/{itemId}/votes  # 수동 추가
DELETE /admin/votes/{id}                        # 수동 취소
GET    /healthz
```

## 개발 단계

- [x] **1단계** 프로젝트 구조, DB 스키마(Flyway), 투표/취소/대기열 API(`PollService`/`VoteService`), **정원 모드별 동시성 테스트** — 완료. `GET /polls`, `POST|DELETE /polls/{pollId}/items/{itemId}/vote`, `/admin/polls`, `/admin/votes/{id}` 구현 및 테스트 통과.
- [ ] **2단계** 로그인(이름+학번+4자리 PIN), 쿠키 기반 세션 발급·유지(90일 슬라이딩), PIN 시도 제한(5회/10분 잠금), **학기 기반 로그인 제한**, 관리자 페이지 기초(회원 목록/잠금 해제/PIN 재설정/학기 관리)
- [ ] **3단계** 프론트(투표 목록, 투표/취소, 갱신), PWA — 로그인 화면은 이름/학번/PIN 입력 한 화면으로
- [ ] **4단계** 운영진 기능 확장(투표 생성 UI, 수동 투표/취소 UI, 감사로그 조회)
- [ ] **5단계** Docker Compose, GitHub Actions CI/CD, HTTPS, 백업(`mysqldump` cron), 모니터링

## 디렉터리 구조

```
.
├── build.gradle.kts
├── settings.gradle.kts
├── src/
│   ├── main/
│   │   ├── java/com/bbangsil/clubsignup/
│   │   │   ├── ClubSignupApplication.java
│   │   │   ├── domain/          # 엔티티 + 리포지토리 (term, member, poll, pollitem, vote, audit)
│   │   │   ├── service/         # PollService, VoteService — 트랜잭션 경계
│   │   │   ├── web/             # REST 컨트롤러
│   │   │   ├── dto/             # 요청/응답 record
│   │   │   ├── exception/       # 예외 + 전역 핸들러
│   │   │   └── config/          # 시간 유틸(Clock) 등 설정
│   │   └── resources/
│   │       ├── application.yml
│   │       └── db/migration/    # Flyway (V1__init.sql ...)
│   └── test/java/com/bbangsil/clubsignup/
│       ├── vote/                # 투표/취소/대기열/정원모드 테스트
│       └── concurrency/         # 동시 투표 테스트 (PER_ITEM, TOTAL — 핵심)
├── scripts/init-db.sql   # 로컬 MySQL 스키마/계정 생성 1회용 스크립트
├── docker-compose.yml    # 배포(5단계)용, 로컬 개발은 네이티브 MySQL 사용
├── CLAUDE.md
└── README.md
```

## 로컬 실행

```bash
# 1. MySQL을 네이티브로 설치(Docker 미사용 PC 기준)하고 최초 1회만:
mysql -u root -p < scripts/init-db.sql

# 2. 애플리케이션 실행 (MySQL 접속 정보는 환경변수로 주입)
DB_USERNAME=club_signup_app DB_PASSWORD=club_signup_local_dev ./gradlew bootRun

# 3. 테스트 (로컬 MySQL의 club_signup_test 스키마 사용)
DB_USERNAME=club_signup_app DB_PASSWORD=club_signup_local_dev ./gradlew test
```

## 반드시 지킬 테스트

- [x] 동시에 N(≥150)개의 투표를 보내도 `confirmed`는 정확히 정원 수 — PER_ITEM, TOTAL 모드 각각 검증(`ConcurrentVoteTest`)
- [x] 같은 사람의 같은 항목 중복 투표는 1건만 인정, 복수선택 비허용 투표에서 다른 항목 중복 투표 거부
- [x] 확정자 취소 시 대기 1번이 자동 승급(PER_ITEM은 해당 항목, TOTAL은 투표 전체 기준)
- [x] 오픈 전/마감 후 투표 거부
- [ ] 학기 만료 후 로그인 차단(스테이지2)
- [ ] 부하 테스트(k6/locust): 150명 동시 투표 시 응답 지연과 정원 정합성 확인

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
- 정원 판정은 반드시 DB 트랜잭션(PESSIMISTIC_WRITE 락) + 서버 시각만 사용한다. 정원 모드(PER_ITEM/TOTAL/UNIFORM_PER_ITEM/NONE)별로 잠글 행이 다르니 VoteService.lockForMode를 참고한다.
- 투표/취소 트랜잭션은 반드시 `@Transactional(isolation = Isolation.READ_COMMITTED)`로 선언한다. MySQL REPEATABLE READ 기본값에서는 락 획득 후의 COUNT가 락 이전 스냅샷을 볼 수 있어 정원 정합성이 깨진다.
- 투표/취소 로직은 service 패키지에만 둔다. 컨트롤러에 비즈니스 로직을 넣지 않는다.
- DB 스키마 변경은 항상 Flyway 마이그레이션(resources/db/migration)으로 한다. 엔티티만 고치고 끝내지 않는다.
- 새 기능에는 JUnit 테스트를 같이 작성한다. 동시성 관련 변경은 concurrency 패키지의 테스트를 반드시 통과해야 한다.
- 시크릿은 코드에 넣지 않고 환경변수로만 다룬다.
- PIN은 BCrypt 해시로만 저장한다. 평문 PIN을 로그/응답에 남기지 않는다.
- 세션 쿠키는 HttpOnly/Secure/SameSite=Lax로 설정하고, 만료·슬라이딩 갱신 로직은 config/session 관련 클래스에 둔다.
- 로그인 허용 조건은 `member.is_active AND now in [term.start_date, term.end_date]` 둘 다 확인한다.

## 명령어
- 실행: DB_USERNAME=club_signup_app DB_PASSWORD=club_signup_local_dev ./gradlew bootRun
- 테스트: DB_USERNAME=club_signup_app DB_PASSWORD=club_signup_local_dev ./gradlew test
- 빌드: ./gradlew build
```

### 쓰면 좋은 Claude Code 기능

- **CLAUDE.md**: 위처럼 프로젝트 규칙과 명령어를 적어 두면 매번 설명하지 않아도 된다.
- **Plan 모드**: 구조가 바뀌는 작업(예: 정원 모드 추가, 도메인 모델 변경)은 먼저 계획을 받고 검토한 뒤 진행한다.
- **Skills (`.claude/skills/`)**: 반복 절차를 `SKILL.md`로 저장해 두고 필요할 때 불러 쓴다. 이 프로젝트에 맞는 예시:
  - `add-migration`: 엔티티 변경 → Flyway 마이그레이션 파일 생성 → 적용 → 테스트까지의 절차
  - `concurrency-check`: 동시성 테스트와 부하 테스트를 돌려 정원 정합성을 확인하는 절차
  - `deploy-checklist`: 배포 전 점검(환경변수, 마이그레이션, 백업, 헬스체크)
- **Slash commands / Hooks**: 파일 저장이나 커밋 시 린트와 `./gradlew test`를 자동 실행하게 하면 테스트 누락을 줄인다. 설정은 `.claude/settings.json`에서 한다.
- **Subagents**: 코드 리뷰나 보안 점검처럼 컨텍스트를 분리하고 싶은 작업에 쓴다. 정원 로직과 인증 부분은 별도 리뷰를 한 번 거치는 걸 추천한다.
- **MCP 서버**: GitHub MCP를 연결하면 이슈와 PR 관리를 Claude Code 안에서 할 수 있다. 개발 DB를 읽기 전용으로 연결하는 것도 디버깅에 유용하다. 운영 DB에는 연결하지 않는다.

### 요청 예시

- "2단계를 진행하자. 이름+학번+PIN 로그인과 쿠키 세션부터 구현해줘. 학기 만료 시 로그인 차단도 같이."
- "정원 모드에 '월별 누적 제한' 같은 걸 추가하고 싶은데 plan 모드로 먼저 설계해줘."
- "이 PR의 동시성 위험을 리뷰해줘. VoteService의 락 전략 위주로."

### 주의

- 운영 DB 접속 정보와 시크릿은 Claude Code가 읽는 파일에 넣지 않는다. `.env`는 `.gitignore`에 포함한다.
- 배포(서버 접속, 인프라 변경) 명령은 직접 확인한 뒤에 실행한다.

## 배포 메모 (미정)

- 서버: 2GB RAM급 저가 VPS 1대 권장(월 $5 안팎). 150명 동시 투표 규모는 충분.
- 구성: Caddy(HTTPS) → Spring Boot(내장 Tomcat) → MySQL, 전부 Docker Compose.
- 백업: 매일 `mysqldump` → 외부 저장소(S3 등), 복구 절차를 한 번 직접 테스트해 둔다.
- CI/CD: GitHub Actions — 테스트 → 이미지 빌드 → 서버 배포.
- 예산 알림과 SSH 접근 제한(본인 IP만)을 걸어 둔다.

## 라이선스

TBD

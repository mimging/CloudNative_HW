# board-project

명지대 「클라우드네이티브와운영기술」 기말 과제용 게시판 서비스.
프론트엔드(nginx 정적 페이지)와 백엔드(Spring Boot)를 **각각 별도 컨테이너 이미지**로 빌드하고,
Kubernetes에서 **별도 Deployment**로 배포하는 것을 목표로 한다.

```
board-project/
├─ backend/            # Spring Boot 3.5 (Java 17, Gradle) + Dockerfile
├─ frontend/           # index.html + app.js + nginx.conf + Dockerfile
├─ docker-compose.yml  # 로컬 검증용 (mysql + backend + frontend)
├─ .env.example        # compose용 DB 비밀번호 예시 (.env는 커밋 안 됨)
└─ README.md
```

## 로컬 실행

```bash
cp .env.example .env          # 필요하면 비밀번호 수정
docker compose up --build     # 최초 빌드 1~3분
```

- 게시판 화면: http://localhost:8081
- 백엔드 직접 확인(디버깅용): http://localhost:8080/actuator/health , http://localhost:8080/actuator/prometheus
- 종료: `docker compose down` (DB 데이터까지 지우려면 `docker compose down -v`)

> 백엔드가 MySQL보다 먼저 준비되지 않도록 `depends_on: condition: service_healthy`를 걸었고,
> 그래도 연결에 실패하면 `restart: on-failure`로 재시작하며 버틴다. (k8s에서는 파드 재시작이 같은 역할)

백엔드만 빌드/테스트 (JDK 17 이상 필요, 테스트는 H2 메모리 DB 사용):

```bash
cd backend
./gradlew build
```

## API

| 메서드 | 경로 | 설명 | 응답 |
|---|---|---|---|
| GET | `/api/posts` | 목록 (최신순) | 200 |
| GET | `/api/posts/{id}` | 단건 조회 (수정 화면용) | 200 / 404 |
| POST | `/api/posts` | 작성 | 201 / 400 |
| PUT | `/api/posts/{id}` | 수정 | 200 / 400 / 404 |
| DELETE | `/api/posts/{id}` | 삭제 | 204 / 404 |
| GET | `/actuator/health` | 헬스체크 (`/liveness`, `/readiness` 하위 경로 포함) | 200 |
| GET | `/actuator/prometheus` | Prometheus 메트릭 | 200 |

요청 바디 (작성·수정 공통):

```json
{ "title": "제목(필수, 100자)", "content": "내용(필수)", "author": "작성자(선택, 50자)" }
```

## 인프라와 맞춘 값 (변경 금지)

| 항목 | 값 |
|---|---|
| backend 포트 | 8080 |
| API 경로 | 모든 API는 `/api` 접두어. 컨트롤러 매핑을 `/api/posts`로 직접 지정 (context-path나 rewrite 안 씀) |
| DB 접속 | 환경변수로만 받음: `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD`. application.yml에 비밀번호 하드코딩 금지. 기본 URL 예시 `jdbc:mysql://mysql:3306/board` |
| DB | MySQL 8, 호스트명 `mysql`, DB 이름 `board` |
| 메트릭 | `spring-boot-starter-actuator` + `micrometer-registry-prometheus`. `management.endpoints.web.exposure.include=health,prometheus` → `/actuator/health`, `/actuator/prometheus` 노출 |
| frontend | nginx, 포트 80. API는 반드시 상대경로 `/api/...`로 호출 (절대 URL·localhost 금지) |
| 서비스 이름 | 백엔드 호스트명은 `backend` (compose 서비스 이름 = 나중 k8s Service 이름) |

## CI/CD 시연 포인트

화면 하단 버전 문구는 `frontend/app.js` **맨 위 한 줄**에 있다.

```js
const APP_VERSION = 'v1';
```

이 값을 `v2`로 바꿔 push → GitHub Actions가 이미지 빌드·push → ArgoCD 동기화 → 화면 하단이 `v2`로 바뀌는 것을 보여준다.

## 참고 사항

- `frontend/nginx.conf`의 `/api/` 프록시는 **로컬 compose 전용**이다. k8s에서는 Ingress가 `/api`를 backend Service로 직접 보내므로
  이 블록을 거치지 않는다. 프록시 대상을 변수로 지정해서 `backend` 호스트가 아직 없어도 nginx가 정상 기동한다
  (`resolver 127.0.0.11`은 Docker 내장 DNS 주소).
- 컨테이너 기본 시간대는 UTC라서 backend에 `TZ=Asia/Seoul`을 넣는다 (compose에 반영됨, k8s Deployment에도 동일하게 넣을 것).
- nginx가 정적 파일에 `Cache-Control: no-cache`를 붙여서, 배포 직후 새 `app.js`가 바로 반영된다. 시연할 때는 Ctrl+F5도 함께 누른다.
- 제한사항: 컨테이너가 root로 실행되고, backend 이미지가 약 565MB다 (JRE 풀 이미지 사용).
- Windows Git Bash의 `curl -d`로 한글 JSON을 보내면 인코딩이 깨져 400이 날 수 있다. 브라우저나 UTF-8 파일(`--data-binary @file.json`)을 사용.

# 진행 공유: 앱 코드 단계 완료 (2026-11-29)

> 인프라 설계 세션 공유용. 범위: backend/, frontend/, Dockerfile 2개, docker-compose.yml.
> k8s 매니페스트와 GitHub Actions workflow는 아직 만들지 않음 (설계 문서 P1·P2에서 작성 예정).

## 1. 상태 요약

| 항목 | 상태 | 근거 |
|---|---|---|
| backend (Spring Boot 3.5.16, Java 17, Gradle 9.9.3 wrapper) | 완료 | `./gradlew build` 성공, 테스트 3개 통과 (CRUD·400·404, actuator health/prometheus) |
| frontend (index.html + app.js + nginx) | 완료 | 브라우저에서 작성·수정·삭제, 하단 `v1` 표시 확인 |
| Dockerfile 2개 | 완료 | 각각 독립 빌드. backend 이미지 약 565MB(jar 60MB), frontend 약 102MB |
| docker-compose 로컬 검증 | 완료 | nginx 경유 POST 201 / PUT 200 / DELETE 204 / 없는 id 404 / 검증 실패 400. MySQL에 UTF-8 한글 저장 확인. `/actuator/prometheus`에 `http_server_requests_seconds_count{uri="/api/posts/{id}"}` 노출 확인 |
| git 레포 | **미생성** | 아직 `git init`/GitHub push 안 함 |
| Docker Hub push, VM에서 빌드 | **미진행** | P1에서 진행 |

## 2. 파일 위치

로컬 경로: `C:\Users\6636j\OneDrive\바탕 화면\src\board-project\`

```
board-project/
├─ backend/
│  ├─ Dockerfile              # 멀티스테이지 (eclipse-temurin:17-jdk → 17-jre), 줄별 주석
│  ├─ .dockerignore
│  ├─ build.gradle / settings.gradle / gradlew / gradle/wrapper/
│  └─ src/main/
│     ├─ java/kr/ac/mju/board/
│     │  ├─ BoardApplication.java          # @EnableJpaAuditing
│     │  ├─ post/PostController.java       # @RequestMapping("/api/posts")
│     │  ├─ post/PostService.java
│     │  ├─ post/PostRepository.java
│     │  ├─ post/Post.java                 # 엔티티 (createdAt/updatedAt Auditing)
│     │  ├─ post/dto/PostRequest.java, PostResponse.java
│     │  └─ common/GlobalExceptionHandler.java  # 404 / 400
│     └─ resources/application.yml         # DB 값 없음(환경변수로만), actuator 설정
├─ frontend/
│  ├─ index.html
│  ├─ app.js                  # 1행: const APP_VERSION = 'v1';  ← CI/CD 시연 때 바꿀 곳
│  ├─ nginx.conf              # / 정적, /api/ → backend:8080 프록시 (로컬 compose용)
│  └─ Dockerfile              # nginx:alpine, 줄별 주석
├─ docker-compose.yml         # mysql(헬스체크) + backend + frontend(8081:80)
├─ .env.example               # DB_USERNAME / DB_PASSWORD / DB_ROOT_PASSWORD (.env는 gitignore)
├─ .gitignore / .gitattributes
├─ README.md                  # 실행법, API 목록, 고정값 표
└─ docs/PROGRESS-app.md       # 이 문서
```

## 3. 인프라 계약값 — 구현 결과

| 항목 | 설계값 | 구현 | 비고 |
|---|---|---|---|
| backend 포트 | 8080 | 8080 | `EXPOSE 8080` |
| API 경로 | `/api/posts`, rewrite 없음 | 동일 | context-path 미사용 |
| DB 환경변수 | `SPRING_DATASOURCE_URL/USERNAME/PASSWORD` | 동일 | application.yml에 값 없음 |
| DB | mysql:8, Service `mysql`, DB `board` | 동일 | `ddl-auto: update`로 `post` 테이블 자동 생성 |
| 메트릭 | `/actuator/prometheus`, `/actuator/health` | 동일 | 메트릭에 `application="board-backend"` 태그 추가 |
| frontend | nginx 80, 상대경로 `/api/...` | 동일 | |
| 백엔드 호스트명 | `backend` | 동일 | compose 서비스명 = 향후 k8s Service명 |

## 4. k8s 매니페스트 작성 시 반영할 점 (인프라 세션 확인 요청)

1. **헬스체크 경로**: probe 그룹을 켜 두었음.
   - livenessProbe → `/actuator/health/liveness`
   - readinessProbe → `/actuator/health/readiness`
   - 둘 다 port 8080. 기동에 20~40초 걸리므로 `initialDelaySeconds` 또는 `startupProbe` 필요.
2. **mysql-secret 키 제안**: compose와 같은 구조로 맞추면 됨.
   - MySQL 컨테이너: `MYSQL_ROOT_PASSWORD`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE=board`
   - backend: `SPRING_DATASOURCE_USERNAME` ← `MYSQL_USER`, `SPRING_DATASOURCE_PASSWORD` ← `MYSQL_PASSWORD` (`secretKeyRef`)
   - 설계 문서 P1-3의 `kubectl create secret` 명령에 `MYSQL_USER`, `MYSQL_PASSWORD`를 포함해야 함.
3. **nginx.conf `/api/` 블록**: `resolver 127.0.0.11`(Docker 내장 DNS)을 쓰므로 k8s에서는 이 프록시가 동작하지 않음.
   - 설계상 Ingress가 `/api`를 backend로 직접 보내므로 영향은 없음.
   - 변수 방식이라 backend Service가 없어도 frontend 파드는 정상 기동함.
   - Ingress 없이 frontend Service로만 접속하면 `/api`가 실패하니 주의.
4. **DB 대기**: 재시도 로직은 없음. MySQL이 늦게 뜨면 backend가 종료 후 재시작됨 (compose `restart: on-failure`, k8s 파드 재시작). 처음 몇 번의 CrashLoop/Restart는 정상.
5. **ServiceMonitor용**: backend Service 포트에 `name: http`, path `/actuator/prometheus`. 별도 인증 없음.
6. **CI 빌드 컨텍스트**: `docker build ./backend`, `docker build ./frontend`.
   - backend Dockerfile이 내부에서 gradlew로 빌드하므로 Actions에 JDK 설치 단계는 불필요.
   - Dockerfile에서 `chmod +x gradlew`와 CRLF 제거를 처리함.
   - Actions에서 `./gradlew`를 직접 실행하려면 커밋 시 `git update-index --chmod=+x backend/gradlew` 필요 (Windows에서 커밋하므로).
7. **기타**
   - 컨테이너 TZ: compose backend에 `TZ=Asia/Seoul` 반영함. k8s backend Deployment에도 같은 env 필요.
   - 시연 캐시 대비: nginx `location /`에 `Cache-Control: no-cache` 반영함.
   - 컨테이너는 root 사용자로 실행됨 (보안 제한사항 후보).
   - 로컬 측정 메모리: backend 약 310MiB, mysql 약 444MiB, frontend 약 13MiB. VM 리소스 계획에 참고.

## 5. 다음 단계 (설계 문서 기준)
- [ ] GitHub 레포 생성 → `git init` → push (`.env` 제외 확인)
- [ ] P1: VM에서 이미지 빌드·Docker Hub push → k8s 매니페스트 작성 → 수동 배포
- [ ] P2: GitHub Actions
- [ ] P3: ArgoCD / P4: 모니터링

---

# 부록: 클라우드 네이티브 구성 내부 확인 방법 (로컬 Docker)

`board-project` 폴더에서 실행. 아래 출력 예시는 2026-11-29 실제 실행 결과.

### A. 이미지가 레이어로 쌓인 구조 (멀티스테이지 효과)
```bash
docker image history board-project-backend
docker image history board-project-frontend
docker images | grep board-project
```
- backend 최종 이미지에는 `COPY ... app.jar`(60.6MB) 레이어만 있고, JDK·Gradle·소스는 없다.
- 즉 빌드 스테이지가 최종 이미지에서 버려졌다는 것을 보여 준다.

### B. 이미지 메타데이터 (포트·실행 명령)
```bash
docker image inspect board-project-backend --format '{{.Config.ExposedPorts}} {{.Config.Entrypoint}}'
# → map[8080/tcp:{}] [java -jar /app/app.jar]
```

### C. 서비스 이름으로 통신 (k8s Service DNS와 같은 개념)
```bash
docker network inspect board-project_default    # 컨테이너 3개가 같은 네트워크, 각자 IP
docker compose exec frontend nslookup backend    # → Address: 172.19.0.3
```
IP 대신 `backend`, `mysql` 이름으로 찾아간다. k8s에서는 Service 이름이 같은 역할을 한다.

### D. 컨테이너 안을 들여다보기
```bash
docker compose exec frontend ls /usr/share/nginx/html   # index.html, app.js
docker compose exec frontend nginx -T                   # 실제 적용된 nginx 설정 (location /api/ 확인)
docker compose exec backend ls -la /app                 # app.jar 하나
docker compose exec backend sh -c 'env | grep SPRING_DATASOURCE_URL'   # 환경변수 주입 확인
```
⚠️ `env` 전체를 출력하면 DB 비밀번호가 보이므로 캡처·보고서에는 URL만 넣을 것.

### E. 상태·로그·리소스 (모니터링 전 단계)
```bash
docker compose ps                     # mysql (healthy) = 헬스체크 통과
docker compose logs -f backend        # Started BoardApplication / SQL 연결 로그
docker stats --no-stream              # 컨테이너별 CPU·메모리
curl http://localhost:8080/actuator/health
curl http://localhost:8080/actuator/prometheus | grep http_server_requests
```

### F. 데이터 영속성 (k8s PV/PVC와 같은 개념)
```bash
docker volume ls --filter name=board-project            # board-project_mysql-data
docker compose down && docker compose up -d              # 컨테이너를 지웠다 다시 띄워도 글이 남아 있음
docker compose down -v                                   # -v 를 붙이면 볼륨까지 삭제 → 데이터 사라짐
```
DB 직접 조회:
```bash
docker compose exec mysql sh -c 'mysql --default-character-set=utf8mb4 -uroot -p"$MYSQL_ROOT_PASSWORD" board -e "SELECT id,title,author FROM post;"'
```

### G. k8s에 올린 뒤 같은 것을 보는 명령 (P1 이후)
| 로컬 Docker | Kubernetes |
|---|---|
| `docker compose ps` | `kubectl get all -n board` |
| `docker compose logs backend` | `kubectl logs -n board deploy/backend` |
| `docker compose exec backend sh` | `kubectl exec -it -n board deploy/backend -- sh` |
| `nslookup backend` | `kubectl exec -n board deploy/frontend -- nslookup backend` |
| `docker volume ls` | `kubectl get pv,pvc -n board` |
| `docker stats` | `kubectl top pods -n board` |
| `docker image inspect` | `kubectl describe pod -n board <파드>` (Image, Ports, Env, Probes) |

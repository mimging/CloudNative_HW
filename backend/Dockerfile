# ---------- 1단계: 빌드 스테이지 ----------
# JDK 17이 들어 있는 이미지에서 소스를 컴파일한다 (이 스테이지는 최종 이미지에 포함되지 않음)
FROM eclipse-temurin:17-jdk AS build
# 컨테이너 안의 작업 디렉터리를 /app 으로 지정
WORKDIR /app

# Gradle Wrapper와 빌드 설정만 먼저 복사 → 소스가 바뀌어도 의존성 다운로드 레이어는 캐시 재사용
COPY gradlew settings.gradle build.gradle ./
COPY gradle ./gradle
# Windows에서 커밋된 gradlew의 실행 권한/줄바꿈(CRLF) 문제를 방지
RUN sed -i 's/\r$//' gradlew && chmod +x gradlew
# 의존성만 미리 내려받아 레이어로 캐시 (실패해도 다음 단계에서 다시 받으므로 무시)
RUN ./gradlew dependencies --no-daemon > /dev/null 2>&1 || true

# 실제 소스 코드 복사
COPY src ./src
# 실행 가능한 jar 생성 (테스트는 CI/로컬에서 따로 돌리므로 이미지 빌드에선 생략)
RUN ./gradlew bootJar --no-daemon -x test

# ---------- 2단계: 실행 스테이지 ----------
# 실행에는 JRE만 있으면 되므로 더 작은 JRE 이미지를 사용
FROM eclipse-temurin:17-jre
# 실행 디렉터리 지정
WORKDIR /app
# 빌드 스테이지에서 만든 jar 파일만 가져온다 (소스·Gradle 캐시는 버려짐 → 이미지가 작아짐)
COPY --from=build /app/build/libs/*.jar app.jar
# 이 컨테이너가 8080 포트를 사용한다는 문서화 (k8s containerPort와 동일)
EXPOSE 8080
# 컨테이너가 시작될 때 실행할 명령: Spring Boot 애플리케이션 기동
ENTRYPOINT ["java", "-jar", "/app/app.jar"]

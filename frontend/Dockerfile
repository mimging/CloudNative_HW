# 가벼운 Alpine Linux 기반의 nginx 이미지를 베이스로 사용
FROM nginx:alpine
# 기본 nginx 사이트 설정을 우리 설정(정적 파일 + /api 프록시)으로 교체
COPY nginx.conf /etc/nginx/conf.d/default.conf
# 정적 파일(HTML, JS)을 nginx가 서비스하는 기본 경로에 복사
COPY index.html app.js /usr/share/nginx/html/
# 이 컨테이너가 80 포트를 사용한다는 문서화 (k8s containerPort와 동일)
EXPOSE 80
# CMD는 베이스 이미지의 기본값(nginx -g 'daemon off;')을 그대로 사용 → 포그라운드로 nginx 실행

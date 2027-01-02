# 저장소 루트를 기준으로 빌드한다. 모의 서버가 backend/src/correction.ts를 함께 쓰기 때문이다.
FROM node:24-alpine AS build
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY backend/src/correction.ts backend/src/chatWords.ts /app/backend/src/
COPY frontend ./
RUN npm run build

FROM caddy:2-alpine
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/frontend/dist /srv

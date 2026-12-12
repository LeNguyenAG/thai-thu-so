FROM node:20-alpine AS frontend-build
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci --include=dev --no-audit --no-fund --prefer-online
COPY frontend ./
RUN npm run build

FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
RUN apk add --no-cache ca-certificates openssl
COPY backend/package*.json ./backend/
RUN npm ci --prefix backend --include=dev --no-audit --no-fund --prefer-online
COPY backend ./backend
RUN npm run db:generate --prefix backend
COPY --from=frontend-build /app/frontend/dist ./frontend/dist

EXPOSE 3000
CMD ["node", "backend/src/server.js"]

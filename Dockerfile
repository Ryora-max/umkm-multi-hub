# Dockerfile — UMKM Multi Hub by Ryora (Next.js 16.5 + Prisma SQLite/PostgreSQL)
FROM node:20-slim AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

FROM deps AS build
WORKDIR /app
COPY . .
ARG NEXT_PUBLIC_BASE_URL=http://localhost:3000
ARG DATABASE_PROVIDER=postgresql
ENV NEXT_PUBLIC_BASE_URL=${NEXT_PUBLIC_BASE_URL}
ENV SESSION_SECRET="build-only"
RUN if [ "$DATABASE_PROVIDER" = "postgresql" ]; then \
      cp prisma/schema.postgres.prisma prisma/schema.prisma; \
      export DATABASE_URL="postgresql://build:build@localhost:5432/build"; \
    else \
      export DATABASE_URL="file:/data/dev.db"; \
    fi; \
    npx prisma generate && npm run build

FROM node:20-slim AS run
WORKDIR /app
ARG NEXT_PUBLIC_BASE_URL=http://localhost:3000
ENV NEXT_PUBLIC_BASE_URL=${NEXT_PUBLIC_BASE_URL}
ENV NODE_ENV=production
ENV PORT=3000

COPY --from=build /app/.next .next
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/package.json package.json
COPY --from=build /app/prisma prisma
COPY --from=build /app/docker-entrypoint.sh docker-entrypoint.sh
RUN chmod +x docker-entrypoint.sh

# Volume: /data -> SQLite dev.db bila memakai DATABASE_PROVIDER=sqlite
# Volume: /app/uploads -> fallback kompatibilitas file upload instalasi lama; upload baru disimpan di database
VOLUME ["/data", "/app/uploads"]

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD node -e "fetch('http://localhost:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["./docker-entrypoint.sh"]
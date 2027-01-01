# Dockerfile — UMKM Multi Hub by Ryora (Next.js 16.5 + Prisma SQLite)
FROM node:20-slim AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

FROM deps AS build
WORKDIR /app
COPY . .
ARG NEXT_PUBLIC_BASE_URL=http://localhost:3000
ENV NEXT_PUBLIC_BASE_URL=${NEXT_PUBLIC_BASE_URL}
ENV DATABASE_URL="file:/data/dev.db"
ENV SESSION_SECRET="build-only"
RUN npx prisma generate
RUN npm run build

FROM node:20-slim AS run
WORKDIR /app
ARG NEXT_PUBLIC_BASE_URL=http://localhost:3000
ENV NEXT_PUBLIC_BASE_URL=${NEXT_PUBLIC_BASE_URL}
ENV NODE_ENV=production
ENV DATABASE_URL="file:/data/dev.db"
ENV SESSION_SECRET="ganti-via-env-di-produksi"
ENV PORT=3000

COPY --from=build /app/.next .next
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/package.json package.json
COPY --from=build /app/prisma prisma
COPY --from=build /app/docker-entrypoint.sh docker-entrypoint.sh
RUN chmod +x docker-entrypoint.sh

# Volume: /data  -> SQLite dev.db (persist data)
# Volume: /app/uploads -> foto produk, QRIS, bukti bayar (persist file)
VOLUME ["/data", "/app/uploads"]

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD node -e "fetch('http://localhost:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["./docker-entrypoint.sh"]
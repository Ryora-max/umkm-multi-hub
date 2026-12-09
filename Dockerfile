# Dockerfile — UMKM Multi Hub by Ryora (Next.js 16.5 + Prisma SQLite)
FROM node:20-slim AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install

FROM deps AS build
WORKDIR /app
COPY . .
ENV DATABASE_URL="file:/data/dev.db"
ENV SESSION_SECRET="build-only"
RUN npx prisma generate
RUN npm run build

FROM node:20-slim AS run
WORKDIR /app
ENV NODE_ENV=production
ENV DATABASE_URL="file:/data/dev.db"
ENV SESSION_SECRET="ganti-via-env-di-produksi"
ENV PORT=3000

COPY --from=build /app/.next .next
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/package.json package.json
COPY --from=build /app/prisma prisma

# Volume: /data  -> SQLite dev.db (persist data)
# Volume: /app/uploads -> foto produk, QRIS, bukti bayar (persist file)
VOLUME ["/data", "/app/uploads"]

EXPOSE 3000
CMD ["npm", "start"]
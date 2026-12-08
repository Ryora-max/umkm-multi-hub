// src/lib/prisma.ts
// Prisma Client singleton untuk SQLite (Node runtime, tidak perlu driver adapter).
// Hindari banyak instance PrismaClient saat dev (hot-reload).
import { PrismaClient } from "@prisma/client";

declare global {
  var prisma: PrismaClient | undefined;
}

export const prisma =
  globalThis.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["query", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalThis.prisma = prisma;
}

export default prisma;

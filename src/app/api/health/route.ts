// src/app/api/health/route.ts
// Health check endpoint: verifies DB connectivity.
// Returns 200 { status: "ok", db: "connected" } or 503 { status: "degraded", db: "error" }

import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`
    return NextResponse.json({ status: "ok", db: "connected" })
  } catch {
    return NextResponse.json(
      { status: "degraded", db: "error" },
      { status: 503 }
    )
  }
}
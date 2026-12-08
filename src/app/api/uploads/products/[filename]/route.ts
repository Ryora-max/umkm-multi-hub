// src/app/api/uploads/products/[filename]/route.ts
// Menyajikan gambar produk dari direktori unggahan privat dengan Content-Type ketat + nosniff.
import fs from "node:fs/promises"
import path from "node:path"
import { NextResponse } from "next/server"
import { imageFilePath, PRODUCT_DIR } from "@/lib/upload"

const CONTENT_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params
  const filePath = imageFilePath(filename, PRODUCT_DIR)
  if (!filePath) return new NextResponse("Not found", { status: 404 })

  try {
    const data = await fs.readFile(filePath)
    const contentType = CONTENT_TYPES[path.extname(filename).toLowerCase()] ?? "application/octet-stream"
    return new NextResponse(data, {
      headers: {
        "Content-Type": contentType,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    })
  } catch {
    return new NextResponse("Not found", { status: 404 })
  }
}

// src/app/api/uploads/payment-proof/[filename]/route.ts
// Menyajikan bukti pembayaran dari penyimpanan database dengan Content-Type ketat + nosniff.
import { NextResponse } from "next/server"
import { PAYMENT_PROOF_DIR, readImageFile } from "@/lib/upload"

export async function GET(
  _req: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params
  const image = await readImageFile(filename, PAYMENT_PROOF_DIR)
  if (!image) return new NextResponse("Not found", { status: 404 })

  return new NextResponse(new Uint8Array(image.data), {
    headers: {
      "Content-Type": image.mimeType,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  })
}

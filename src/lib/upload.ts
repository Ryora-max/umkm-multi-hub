// src/lib/upload.ts
// Validasi & penyimpanan upload gambar generik (QRIS, produk, bukti bayar).
// Hanya JPG/PNG/WebP asli (magic bytes), maks 2MB. Disimpan di luar /public
// dan disajikan lewat route handler dengan header aman.
// Produk: auto-resize ke max 800px (sharp).
import crypto from "node:crypto"
import { readFile, unlink } from "node:fs/promises"
import path from "node:path"
import sharp from "sharp"
import { prisma } from "@/lib/prisma"

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024

export interface SaveImageOptions {
  dir: string
  urlPrefix: string
  maxBytes?: number
  /** Bila diisi, gambar di-resize (fit inside) sebelum disimpan. */
  maxDimension?: number
}

export const PRODUCT_MAX_DIMENSION = 800

const EXT_KIND: Record<string, string> = {
  ".jpg": "jpg",
  ".jpeg": "jpg",
  ".png": "png",
  ".webp": "webp",
}

const MIME_KIND: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
}

const FILENAME_PATTERN = /^[a-f0-9-]{36}\.(jpg|png|webp)$/i

export function detectImageKind(buffer: Buffer): string | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpg"
  }
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return "png"
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp"
  }
  return null
}

export async function saveImageFile(file: File, opts: SaveImageOptions): Promise<string> {
  if (file.size === 0) throw new Error("File gambar kosong.")
  const maxBytes = opts.maxBytes ?? MAX_UPLOAD_BYTES
  if (file.size > maxBytes) throw new Error(`Ukuran gambar maksimal ${Math.round(maxBytes / 1024 / 1024)}MB.`)

  const ext = path.extname(file.name).toLowerCase()
  const extKind = EXT_KIND[ext]
  if (!extKind) throw new Error("Format gambar harus JPG, PNG, atau WebP.")

  const buffer = Buffer.from(await file.arrayBuffer())
  const kind = detectImageKind(buffer)
  if (!kind) throw new Error("File bukan gambar JPG/PNG/WebP yang valid.")
  if (MIME_KIND[file.type] && MIME_KIND[file.type] !== kind) {
    throw new Error("Tipe file tidak cocok dengan isi gambarnya.")
  }
  if (extKind !== kind) throw new Error("Ekstensi file tidak cocok dengan isi gambarnya.")

  const filename = `${crypto.randomUUID()}.${kind}`

  // Resize produk agar simpan terlebih ringkas; QRIS & bukti bayar tetap asli.
  let output = buffer
  if (opts.maxDimension && kind !== "webp") {
    output = await sharp(buffer)
      .resize(opts.maxDimension, opts.maxDimension, { fit: "inside", withoutEnlargement: true })
      .toFormat(kind as "jpeg" | "png" | "webp")
      .toBuffer()
  } else if (opts.maxDimension && kind === "webp") {
    output = await sharp(buffer)
      .resize(opts.maxDimension, opts.maxDimension, { fit: "inside", withoutEnlargement: true })
      .webp()
      .toBuffer()
  }

  await prisma.uploadFile.create({
    data: {
      filename,
      mimeType: kind === "jpg" ? "image/jpeg" : `image/${kind}`,
      data: output,
    },
  })
  return `${opts.urlPrefix}${filename}`
}

export function imageFilenameFromUrl(url: string | null | undefined, urlPrefix: string): string | null {
  if (!url || !url.startsWith(urlPrefix)) return null
  const filename = url.slice(urlPrefix.length)
  return FILENAME_PATTERN.test(filename) ? filename : null
}

export function imageFilePath(filename: string, dir: string): string | null {
  return FILENAME_PATTERN.test(filename) ? path.join(dir, filename) : null
}

export async function readImageFile(filename: string, dir: string): Promise<{ data: Buffer; mimeType: string } | null> {
  if (!FILENAME_PATTERN.test(filename)) return null
  const row = await prisma.uploadFile.findUnique({
    where: { filename },
    select: { data: true, mimeType: true },
  })
  if (row) return { data: Buffer.from(row.data), mimeType: row.mimeType }

  // Fallback kompatibilitas untuk instalasi lama yang masih menyimpan file di disk.
  const filepath = imageFilePath(filename, dir)
  if (!filepath) return null
  try {
    const data = await readFile(filepath)
    const ext = path.extname(filename).slice(1).toLowerCase()
    const mimeType = ext === "jpg" ? "image/jpeg" : `image/${ext}`
    return { data, mimeType }
  } catch {
    return null
  }
}

export async function deleteImageFile(url: string | null | undefined, urlPrefix: string, dir: string): Promise<void> {
  const filename = imageFilenameFromUrl(url, urlPrefix)
  if (!filename) return
  await prisma.uploadFile.deleteMany({ where: { filename } })
  const filepath = imageFilePath(filename, dir)
  if (filepath) await unlink(filepath).catch(() => {})
}

export const QRIS_URL_PREFIX = "/api/uploads/qris/"
export const QRIS_DIR = "uploads/qris"
export const PRODUCT_URL_PREFIX = "/api/uploads/products/"
export const PRODUCT_DIR = "uploads/products"
export const PAYMENT_PROOF_URL_PREFIX = "/api/uploads/payment-proof/"
export const PAYMENT_PROOF_DIR = "uploads/payment-proof"

export async function saveQrisFile(file: File): Promise<string> {
  return saveImageFile(file, { dir: QRIS_DIR, urlPrefix: QRIS_URL_PREFIX, maxBytes: MAX_UPLOAD_BYTES })
}

export async function deleteQrisFile(url: string | null | undefined): Promise<void> {
  await deleteImageFile(url, QRIS_URL_PREFIX, QRIS_DIR)
}

export function qrisFilenameFromUrl(url: string | null | undefined): string | null {
  return imageFilenameFromUrl(url, QRIS_URL_PREFIX)
}

export async function savePaymentProofFile(file: File): Promise<string> {
  return saveImageFile(file, { dir: PAYMENT_PROOF_DIR, urlPrefix: PAYMENT_PROOF_URL_PREFIX, maxBytes: MAX_UPLOAD_BYTES })
}

export async function deletePaymentProofFile(url: string | null | undefined): Promise<void> {
  await deleteImageFile(url, PAYMENT_PROOF_URL_PREFIX, PAYMENT_PROOF_DIR)
}

export function paymentProofFilenameFromUrl(url: string | null | undefined): string | null {
  return imageFilenameFromUrl(url, PAYMENT_PROOF_URL_PREFIX)
}
// src/lib/store.ts
// Helper toko: normalisasi slug etalase dan pengambilan toko aktif yang terisolasi
// oleh storeId pada sesi + keanggotaan user.
import { prisma } from "./prisma"
import type { Session } from "./auth"

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function normalizeSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
}

export function isValidSlug(slug: string): boolean {
  return slug.length >= 3 && slug.length <= 60 && SLUG_PATTERN.test(slug)
}

export function isValidWhatsApp(value: string): boolean {
  return /^\+?\d{8,15}$/.test(value.replace(/[\s-]/g, ""))
}

// Link WhatsApp universal: normalisasi awalan 0 -> 62, encoding teks aman.
export function waMeLink(number: string, text: string) {
  const digits = number.replace(/\D/g, "").replace(/^0/, "62")
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
}

export async function getSessionStore(session: Session) {
  return prisma.store.findFirst({
    where: {
      id: session.storeId,
      OR: [{ ownerId: session.userId }, { managerId: session.userId }],
    },
    select: {
      id: true,
      name: true,
      slug: true,
      ownerId: true,
      sellerWhatsApp: true,
      bankName: true,
      bankAccountNumber: true,
      bankAccountName: true,
      qrisImageUrl: true,
      hideHppFromManager: true,
      dailyRevenueTarget: true,
      province: true,
      city: true,
      manager: { select: { id: true, name: true, email: true } },
    },
  })
}


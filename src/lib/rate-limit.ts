// src/lib/rate-limit.ts
// In-memory rate limiter (single-instance). No deps.
// ponytail: memory per process; cukup untuk self-host single-instance.
// Upgrade: Redis + sliding window bila multi-instance atau rate-limit keras.

const store = new Map<string, { count: number; resetAt: number }>()

export interface RateLimitResult {
  ok: boolean
  retryAfter: number // detik hingga reset
}

/**
 * Cek rate limit untuk key. Reset otomatis saat window lewat.
 * @param key identifier (mis. "login:1.2.3.4")
 * @param limit max request dalam window
 * @param windowMs window dalam ms
 */
export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now()
  const b = store.get(key)

  if (!b || now > b.resetAt) {
    store.set(key, { count: 1, resetAt: now + windowMs })
    return { ok: true, retryAfter: 0 }
  }

  if (b.count >= limit) {
    return { ok: false, retryAfter: Math.ceil((b.resetAt - now) / 1000) }
  }

  b.count += 1
  return { ok: true, retryAfter: 0 }
}

/**
 * Ambil IP klien dari header standar. Dipakai di Server Action (butuh `headers()` dari next/headers).
 * Harus dipanggil di dalam request scope (Server Action / route handler).
 */
export async function getClientIp(): Promise<string> {
  const { headers } = await import("next/headers")
  const h = await headers()
  const xff = h.get("x-forwarded-for")
  if (xff) return xff.split(",")[0].trim()
  const xri = h.get("x-real-ip")
  if (xri) return xri.trim()
  return "unknown"
}

/**
 * Hapus entry kedaluwarsa (cleanup oportunistik). Dipanggil saat map melebihi batas.
 */
export function cleanupExpired(): void {
  const now = Date.now()
  for (const [k, v] of store) {
    if (now > v.resetAt) store.delete(k)
  }
}

/** Ukuran store (debug/monitoring). */
export function storeSize(): number {
  return store.size
}
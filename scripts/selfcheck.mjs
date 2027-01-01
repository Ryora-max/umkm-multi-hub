// scripts/selfcheck.mjs
// Cek cepat tanpa framework: hash password, sesi bertanda tangan, dan deteksi magic bytes.
import assert from "node:assert/strict"
import { decodeSession, encodeSession, hashPassword, verifyPassword } from "../src/lib/auth.ts"
import { getStockStatus } from "../src/lib/product.ts"
import { detectImageKind } from "../src/lib/image-kind.ts"
import { rateLimit } from "../src/lib/rate-limit.ts"

const hash = hashPassword("rahasia123")
assert.ok(hash.startsWith("pbkdf2$"))
assert.equal(verifyPassword("rahasia123", hash), true)
assert.equal(verifyPassword("salah", hash), false)
assert.equal(verifyPassword("rahasia123", "bukan-format"), false)

const token = encodeSession({
  userId: "u1",
  storeId: "s1",
  role: "OWNER",
  exp: Math.floor(Date.now() / 1000) + 60,
})
assert.equal(decodeSession(token)?.userId, "u1")
assert.equal(decodeSession(token + "x"), null)
assert.equal(decodeSession(undefined), null)
assert.equal(
  decodeSession(encodeSession({ userId: "u1", storeId: "s1", role: "OWNER", exp: 1 })),
  null
)

assert.equal(detectImageKind(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0])), "jpg")
assert.equal(
  detectImageKind(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0])),
  "png"
)
assert.equal(
  detectImageKind(
    Buffer.concat([Buffer.from("RIFF"), Buffer.from([0, 0, 0, 0]), Buffer.from("WEBPVP8 ")])
  ),
  "webp"
)
assert.equal(detectImageKind(Buffer.from("bukan gambar")), null)

assert.equal(getStockStatus(10, "READY_STRICT").tone, "ready")
assert.equal(getStockStatus(3, "READY_STRICT").tone, "low")
assert.equal(getStockStatus(0, "READY_STRICT").tone, "out")
assert.equal(getStockStatus(0, "AUTO_PO").tone, "po")
assert.equal(getStockStatus(10, "FULL_PO").tone, "po")

// rate-limit: 5 limit, 60s window
for (let i = 0; i < 5; i++) {
  assert.equal(rateLimit("rl:test", 5, 60_000).ok, true)
}
assert.equal(rateLimit("rl:test", 5, 60_000).ok, false)
assert.ok(rateLimit("rl:test", 5, 60_000).retryAfter > 0)
// window expired simulation: directly manipulate map not possible; test new key
assert.equal(rateLimit("rl:test2", 1, 1).ok, true)
// (note: window expiry not testable without time mock; logic covered above)

console.log("selfcheck ok")

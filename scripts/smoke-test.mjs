// scripts/smoke-test.mjs
// Smoke test key routes against a running server (dev or prod).
// Usage: PORT=3000 node scripts/smoke-test.mjs  (defaults to 3002)

import assert from "node:assert/strict"

const PORT = process.env.PORT || 3002
const BASE = `http://localhost:${PORT}`

const routes = [
  { path: "/", expect: "UMKM Multi Hub by Ryora" },
  { path: "/etalase", expect: "Direktori Toko" },
  { path: "/toko/sinar-jaya", expect: "Sinar Jaya" },
  { path: "/login", expect: "Masuk" },
  { path: "/register", expect: "Daftar" },
  { path: "/daftar", expect: "Daftar" },
  { path: "/checkout?store=sinar-jaya", expect: "Checkout" },
  { path: "/cek-pesanan", expect: "Cari Pesanan" },
  { path: "/dashboard/pembeli/login", expect: "Masuk Pembeli" },
  { path: "/dashboard/pembeli/daftar", expect: "Daftar Pembeli" },
  { path: "/api/health", expect: '"db":"connected"' },
]

async function testRoute({ path, expect }) {
  const url = `${BASE}${path}`
  const res = await fetch(url, { redirect: "manual" })
  assert.equal(res.status, 200, `${path}: expected 200 got ${res.status}`)
  const html = await res.text()
  assert.ok(html.includes(expect), `${path}: missing "${expect}" in response`)
  console.log(`✓ ${path}`)
}

async function main() {
  console.log(`Smoke testing ${BASE}...`)
  for (const r of routes) {
    await testRoute(r)
  }
  console.log("All smoke tests passed")
}

main().catch((e) => {
  console.error("FAIL:", e.message)
  process.exit(1)
})
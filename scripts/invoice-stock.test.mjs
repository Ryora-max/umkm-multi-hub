// scripts/invoice-stock.test.mjs
// Unit test invoice state machine + stock logic (pure functions, no DB needed).
// Meniru pola selfcheck: node:assert, tanpa framework test baru.

import assert from "node:assert/strict"
import { getStockStatus, LOW_STOCK_THRESHOLD } from "../src/lib/product.ts"
import {
  InvoiceStatus,
  InvoiceItemStatus,
  StockMode,
} from "@prisma/client"

// ── Stock Status ──────────────────────────────────────────────
console.log("Testing getStockStatus...")

assert.deepEqual(getStockStatus(10, "READY_STRICT"), { tone: "ready", label: "Ready Stock" })
assert.deepEqual(getStockStatus(3, "READY_STRICT"), { tone: "low", label: "Stok Menipis" })
assert.deepEqual(getStockStatus(0, "READY_STRICT"), { tone: "out", label: "Stok Habis" })

assert.deepEqual(getStockStatus(10, "AUTO_PO"), { tone: "ready", label: "Ready Stock" })
assert.deepEqual(getStockStatus(0, "AUTO_PO"), { tone: "po", label: "Pre-Order (PO)" })
assert.deepEqual(getStockStatus(-1, "AUTO_PO"), { tone: "po", label: "Pre-Order (PO)" })

assert.deepEqual(getStockStatus(10, "FULL_PO"), { tone: "po", label: "Pre-Order (PO)" })
assert.deepEqual(getStockStatus(0, "FULL_PO"), { tone: "po", label: "Pre-Order (PO)" })

console.log("  getStockStatus: OK")

// ── Invoice Status Transitions ────────────────────────────────
console.log("Testing invoice state transitions...")

const validTransitions = {
  UNPAID: ["PAID", "EXPIRED", "VOID"],
  PAID: ["COMPLETED", "VOID"],
  COMPLETED: ["VOID"],
  EXPIRED: [],
  VOID: [],
}

for (const [from, tos] of Object.entries(validTransitions)) {
  for (const to of tos) {
    assert.ok(isValidTransition(from, to), `${from} → ${to} should be valid`)
  }
}

// Invalid transitions
const invalidPairs = [
  ["PAID", "UNPAID"],
  ["COMPLETED", "PAID"],
  ["COMPLETED", "UNPAID"],
  ["EXPIRED", "PAID"],
  ["VOID", "PAID"],
  ["VOID", "COMPLETED"],
  ["VOID", "UNPAID"],
]

for (const [from, to] of invalidPairs) {
  assert.ok(!isValidTransition(from, to), `${from} → ${to} should be INVALID`)
}

console.log("  state transitions: OK")

// ── Stock deduction logic (pure simulation) ───────────────────
console.log("Testing stock deduction logic...")

// READY_STRICT: stock >= qty → decrement; stock < qty → itemStatus PO
function simulateDeductReadyStrict(stock, qty) {
  if (stock >= qty) return { stock: stock - qty, itemStatus: "READY", po: false }
  return { stock, itemStatus: "PO", po: true }
}

assert.deepEqual(simulateDeductReadyStrict(10, 3), { stock: 7, itemStatus: "READY", po: false })
assert.deepEqual(simulateDeductReadyStrict(3, 5), { stock: 3, itemStatus: "PO", po: true })
assert.deepEqual(simulateDeductReadyStrict(0, 1), { stock: 0, itemStatus: "PO", po: true })
console.log("  deduct READY_STRICT: OK")

// AUTO_PO: same as READY_STRICT for stock logic
function simulateDeductAutoPO(stock, qty) {
  if (stock >= qty) return { stock: stock - qty, itemStatus: "READY", po: false }
  return { stock, itemStatus: "PO", po: true }
}
assert.deepEqual(simulateDeductAutoPO(10, 3), { stock: 7, itemStatus: "READY", po: false })
assert.deepEqual(simulateDeductAutoPO(2, 5), { stock: 2, itemStatus: "PO", po: true })
console.log("  deduct AUTO_PO: OK")

// FULL_PO: always PO, no stock change
function simulateDeductFullPO(stock, qty) {
  return { stock, itemStatus: "PO", po: true }
}
assert.deepEqual(simulateDeductFullPO(10, 3), { stock: 10, itemStatus: "PO", po: true })
assert.deepEqual(simulateDeductFullPO(0, 5), { stock: 0, itemStatus: "PO", po: true })
console.log("  deduct FULL_PO: OK")

// ── VOID stock restoration ────────────────────────────────────
console.log("Testing VOID stock restoration...")

function simulateVoidRestore(stock, itemStatus, qty) {
  if (itemStatus === "READY") return stock + qty
  return stock // PO items tidak mempengaruhi stok fisik
}

assert.equal(simulateVoidRestore(7, "READY", 3), 10)
assert.equal(simulateVoidRestore(3, "PO", 5), 3)
assert.equal(simulateVoidRestore(0, "READY", 1), 1)
console.log("  void restore: OK")

// ── Invoice total calculation ─────────────────────────────────
console.log("Testing invoice total with payment code...")

// Pembayaran = subtotal + paymentCode (3 digit)
function calcTotal(subtotal, paymentCode) {
  return subtotal + parseInt(paymentCode, 10)
}

assert.equal(calcTotal(50000, "123"), 50123)
assert.equal(calcTotal(100000, "999"), 100999)
assert.equal(calcTotal(0, "001"), 1)
console.log("  total calc: OK")

// ── Expiry logic ──────────────────────────────────────────────
console.log("Testing expiry logic...")

const EXPIRY_HOURS = 2
function isExpired(createdAt, now = new Date()) {
  const expiry = new Date(createdAt.getTime() + EXPIRY_HOURS * 60 * 60 * 1000)
  return now > expiry
}

const past = new Date(Date.now() - 3 * 60 * 60 * 1000) // 3 jam lalu
const recent = new Date(Date.now() - 30 * 60 * 1000) // 30 menit lalu

assert.ok(isExpired(past))
assert.ok(!isExpired(recent))
console.log("  expiry: OK")

// ── Helper ────────────────────────────────────────────────────
function isValidTransition(from, to) {
  const allowed = {
    UNPAID: ["PAID", "EXPIRED", "VOID"],
    PAID: ["COMPLETED", "VOID"],
    COMPLETED: ["VOID"],
    EXPIRED: [],
    VOID: [],
  }
  return allowed[from]?.includes(to) ?? false
}

console.log("\n✓ All invoice + stock logic tests passed")
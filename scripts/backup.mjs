// scripts/backup.mjs
// Backup SQLite DB + uploads ke arsip tar.gz bertimestamp.
// Usage: npm run backup   (BACKUP_DIR opsional, default ./backups)
//
// ponytail: menyalin file .db apa adanya (bukan SQLite .backup API) — cukup
// untuk UMKM; jalankan saat sepi. Upgrade ke `sqlite3 .backup` bila DB sibuk.

import fs from "node:fs/promises"
import path from "node:path"
import { execFile } from "node:child_process"
import { promisify } from "node:util"

const exec = promisify(execFile)

const BACKUP_DIR = path.resolve(process.env.BACKUP_DIR || "backups")
const STAMP = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)
const OUT = path.join(BACKUP_DIR, `umkm-backup-${STAMP}.tar.gz`)

const TARGETS = ["prisma/dev.db", "prisma/dev.db-wal", "prisma/dev.db-shm", "uploads"]

async function exists(p) {
  return fs.stat(p).then(() => true, () => false)
}

async function main() {
  const present = []
  for (const t of TARGETS) {
    if (await exists(t)) present.push(t)
  }
  if (!present.includes("prisma/dev.db")) {
    throw new Error("prisma/dev.db tidak ditemukan")
  }

  await fs.mkdir(BACKUP_DIR, { recursive: true })
  await exec("tar", ["-czf", OUT, ...present], { timeout: 180000 })

  const { size } = await fs.stat(OUT)
  console.log(`backup ok: ${OUT} (${size} bytes)`)
}

main().catch((e) => {
  console.error("backup gagal:", e.message)
  process.exit(1)
})
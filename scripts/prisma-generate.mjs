// scripts/prisma-generate.mjs
// Pilih schema Prisma sesuai target deployment sebelum Next build.
import { execFileSync } from "node:child_process"
import { fileURLToPath } from "node:url"

const databaseUrl = process.env.DATABASE_URL ?? ""
const provider = process.env.DATABASE_PROVIDER || (databaseUrl.startsWith("postgres") ? "postgresql" : "sqlite")
const schema = provider === "postgresql" ? "prisma/schema.postgres.prisma" : "prisma/schema.prisma"
const prismaCli = fileURLToPath(new URL("../node_modules/prisma/build/index.js", import.meta.url))

console.log(`Generating Prisma client for ${provider} using ${schema}`)
execFileSync(process.execPath, [prismaCli, "generate", "--schema", schema], { stdio: "inherit" })

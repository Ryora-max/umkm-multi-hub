# Repository Guide

## Stack & Toolchain Quirks
- **Next.js 16.5 (App Router, `src/`)**: `next.config.ts` enables `cacheComponents: true`, `partialPrefetching: true`, and `turbopack` CSS loading via `@tailwindcss/turbopack`. `src/app/layout.tsx` uses Next-generated global type `LayoutProps<"/">`, so `.next/types` must exist before typechecking.
- **shadcn/ui (`src/components/ui/`, `components.json`)**: Configured with style `base-nova` on `@base-ui/react` primitives (not `@radix-ui/*`—use Base UI `render` prop instead of `asChild`). `src/lib/utils.ts` re-exports `cn` from the `cn` package.
- **Prisma v6 (`prisma/schema.prisma`, `src/lib/prisma.ts`)**: Pinned to `@prisma/client@^6.19.3` / `prisma@^6.19.3` with `prisma-client-js` and SQLite (`DATABASE_URL="file:./dev.db"` in `.env`, stored at `prisma/dev.db`). Always import the singleton from `@/lib/prisma`; do not upgrade to Prisma v7+ without migrating to driver adapters and `prisma.config.ts`.
- **Repo config**: Keep `opencode.json` intact (`@vheins/opencode-9router@latest`).

## Commands
Run verification in order when routes or schemas change (no test runner is configured yet):
1. `npx prisma validate` / `npx prisma db push` — validate/sync SQLite schema (`prisma/migrations` is not used) and regenerate `@prisma/client`.
2. `npx next typegen` — generate `.next/types` (required on a clean workspace or after route/layout changes before `tsc`).
3. `npx tsc --noEmit` — TypeScript check.
4. `npm run lint` — ESLint (`eslint-config-next` core-web-vitals + typescript).
5. `npm run build` — production build.
- Other: `npm run dev` (dev server), `npx prisma studio` (inspect SQLite DB), `npm run seed` (demo data: `scripts/seed.mjs`, idempotent), `npm run selfcheck`.

## Architecture & Domain Invariants
- **3 pintu (bukan 1 dashboard)**: etalase anonim `/toko/[slug]` (tanpa login), admin `/dashboard/admin/*` (sesi penjual), pembeli `/dashboard/pembeli/*` (sesi pembeli). Fokus saat ini **1 user = 1 toko** — multi-store switcher pernah dicoba lalu di-revert.
- **Tenant isolation**: All store-owned models (`Product`, `StockAdjustment`, `Invoice`, `InvoiceItem`, `Expense`, `StockEntry`) include `storeId` (denormalized on `InvoiceItem` too); scope every query and mutation by `storeId`.
- **Sesi terpisah (cookie)**: penjual memakai `toko_session`, pembeli memakai `toko_buyer_session` (`src/lib/auth.ts`). PBKDF2 untuk password`; cookie HMAC diverifikasi ulang ke DB tiap akses. Register/login penjual redirect ke `/dashboard/admin`; pembeli redirect ke `/dashboard/pembeli`.
- **Store roles & HPP hiding**: A `Store` has one `ownerId` (`OWNER`) and at most one `managerId` (`MANAGER`). Enforce `Store.hideHppFromManager` (default `true`) in server queries/DTOs by stripping `costPrice`, `unitCost`, `totalLoss`, and net profit when the caller is `MANAGER`. `UserRole` juga punya `BUYER` (sesi pembeli, lintas toko) — `BUYER` tidak boleh mengakses rute admin.
- **Currency & snapshots**: Store all monetary fields (`costPrice`, `sellPrice`, `unitPrice`, `unitCost`, `totalLoss`, `subtotal`, `total`, `amount`) as IDR integers (`Int`). Preserve transaction-time snapshots (`StockAdjustment.unitCost`/`totalLoss`, `InvoiceItem.productName`/`unitCost`); `InvoiceItem` enforces `@@unique([invoiceId, productId, itemStatus])` so one product can split across `READY` and `PO` lines on the same invoice.
- **Invoice & bukti bayar**: alur `UNPAID → PAID → COMPLETED` (`paidAt`/`completedAt`), `EXPIRED` otomatis 2 jam (lazy-expire), `VOID`. `Invoice.paymentProofUrl` menyimpan bukti bayar (disajikan via `/api/uploads/payment-proof/[filename]`, tombol "Bukti" di admin); `Invoice.buyerUserId` mencatat pembeli terdaftar (relasi `User.invoices` / `BuyerInvoices`) untuk riwayat lintas toko di dashboard pembeli. Restok diaudit di `StockEntry`.

## Aturan Manajemen Model & Combo (9Router)
- **Sora-Sagi**: Coding inti, skema Prisma, API route, logika backend, dan perbaikan bug berat.
- **Sora-Sagi-Backup**: Cadangan setara jika Sora-Sagi terkena rate limit (429) atau kuota habis.
- **Sora-Sagi-Test**: Pengujian browser (playwright-cli), cek error build/TypeScript, dan revisi UI ringan.
- **Sora-Sagi-Docs**: Pembuatan atau pembaruan dokumentasi (AGENTS.md, README.md, laporan teknis).
- **Protokol ke User**: Sebelum pindah fase kerja (dari coding ke testing playwright-cli atau dokumentasi), saat mendeteksi error 429, atau saat context mencapai ~60%, ingatkan user untuk mengganti combo model yang sesuai dan menjalankan /compact.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

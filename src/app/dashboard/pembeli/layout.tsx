// Layout netral pembeli: halaman login/daftar tidak butuh header.
// Header + redirect sesi ada di route group (auth).
import type { ReactNode } from "react"

export default function PembeliRootLayout({ children }: { children: ReactNode }) {
  return <>{children}</>
}
"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { getOrderBadgeCounts } from "@/lib/order.actions"
import { Badge } from "@/components/ui/badge"

const POLL_MS = 30_000

export function OrderBadge({ storeId, initial }: { storeId: string; initial?: number }) {
  const [count, setCount] = useState(initial ?? 0)
  const prev = useRef(initial ?? 0)
  const router = useRouter()

  const poll = useCallback(async () => {
    try {
      const res = await getOrderBadgeCounts(storeId)
      if (res.totalPending !== prev.current) {
        prev.current = res.totalPending
        setCount(res.totalPending)
        router.refresh()
      }
    } catch {
      // diamkan — mencoba lagi pada polling berikutnya
    }
  }, [storeId, router])

  useEffect(() => {
    let alive = true
    const id = setInterval(() => alive && poll(), POLL_MS)
    // Tunda panggilan pertama ke tick berikutnya agar tidak setState sinkron di effect.
    const t = setTimeout(() => alive && poll(), 0)
    return () => {
      alive = false
      clearTimeout(t)
      clearInterval(id)
    }
  }, [poll])

  if (count <= 0) return null

  return (
    <Badge variant="destructive" aria-label={`${count} pesanan menunggu`}>
      {count > 9 ? "9+" : count}
    </Badge>
  )
}

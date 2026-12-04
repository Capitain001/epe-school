'use client'

import { useEffect, useState } from 'react'

export default function OfflineIndicator() {
  const [isOffline, setIsOffline] = useState(false)

  useEffect(() => {
    const updateConnectionStatus = () => setIsOffline(!navigator.onLine)

    updateConnectionStatus()
    window.addEventListener('online', updateConnectionStatus)
    window.addEventListener('offline', updateConnectionStatus)

    return () => {
      window.removeEventListener('online', updateConnectionStatus)
      window.removeEventListener('offline', updateConnectionStatus)
    }
  }, [])

  if (!isOffline) return null

  return (
    <span
      role="status"
      className="inline-flex items-center gap-1.5 text-xs font-medium text-destructive"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-4">
        <path
          d="m3 3 18 18M8.5 8.5a7.5 7.5 0 0 1 11 6.5m-15-1.5a7.5 7.5 0 0 1 1-3.75M2 8.5a11 11 0 0 1 17.8-3.3M12 20h.01"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="hidden sm:inline">Hors ligne</span>
    </span>
  )
}

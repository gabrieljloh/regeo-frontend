import { useEffect } from 'react'
import { syncPendingRecords } from '../services/sync'

export function useSync() {
  useEffect(() => {
    const handleOnline = () => syncPendingRecords()
    window.addEventListener('online', handleOnline)
    if (navigator.onLine) syncPendingRecords()
    return () => window.removeEventListener('online', handleOnline)
  }, [])
}

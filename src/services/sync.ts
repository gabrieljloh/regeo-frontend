import { db } from '../db/db'
import { api } from './api'

export async function syncPendingRecords() {
  const pending = await db.pendingRecords.where('status').anyOf(['pending', 'error']).toArray()
  if (!pending.length) return

  const records = pending.map((record) => ({
    latitude: record.latitude,
    longitude: record.longitude,
    type: record.type,
    diameterMm: record.diameterMm,
    material: record.material,
    observations: record.observations,
    address: record.address,
    accessCondition: record.accessCondition,
    openingStatus: record.openingStatus,
    turnsOpen: record.turnsOpen,
    localId: String(record.localId),
  }))

  try {
    const result = await api.syncBatch({ records })
    for (const record of pending) {
      const localIdStr = String(record.localId)
      if (result.created.includes(localIdStr) || result.skipped.includes(localIdStr)) {
        await db.pendingRecords.delete(record.localId!)
      } else {
        await db.pendingRecords.update(record.localId!, { status: 'error' })
      }
    }
  } catch {
    for (const record of pending) {
      await db.pendingRecords.update(record.localId!, { status: 'error' })
    }
  }
}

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
    const serverIdByLocalId = new Map<string, string>()
    for (const { localId, id } of [...result.created, ...result.skipped]) {
      serverIdByLocalId.set(localId, id)
    }

    for (const record of pending) {
      const serverId = serverIdByLocalId.get(String(record.localId))
      if (!serverId) {
        // Falhou na criação no backend — mantém local para nova tentativa
        await db.pendingRecords.update(record.localId!, { status: 'error' })
        continue
      }
      try {
        // Sobe cada foto e remove da fila local assim que confirmada, tornando
        // o reenvio idempotente: se cair no meio, o retry sobe só o que faltou.
        let remaining = record.photoBlobs ?? []
        for (let i = 0; i < (record.photoBlobs?.length ?? 0); i++) {
          await api.uploadPhoto(serverId, record.photoBlobs[i], i)
          remaining = remaining.slice(1)
          await db.pendingRecords.update(record.localId!, { photoBlobs: remaining })
        }
        await db.pendingRecords.delete(record.localId!)
      } catch {
        await db.pendingRecords.update(record.localId!, { status: 'error' })
      }
    }
  } catch {
    for (const record of pending) {
      await db.pendingRecords.update(record.localId!, { status: 'error' })
    }
  }
}

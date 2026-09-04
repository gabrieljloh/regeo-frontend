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

  let result
  try {
    result = await api.syncBatch({ records })
  } catch (err) {
    // Falha na chamada em lote (rede/backend) — mantém tudo para nova tentativa
    for (const record of pending) {
      await db.pendingRecords.update(record.localId!, { status: 'error' })
    }
    throw err
  }

  const serverIdByLocalId = new Map<string, string>()
  for (const { localId, id } of [...result.created, ...result.skipped]) {
    serverIdByLocalId.set(localId, id)
  }

  let firstError: unknown = null
  for (const record of pending) {
    const serverId = serverIdByLocalId.get(String(record.localId))
    if (!serverId) {
      // Backend não retornou o id do servidor para este localId
      await db.pendingRecords.update(record.localId!, { status: 'error' })
      firstError ??= new Error(`Registro localId=${record.localId} não retornou id do servidor (resposta do /sync/batch inesperada)`)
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
    } catch (err) {
      await db.pendingRecords.update(record.localId!, { status: 'error' })
      firstError ??= err
    }
  }

  if (firstError) throw firstError
}

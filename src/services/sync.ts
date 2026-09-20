import { db } from '../db/db'
import { api } from './api'

export async function syncPendingRecords() {
  const pending = await db.pendingRecords.where('status').anyOf(['pending', 'error']).toArray()
  if (!pending.length) return

  // Chave de idempotência enviada ao backend: UUID global quando existir,
  // com fallback para o contador local (registros antigos sem uuid).
  const syncKey = (record: (typeof pending)[number]) => record.uuid ?? String(record.localId)

  const records = pending.map((record) => ({
    latitude: record.latitude,
    longitude: record.longitude,
    type: record.type,
    diameterMm: record.diameterMm,
    material: record.material,
    observations: record.observations,
    address: record.address,
    bairro: record.bairro,
    accessCondition: record.accessCondition,
    openingStatus: record.openingStatus,
    turnsOpen: record.turnsOpen,
    actsAsDischarge: record.actsAsDischarge,
    localId: syncKey(record),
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
    const serverId = serverIdByLocalId.get(syncKey(record))
    if (!serverId) {
      // Backend não retornou o id do servidor para esta chave
      await db.pendingRecords.update(record.localId!, { status: 'error' })
      firstError ??= new Error(`Registro ${syncKey(record)} não retornou id do servidor (resposta do /sync/batch inesperada)`)
      continue
    }
    try {
      // Reconstrói o Blob a partir do ArrayBuffer persistido e sobe cada foto,
      // removendo da fila local assim que confirmada (reenvio idempotente).
      const photos = record.photoData ?? []
      let remaining = photos
      for (let i = 0; i < photos.length; i++) {
        const blob = new Blob([photos[i].buffer], { type: photos[i].type })
        await api.uploadPhoto(serverId, blob, i)
        remaining = remaining.slice(1)
        await db.pendingRecords.update(record.localId!, { photoData: remaining })
      }
      await db.pendingRecords.delete(record.localId!)
    } catch (err) {
      await db.pendingRecords.update(record.localId!, { status: 'error' })
      firstError ??= err
    }
  }

  if (firstError) throw firstError
}

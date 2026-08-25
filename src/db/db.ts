import Dexie, { type EntityTable } from 'dexie'
import type { PendingRecord } from '../types'

const db = new Dexie('water-records-db') as Dexie & {
  pendingRecords: EntityTable<PendingRecord, 'localId'>
}

db.version(1).stores({
  pendingRecords: '++localId, status, createdAt',
})

export { db }

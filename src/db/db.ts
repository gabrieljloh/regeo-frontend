import Dexie, { type EntityTable } from 'dexie'
import type { PendingRecord, RecordDraft } from '../types'

const db = new Dexie('water-records-db') as Dexie & {
  pendingRecords: EntityTable<PendingRecord, 'localId'>
  drafts: EntityTable<RecordDraft, 'key'>
}

db.version(1).stores({
  pendingRecords: '++localId, status, createdAt',
})

// v2: rascunho do cadastro em andamento (sobrevive à WebView ser morta em campo).
db.version(2).stores({
  pendingRecords: '++localId, status, createdAt',
  drafts: 'key, updatedAt',
})

export { db }

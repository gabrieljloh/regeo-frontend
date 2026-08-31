export type RecordStatus = 'pending' | 'synced' | 'error'
export type UserRole = 'admin' | 'technician'

export type ValveType = 'gate' | 'butterfly' | 'ball' | 'check' | 'other'
export type PipeMaterial = 'pvc' | 'ferro_fundido' | 'amianto' | 'pead' | 'other'
export type AccessCondition = 'accessible' | 'obstructed'
export type OpeningStatus = 'fully_open' | 'fully_closed' | 'partially_open'

export type HistoryAction = 'created' | 'updated' | 'photo_added' | 'photo_removed'

export interface EditEntry {
  authorId: string
  authorName: string
  editedAt: string
  action: HistoryAction
}

export interface WaterRecord {
  id: string
  latitude: number
  longitude: number
  photos: string[]
  type: ValveType
  diameterMm: number
  material: PipeMaterial
  observations?: string
  address?: string
  accessCondition?: AccessCondition
  openingStatus?: OpeningStatus
  turnsOpen?: number
  status: RecordStatus
  createdAt: string
  updatedAt: string
  authorId: string
  authorName: string
  editHistory: EditEntry[]
  distance_meters?: number
}

export interface PendingRecord extends Omit<WaterRecord, 'id'> {
  localId?: number
  photoBlobs: Blob[]
}

export type RecordStatus = 'pending' | 'synced' | 'error'
export type UserRole = 'admin' | 'technician'

export type ValveType = 'gate' | 'butterfly' | 'ball' | 'check' | 'other'
export type PipeMaterial = 'pvc' | 'pvc_defofo' | 'pvc_pba' | 'ferro_fundido' | 'amianto' | 'pead'
export type AccessCondition = 'accessible' | 'obstructed'
export type OpeningStatus = 'fully_open' | 'fully_closed' | 'partially_open'

export type HistoryAction = 'created' | 'updated' | 'photo_added' | 'photo_removed'

export interface EditEntry {
  authorId: string
  authorName: string
  authorMatricula?: string | null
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
  bairro?: string
  accessCondition?: AccessCondition
  openingStatus?: OpeningStatus
  turnsOpen?: number
  // Quando totalmente fechada: true = atua como descarga da rede; false/undefined
  // = fechada por manutenção. Base para o selo DES vs FEC.
  actsAsDischarge?: boolean
  status: RecordStatus
  createdAt: string
  updatedAt: string
  authorId: string
  authorName: string
  authorMatricula?: string | null
  editHistory: EditEntry[]
  distance_meters?: number
}

// Rascunho de um cadastro em andamento (tela Adicionar). Persistido no
// IndexedDB para sobreviver à WebView sendo morta pelo sistema ao abrir a
// câmera nativa em aparelhos com pouca RAM. Fotos vão como ArrayBuffer
// (confiável no WebKit/iOS, ao contrário de Blob).
export interface RecordDraft {
  key: string
  type: ValveType
  diameterMm: string
  material: PipeMaterial
  observations: string
  address: string
  bairro: string
  accessCondition: AccessCondition | ''
  openingStatus: OpeningStatus | ''
  turnsOpen: number | ''
  actsAsDischarge: boolean
  photoData: { buffer: ArrayBuffer; type: string }[]
  updatedAt: number
}

export interface PendingRecord extends Omit<WaterRecord, 'id'> {
  localId?: number
  // Chave de sincronização globalmente única (idempotência no backend).
  // Evita colisão do contador local entre dispositivos/resets do IndexedDB.
  uuid?: string
  // Blob só existe em memória (fluxo admin/imediato). NÃO é persistido no
  // IndexedDB porque o WebKit (iOS) corrompe Blobs guardados em IDB.
  photoBlobs: Blob[]
  // Bytes da foto para persistência offline — ArrayBuffer é confiável no iOS.
  photoData?: { buffer: ArrayBuffer; type: string }[]
}

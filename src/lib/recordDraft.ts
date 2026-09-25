import { db } from '../db/db'
import type { RecordDraft } from '../types'

// Rascunhos mais antigos que isto são ignorados/descartados, para não pré-preencher
// um novo cadastro com dados esquecidos de dias atrás.
const MAX_AGE_MS = 24 * 60 * 60 * 1000

export async function loadDraft(key: string): Promise<RecordDraft | undefined> {
  try {
    const draft = await db.drafts.get(key)
    if (!draft) return undefined
    if (Date.now() - draft.updatedAt > MAX_AGE_MS) {
      await clearDraft(key)
      return undefined
    }
    return draft
  } catch {
    return undefined
  }
}

export async function saveDraft(draft: RecordDraft): Promise<void> {
  try {
    await db.drafts.put(draft)
  } catch {
    // Cota cheia / IDB indisponível: segue sem rascunho (não bloqueia o cadastro).
  }
}

export async function clearDraft(key: string): Promise<void> {
  try {
    await db.drafts.delete(key)
  } catch {
    /* ignora */
  }
}

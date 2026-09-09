import { useEffect, useState } from 'react'
import { X } from 'lucide-react'

export function PhotoPreview({ blob, index, onRemove, disabled }: {
  blob: Blob; index: number; onRemove: () => void; disabled: boolean
}) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    const next = URL.createObjectURL(blob)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [blob])
  return (
    <div className="relative aspect-square overflow-hidden rounded-xl border border-border bg-muted">
      {url && <img src={url} alt={`Foto selecionada ${index + 1}`} className="size-full object-cover" />}
      <button type="button" disabled={disabled} onClick={onRemove} aria-label={`Remover foto ${index + 1}`}
        className="absolute right-1 top-1 flex size-11 items-center justify-center rounded-full bg-white/95 text-foreground shadow-sm hover:bg-white focus-visible:outline-2 focus-visible:outline-primary">
        <X className="size-4" />
      </button>
      <span className="absolute bottom-2 left-2 rounded bg-black/60 px-2 py-0.5 text-xs text-white">{index + 1}</span>
    </div>
  )
}

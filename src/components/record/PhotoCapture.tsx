import type { ChangeEvent } from 'react'
import { Camera, Images } from 'lucide-react'

interface PhotoCaptureProps {
  onCapture: (blob: Blob) => void
}

const labelClass =
  'inline-flex cursor-pointer items-center gap-2 rounded-lg border border-primary/40 bg-primary/5 px-4 py-2 text-sm font-semibold text-primary transition-colors hover:bg-primary/10'

export function PhotoCapture({ onCapture }: PhotoCaptureProps) {
  function handleFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = e.target.files
    if (files) {
      for (const file of Array.from(files)) onCapture(file)
    }
    // Limpa o valor para permitir capturar/selecionar o mesmo arquivo novamente
    e.target.value = ''
  }

  return (
    <div className="flex gap-2">
      {/* capture="environment" abre a câmera nativa (traseira) direto no celular.
          Funciona no PWA standalone do iOS, onde getUserMedia é bloqueado. */}
      <label className={labelClass}>
        <Camera className="size-4" /> Câmera
        <input
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleFiles}
        />
      </label>
      <label className={labelClass}>
        <Images className="size-4" /> Galeria
        <input
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={handleFiles}
        />
      </label>
    </div>
  )
}

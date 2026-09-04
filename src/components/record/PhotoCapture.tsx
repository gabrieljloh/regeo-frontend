import type { ChangeEvent, CSSProperties } from 'react'

interface PhotoCaptureProps {
  onCapture: (blob: Blob) => void
}

const buttonStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '0.4rem',
  padding: '0.55rem 0.95rem',
  borderRadius: 8,
  border: '1px solid #1976d2',
  background: '#e3f2fd',
  color: '#0d47a1',
  fontWeight: 600,
  fontSize: '0.85rem',
  cursor: 'pointer',
}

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
    <div style={{ display: 'flex', gap: '0.5rem' }}>
      {/* capture="environment" abre a câmera nativa (traseira) direto no celular.
          Funciona no PWA standalone do iOS, onde getUserMedia é bloqueado. */}
      <label style={buttonStyle}>
        📷 Câmera
        <input
          type="file"
          accept="image/*"
          capture="environment"
          style={{ display: 'none' }}
          onChange={handleFiles}
        />
      </label>
      <label style={buttonStyle}>
        🖼️ Galeria
        <input
          type="file"
          accept="image/*"
          multiple
          style={{ display: 'none' }}
          onChange={handleFiles}
        />
      </label>
    </div>
  )
}

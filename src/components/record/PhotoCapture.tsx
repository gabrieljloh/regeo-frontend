import { useRef, useState } from 'react'
import { useCamera } from '../../hooks/useCamera'

interface PhotoCaptureProps {
  onCapture: (blob: Blob) => void
}

export function PhotoCapture({ onCapture }: PhotoCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [active, setActive] = useState(false)
  const { startCamera, capturePhoto, stopCamera } = useCamera()

  async function handleOpen() {
    setActive(true)
    await startCamera(videoRef.current!)
  }

  async function handleCapture() {
    const blob = await capturePhoto(videoRef.current!)
    onCapture(blob)
    stopCamera()
    setActive(false)
  }

  function handleCancel() {
    stopCamera()
    setActive(false)
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) onCapture(file)
  }

  return (
    <div>
      {!active && (
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button type="button" onClick={handleOpen}>Câmera</button>
          <label style={{ cursor: 'pointer' }}>
            Galeria
            <input
              type="file"
              accept="image/*"
              multiple
              style={{ display: 'none' }}
              onChange={handleFileChange}
            />
          </label>
        </div>
      )}
      {active && (
        <div>
          <video ref={videoRef} playsInline muted style={{ width: '100%', borderRadius: 8 }} />
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
            <button type="button" onClick={handleCapture}>Fotografar</button>
            <button type="button" onClick={handleCancel}>Cancelar</button>
          </div>
        </div>
      )}
    </div>
  )
}

import { useRef, useCallback } from 'react'

export function useCamera() {
  const streamRef = useRef<MediaStream | null>(null)

  const startCamera = useCallback(async (videoEl: HTMLVideoElement) => {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment' },
      audio: false,
    })
    streamRef.current = stream
    videoEl.srcObject = stream
    await videoEl.play()
  }, [])

  const capturePhoto = useCallback((videoEl: HTMLVideoElement): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas')
      canvas.width = videoEl.videoWidth
      canvas.height = videoEl.videoHeight
      canvas.getContext('2d')!.drawImage(videoEl, 0, 0)
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Falha ao capturar foto'))),
        'image/jpeg',
        0.85
      )
    })
  }, [])

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
  }, [])

  return { startCamera, capturePhoto, stopCamera }
}

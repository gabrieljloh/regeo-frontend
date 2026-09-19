import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './maplibre-setup' // configura o worker do maplibre — deve vir antes de qualquer mapa
import './index.css'
import App from './App.tsx'
import { setupPWA } from './pwa'

setupPWA()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

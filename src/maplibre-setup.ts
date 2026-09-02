import { setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'

// O maplibre-gl v6 carrega seu Web Worker via `new URL('./maplibre-gl-worker.mjs', import.meta.url)`
// com o nome do arquivo montado dinamicamente. O Vite/Rolldown não consegue detectar esse import
// estaticamente, então NÃO emite o worker no build de produção — o que causa 404 no worker e,
// como é ele que processa os tiles vetoriais, o mapa fica em branco (sem nenhum tile).
//
// Aqui emitimos o worker como asset próprio (`?worker&url` faz o Vite empacotá-lo com suas
// dependências e devolver a URL final) e apontamos o maplibre para ele. Deve rodar UMA vez,
// antes de qualquer mapa ser criado.
setWorkerUrl(workerUrl)

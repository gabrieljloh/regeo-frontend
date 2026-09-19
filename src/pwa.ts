import { registerSW } from 'virtual:pwa-register'
import { toast } from 'sonner'

// De quanto em quanto tempo um app aberto/residente checa por nova versão.
// Sem isso, o PWA só verifica atualização ao ser reaberto, e um técnico que
// mantém o app aberto o dia todo ficaria preso numa versão antiga.
const UPDATE_CHECK_MS = 30 * 60 * 1000 // 30 min

export function setupPWA() {
  const updateSW = registerSW({
    onNeedRefresh() {
      // Uma nova versão foi baixada e está aguardando. Não recarregamos sozinhos:
      // avisamos e deixamos o técnico decidir a hora (evita perder um cadastro
      // em andamento). updateSW(true) ativa o SW novo e recarrega a página.
      toast('Nova versão disponível', {
        description: 'Atualize para carregar as melhorias mais recentes.',
        duration: Infinity,
        action: {
          label: 'Atualizar',
          onClick: () => updateSW(true),
        },
      })
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return
      setInterval(() => {
        // Só checa online, para não gerar erro de rede à toa em campo sem sinal.
        if (navigator.onLine) registration.update()
      }, UPDATE_CHECK_MS)
    },
  })
}

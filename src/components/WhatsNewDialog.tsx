import { useEffect, useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from './ui/dialog'
import { Button } from './ui/button'
import { valveStateConfig } from '../lib/recordFilters'

// Bump este valor a cada nova nota de versão a exibir. O pop-up aparece uma
// única vez por usuário quando a versão vista (localStorage) difere desta —
// funciona independentemente de como o SW atualizou (toast "Atualizar" ou
// reabertura), pois compara com a versão embutida no bundle carregado.
const WHATS_NEW_VERSION = 'pin-colors-2026-09'
const STORAGE_KEY = 'regeo:whatsNewSeen'

// Cores idênticas às dos pins do mapa (fonte única: valveStateConfig).
const PIN_ITEMS = [
  { color: valveStateConfig.open.color, text: 'Pins azuis: registros totalmente abertos.' },
  { color: valveStateConfig.closed.color, text: 'Pins vermelhos: registros totalmente fechados (descargas ou fechados para manutenção).' },
  { color: valveStateConfig.partial.color, text: 'Pins verdes: registros parcialmente abertos.' },
]

export function WhatsNewDialog() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    try {
      if (localStorage.getItem(STORAGE_KEY) !== WHATS_NEW_VERSION) setOpen(true)
    } catch {
      // localStorage indisponível (ex.: modo privado): não bloqueia o app.
    }
  }, [])

  function dismiss() {
    try {
      localStorage.setItem(STORAGE_KEY, WHATS_NEW_VERSION)
    } catch {
      // ignore
    }
    setOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) dismiss() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Novidades desta versão</DialogTitle>
          <DialogDescription>
            As cores dos pins do mapa agora indicam a situação da válvula:
          </DialogDescription>
        </DialogHeader>
        <ul className="flex flex-col gap-3">
          {PIN_ITEMS.map((item) => (
            <li key={item.color} className="flex items-start gap-3 text-sm">
              <span
                aria-hidden
                className="mt-0.5 size-4 shrink-0 rounded-full border border-black/10"
                style={{ backgroundColor: item.color }}
              />
              <span>{item.text}</span>
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button onClick={dismiss}>Entendi</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

# Relatório — Revisão de Estilo + Auditoria de Compatibilidade Android

**Data:** 2026-09-05
**Escopo:** frontend (PWA React + Vite + Tailwind v4 + shadcn/ui). Sem alterações no backend/banco.
**Método:** auditoria de código (sem aparelho físico).

---

## 1. Auditoria Android — resultado geral

Boa parte das melhorias feitas "focadas em iOS" é **segura no Android** (Chrome/WebView). Confirmado por leitura de código:

| Item | Origem (iOS) | Situação no Android |
|---|---|---|
| `capture="environment"` (PhotoCapture) | Contornar bloqueio de `getUserMedia` no PWA standalone do iOS | ✅ Abre a câmera traseira normalmente no Chrome/WebView |
| Foto como `ArrayBuffer` no IndexedDB (AddRecordPage) | `Blob` no IndexedDB corrompe no WebKit | ✅ Inofensivo — `ArrayBuffer` funciona igual; nenhum problema |
| Gestos de toque do PhotoLightbox (`touchstart/move` `passive:false`, `touch-action:none`) | Pinça/zoom/swipe | ✅ APIs padrão de Touch Events, suportadas |
| `-webkit-font-smoothing: antialiased` (index.css) | Suavização no WebKit | ✅ Ignorado no Android, sem quebra |
| `theme-color`, `apple-touch-icon`, manifest PWA | — | ✅ `theme-color` também colore a barra do Chrome Android |

---

## 2. Problemas encontrados e corrigidos

### 2.1 `100vh` cortando a barra de navegação inferior — **CORRIGIDO**
`.layout { height: 100vh }` em `App.module.css`. No Chrome mobile (app aberto na aba, antes de instalar como PWA), `100vh` inclui a área da barra de endereço dinâmica, empurrando a **BottomNav para fora da área visível**.
- **Fix:** `height: 100dvh` com fallback `100vh` para navegadores antigos.
- Também aplicado em `min-h-screen`/`h-screen` → `min-h-dvh`/`h-dvh` (Login, Lista, Relatórios, Usuários, tela de carregamento), pela mesma razão.

### 2.2 Emoji 📍 no botão "Minha localização" — **CORRIGIDO**
No `MapView`, o botão de recentralizar usava o emoji `📍`, que renderiza de forma diferente conforme a fonte de emoji do dispositivo (Android varia por fabricante/versão) e destoa da iconografia `lucide-react` do resto do app.
- **Fix:** ícone `LocateFixed` do lucide, na cor da marca (`#1976d2`).

---

## 3. Recomendações NÃO aplicadas (exigem teste em aparelho)

### 3.1 `env(safe-area-inset-*)` está inativo (dead code)
`PhotoLightbox` usa `calc(env(safe-area-inset-top/bottom) + Npx)`, mas o `index.html` **não** tem `viewport-fit=cover` no meta viewport — sem isso os insets sempre resolvem `0`.
- **Hoje não quebra:** por padrão (sem `viewport-fit=cover`), o WebView/Chrome já mantém o conteúdo dentro das barras do sistema (status bar / barra de gestos), tanto no Android quanto no iOS. O `+Npx` de fallback cobre o caso.
- **Se quiser visual edge-to-edge** (conteúdo sob as barras, mais imersivo): adicionar `viewport-fit=cover` **e** aplicar `env(safe-area-inset-top)` em todos os cabeçalhos azuis e `env(safe-area-inset-bottom)` na BottomNav. É uma mudança ampla que precisa ser validada em aparelho com notch/barra de gestos — deixada de fora por segurança.

### 3.2 Ícones em emoji nos Relatórios
`ReportsPage` usa emojis (📋 ✅ ⏳ ⚠️ / ✓ ✕) nos cards de resumo e badges de status. Renderização inconsistente entre dispositivos, mas são decorativos e coerentes dentro da tela. Trocar por ícones lucide é polimento de baixa prioridade.

### 3.3 Cabeçalho azul duplicado
Lista, Relatórios e Usuários repetem quase o mesmo bloco de cabeçalho azul inline (o `PageHeader` existente é voltado a telas com botão "voltar"). Extrair um componente de cabeçalho de aba reduziria duplicação — refator opcional, sem impacto visual.

---

## 4. Verificação
- `npm run build` (tsc -b + vite build): **OK**, sem erros de tipo.

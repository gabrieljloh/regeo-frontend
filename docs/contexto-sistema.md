# ReGeo — Contexto Completo do Sistema

> Snapshot fiel do sistema, escrito a partir da leitura do código real
> (atualizado em 2026-10-18). Serve de base para estruturar o artigo/PFC. Onde algo
> é **planejado mas não implementado**, está marcado como PENDENTE.
>
> As entregas recentes (fotos, paginação, resiliência offline, dossiês e o fix do
> "Ver no mapa") já estão **mescladas no `master`** — ver seção 14. A única frente
> ainda não mesclada é o mapa base offline (PMTiles), **parqueada** (seção 8.4).

---

## 1. Visão geral e objetivo

ReGeo é um **PWA interno** para técnicos de campo de uma empresa de saneamento
**cadastrarem registros da rede de água (válvulas de rua)**, anexando **fotos** e
**localização GPS**, e **mapeando** todos os registros da cidade. Funciona em
desktop e mobile, com **uso offline em campo** (rede instável é a regra, não a
exceção). Consome uma API REST de backend (repositório separado).

- **Frontend:** PWA React (este repositório).
- **Backend:** API NestJS (repositório separado, `ReGeo-api`).
- **Em produção**, usado por pessoal da companhia (frontend na Vercel, backend no
  Render, banco/auth/storage no Supabase).

---

## 2. Stack tecnológica

| Camada | Tecnologia |
|---|---|
| Framework | React 19 + Vite + TypeScript |
| PWA | `vite-plugin-pwa` (service worker + manifest), modo `prompt` |
| Mapa | MapLibre GL JS 6 (+ estilo OpenFreeMap "liberty") |
| Estilização | Tailwind CSS v4 + shadcn/ui (style "new-york") |
| Offline local | IndexedDB via Dexie.js 4 |
| Toasts | sonner |
| Geocodificação | Nominatim (OpenStreetMap), reverse geocode |
| Auth | Supabase Auth (JWT Bearer) — `@supabase/supabase-js` 2.11 |
| Backend | NestJS 10 + TypeORM 0.3 |
| Banco | PostgreSQL + PostGIS (Supabase) |
| Storage de fotos | Supabase Storage (bucket `record-photos`, público) |
| Testes E2E | Playwright (projetos chromium + mobile Pixel 5) |
| Lint | oxlint |

---

## 3. Papéis de usuário

Dois papéis (`UserRole = 'admin' | 'technician'`), guardados na tabela
`public.profiles(id, role)` do Supabase. O padrão de novo cadastro é `technician`;
promoção a `admin` é **manual** via dashboard do Supabase.

| | Técnico (`technician`) | Administrador (`admin`) |
|---|---|---|
| Uso típico | Mobile, em campo, offline | Desktop/escritório (mas agora também offline) |
| Registros carregados | `getNearbyRecords(lat,lng,raio)` | `getAllRecords()` (tudo) |
| Como adiciona registro | Botão flutuante "+" → GPS | Clica num ponto do mapa → confirma |
| Coordenada do registro | GPS do aparelho | Ponto escolhido no mapa |
| Slot central da nav | "+" (FAB destacado) | "Usuários" (gestão) |
| Gestão de usuários | Não | Sim (`/admin/users`) |
| Pendentes locais no mapa/lista | Sim | Sim (após unificação offline) |

> **Mudança recente (2026-10-18):** o cadastro do admin deixou de ser *online-only*
> e passou a usar a mesma fila offline do técnico (seção 8).

---

## 4. Arquitetura do frontend

### 4.1 Estrutura de pastas

```
src/
  contexts/AuthContext.tsx     — sessão + role via useAuth(); resiliente a offline
  services/
    api.ts                     — chamadas REST ao backend (base VITE_API_URL /api/v1)
    supabase.ts                — cliente Supabase + readStoredSession() (fallback offline)
    sync.ts                    — syncPendingRecords(): envia pending+error em lote e sobe fotos
    geocoding.ts               — reverseGeocode() via Nominatim (timeout 5s, falha → vazio)
    pdf.ts                     — exportação PDF (jsPDF via import dinâmico)
  hooks/
    useGeolocation.ts          — GPS; re-arma watch ao voltar ao foreground (mobile)
    useOnline.ts               — navigator.onLine + eventos online/offline
    useSync.ts                 — dispara sync no mount e no evento 'online'
    useRecordCollection.ts     — SWR: cache localStorage + liveQuery dos pendentes
  db/db.ts                     — Dexie: tabelas pendingRecords (v1) e drafts (v2)
  lib/
    recordFilters.ts           — valveStateOf, bairroOf, groupByBairro, matchesFilters
    imageCompression.ts        — compressão + orientação EXIF (from-image) das fotos
    recordDraft.ts             — load/save/clear do rascunho (IndexedDB)
  pages/
    MapPage · AddRecordPage · RecordListPage · RecordDetailPage · EditRecordPage
    ReportsPage · ProfilePage · AdminUsersPage · LoginPage · SignupPage
  components/
    map/MapView.tsx            — MapLibre; pins em camada WebGL; onMapClick (admin)
    map/MiniMap.tsx            — mini-mapa estático (confirmação de ponto / detalhes)
    navigation/BottomNav.tsx   — nav inferior condicional por papel
    record/RecordForm.tsx      — formulário reutilizável (campos + fotos + rascunho)
    record/PhotoCapture.tsx    — captura/galeria + compressão + timeout de segurança
    record/PhotoPreview.tsx    — miniatura do blob
    record/Pager.tsx           — paginação reutilizável (10/página)
    record/RecordFilters.tsx · CollectionState.tsx · WhatsNewDialog.tsx
```

### 4.2 Roteamento e proteção (`App.tsx`)

- `/login` e `/signup`: públicos, com `RedirectIfAuth` (se logado, vai para `/`).
- `/*`: dentro de `RequireAuth` → `AppLayout`.
- `RequireAuth`: `loading` → tela de carregamento; sem `session` → `/login`.
- `RequireAdmin`: protege `/admin/users` (não-admin → `/`).
- **MapPage fica sempre montado** (estado do mapa persiste entre navegações); as
  outras rotas renderizam sobre ele com fundo opaco.
- Rotas: `/` (mapa), `/add?lat&lng`, `/list`, `/records/:id`, `/records/:id/edit`,
  `/reports`, `/profile`, `/admin/users`.

### 4.3 Navegação inferior (BottomNav)

`Mapa · Lista · [ "+" (técnico) | "Usuários" (admin) ] · Relatórios · Perfil`.
O "+" é um FAB destacado; **só o técnico tem o "+"**. O admin adiciona pelo mapa.

---

## 5. Modelo de dados

### 5.1 Tipos do frontend (`src/types/index.ts`)

- `UserRole = 'admin' | 'technician'`
- `RecordStatus = 'pending' | 'synced' | 'error'`
- `ValveType = 'gate' | 'butterfly' | 'ball' | 'check' | 'other'`
- `PipeMaterial = 'pvc' | 'pvc_defofo' | 'pvc_pba' | 'ferro_fundido' | 'amianto' | 'pead'`
- `AccessCondition = 'accessible' | 'obstructed'`
- `OpeningStatus = 'fully_open' | 'fully_closed' | 'partially_open'`
- `WaterRecord`: id, latitude, longitude, photos[], type, diameterMm, material,
  observations?, address?, bairro?, accessCondition?, openingStatus?, turnsOpen?,
  **actsAsDischarge?** (descarga vs manutenção quando fechada), status, createdAt,
  updatedAt, authorId, authorName, authorMatricula?, editHistory[], distance_meters?
- `PendingRecord extends Omit<WaterRecord,'id'>`: + localId?, **uuid?** (idempotência
  de sync), photoBlobs (só em memória), **photoData?** (`{buffer:ArrayBuffer,type}[]`,
  persistido no IDB porque Blob corrompe no WebKit/iOS).
- `RecordDraft`: rascunho do cadastro em andamento (campos + photoData como
  ArrayBuffer), chaveado por usuário; expira em 24h.

### 5.2 IndexedDB (Dexie, `src/db/db.ts`)

Banco `water-records-db`:
- v1: `pendingRecords: ++localId, status, createdAt`
- v2: + `drafts: key, updatedAt`

### 5.3 Backend (repositório separado, resumo)

NestJS, prefixo global `/api/v1`, `SupabaseAuthGuard` global (valida JWT via
`supabase.auth.getUser`). Entidades TypeORM: `users` (id, name, email, matricula
única, active), `records` (location geography/PostGIS, diameter_mm, type, material,
observations, bairro, opening_status, acts_as_discharge, access_condition,
turns_open, local_id, author_id, timestamps), `photos` (record_id, storage_path,
public_url, order), `history` (audit). Endpoints: `POST/GET/PUT/DELETE /records`,
`GET /records/nearby`, `GET /records/all` (admin), fotos, histórico,
`POST /sync/batch` (idempotente via `localId`/uuid), `/admin/users`, `/auth/*`,
`GET /health` (público, keep-alive).

---

## 6. Fluxos de usuário

### 6.1 Autenticação

- **Login** (`/login`): email+senha via Supabase Auth. Link "Criar conta" → `/signup`.
- **Auto-cadastro** (`/signup`, público): Nome, e-mail, **matrícula** (única, só
  dígitos), senha. Cria técnico **já ativo**, sem confirmação de e-mail.
- **AuthContext**: no boot, `getSession()`; resolve o `role` da tabela `profiles`.
  **Resiliente a offline** (seção 8): recupera sessão do localStorage, cacheia o
  role e ignora logout "fantasma" quando sem rede.

### 6.2 Técnico — consultar o mapa (tela inicial)

Mapa em tela cheia (MapLibre). Ponto da posição do usuário; pins dos registros
próximos (raio ajustável por slider, 1–20 km, padrão 5 km, com debounce). Toque no
pin → bottom sheet com miniatura, situação, distância e ações ("Ver detalhes",
"Como chegar" via Google Maps). Busca por endereço/autor nos registros carregados.
Pins desenhados em **camada WebGL** (não marcadores DOM) por desempenho.

### 6.3 Técnico — adicionar registro

1. FAB "+" → `/add`.
2. GPS obtém a localização (`useGeolocation`); reverse geocode preenche
   endereço/bairro (editáveis; falha de rede não bloqueia — campos ficam vazios).
3. `RecordForm`: fotos (câmera/galeria, comprimidas), tipo, diâmetro nominal,
   material, condição de acesso, **posição da válvula** e, se fechada, "atua como
   descarga?"; observações.
4. Salvar → grava em **IndexedDB** (`status: 'pending'`, `uuid` único, fotos como
   ArrayBuffer). Rascunho é limpo.
5. Se **online**, chama `syncPendingRecords()` na hora; se **offline**, fica salvo e
   sobe quando a conexão voltar.
6. **Rascunho persistente:** enquanto preenche, o formulário salva o cadastro em
   andamento no IDB (debounced) e restaura ao reabrir — protege contra a WebView ser
   morta ao abrir a câmera em Android com pouca RAM.

### 6.4 Admin — adicionar registro

1. No mapa, **clica num ponto** (só admin tem `onMapClick`).
2. Diálogo "Cadastrar neste ponto?" com mini-mapa e coordenadas → "Confirmar
   localização" → `/add?lat&lng`.
3. `RecordForm` (coordenada do ponto escolhido, não do GPS).
4. Salvar → **mesmo fluxo offline do técnico** (IndexedDB + sync). Antes era POST
   direto online-only; unificado em 2026-10-18.

### 6.5 Lista de registros (`/list`)

Registros sincronizados **agrupados por bairro** (seções recolhíveis, recolhidas por
padrão; a busca expande tudo), em **ordem alfabética**. Cabeçalho mostra a quantidade
de **registros** e de **bairros**. Seção separada "Pendentes de sincronização"
(locais, com opção de excluir). Selo por **posição da válvula** (REG/DES/FEC/N-I).
Filtros por posição e busca sem acento. Dupla **paginação** (10/página): a lista de
bairros e, dentro de cada bairro, os registros — seção 10.

### 6.6 Relatórios (`/reports`)

Só registros existentes no servidor. Filtros: busca, posição da válvula, período
(de/até), material, bairro. Cards de totais; distribuição "por situação da válvula"
e "por bairro" (barras). Lista **paginada** (10/página). Exportação **CSV** e **PDF**
(jsPDF por import dinâmico) sobre o conjunto filtrado inteiro (não só a página).

### 6.7 Detalhes / Edição / Perfil / Usuários

- **Detalhes** (`/records/:id`): galeria de fotos, mini-mapa, dados técnicos,
  cabeçalho colorido pela posição, histórico de edições (autor + matrícula).
- **Edição** (`/records/:id/edit`).
- **Perfil** (`/profile`): editar nome e trocar senha (qualquer papel); card de sync
  (técnico).
- **Usuários** (`/admin/users`, admin): criar/editar/desativar/reativar; matrícula.
  Lista de ativos **paginada** (10/página); inativos atrás de um toggle.

---

## 7. Sincronização offline

`sync.ts` → `syncPendingRecords()`:
1. Lê do IndexedDB os registros `pending` + `error`.
2. Monta o lote e chama `POST /sync/batch` com `localId = uuid ?? localId`
   (idempotência global — evita colisão do contador local entre aparelhos/resets).
3. Mapeia `uuid → id do servidor` (de `created` + `skipped`).
4. Para cada registro, reconstrói o Blob de cada foto (do ArrayBuffer) e faz upload
   (`POST /records/:id/photos`), removendo da fila local a cada confirmação.
5. Deleta o registro local ao concluir; marca `error` em qualquer falha.

Disparo: `useSync()` (montado no `AppLayout`) roda no mount e no evento `online`.
`useRecordCollection` reflete os pendentes em tempo real via `liveQuery` do Dexie.

Estados do registro: `pending` → `synced` (removido da fila local) ou `error`
(mantido para nova tentativa).

---

## 8. Resiliência offline (estado atual)

### 8.1 Sessão offline (corrigido)
**Problema:** abrir o app sem internet deslogava e caía no login (que exige rede) →
usuário preso. Causa: o token JWT (~1h) não renovava offline e a sessão resolvia
como não autenticada.
**Correção:** cliente Supabase com `persistSession`/`autoRefreshToken` explícitos;
`readStoredSession()` recupera a sessão do localStorage quando `getSession()`
devolve null; `onAuthStateChange` **ignora `SIGNED_OUT` quando offline** (logout
fantasma por falha de renovação); role **cacheado** e resolvido tolerando offline
(admin não vira "technician" sem rede).

### 8.2 Cadastro offline unificado (admin + técnico)
Ambos os papéis gravam na **fila local (IndexedDB)** e sincronizam quando há rede.
O admin deixou de ter botões bloqueados por conexão.

### 8.3 Fotos em campo
Compressão (≤1600px, JPEG q0.7) para reduzir pressão de RAM; orientação EXIF via
`imageOrientation: 'from-image'` (o browser orienta — corrige a foto deitada do
iPhone); captura com **timeout de segurança** para a foto nunca sumir no Android.

### 8.4 PENDENTE — Mapa offline (tiles)
O mapa carrega tiles do **OpenFreeMap pela rede** → **fica cinza offline**. O plano
de PMTiles (empacotando a região) **não está implementado**. Maior lacuna offline
restante. Uma tentativa foi **parqueada** no branch `feat/mapa-offline-pmtiles`:
travou porque a ferramenta de recorte (`slice.openstreetmap.us`, ex-app.protomaps.com)
gera tiles no schema **OpenMapTiles**, incompatível com o estilo Protomaps que havia
sido montado. Caminhos de retomada estão anotados no branch.

---

## 9. Codificação por posição da válvula (REG/DES/FEC/N-I)

A cor/selo de cada registro reflete a **posição** (`openingStatus`), não o tipo.
Fonte única: `valveStateOf()` em `src/lib/recordFilters.ts`.

| Estado | Origem | Cor | Selo |
|---|---|---|---|
| open | fully_open | azul #1565C0 | REG |
| partial | partially_open | verde #2e7d32 | REG |
| discharge | fully_closed + actsAsDischarge=true | vermelho #c62828 | DES |
| closed | fully_closed (sem descarga) | vermelho #c62828 | FEC |
| unknown | sem openingStatus | cinza #9e9e9e | N/I |

Usado na Lista, Mapa (5 ícones de pino), Detalhes, Relatórios e exportações.

---

## 10. Paginação

Componente `Pager` reutilizável (Anterior / Página X de Y / Próxima), **10 por
página**, some quando há uma única página. Onde se aplica:
- **Relatórios:** lista paginada (resumos, gráficos e exportação continuam sobre o
  conjunto filtrado inteiro).
- **Lista:** dupla paginação — a **lista de bairros** (10 bairros/página, ordem
  alfabética) e, dentro de cada bairro, os **registros** (10/página, cada grupo com
  sua própria página).
- **Usuários:** lista de usuários ativos (10/página).

---

## 11. PWA e desempenho

- **Atualização** em modo `prompt`: toast "Atualizar" (não recarrega sozinho, para
  não descartar cadastro em campo); checagem periódica; cache headers no Vercel.
- **Limite de precache** (2 MB do workbox) quebra o build → libs pesadas via import
  dinâmico (jsPDF).
- **SWR** em `useRecordCollection` (cache em localStorage por `cacheKey`; spinner só
  sem conteúdo; erro mostrado acima do cache). Pins do mapa em **WebGL**.

---

## 12. Deploy e infraestrutura

- **Banco/Auth/Storage:** Supabase (free).
- **Backend:** Render (free; dorme após ~15 min → cold start ~30-50s, mitigado por
  pinger cron-job.org em `GET /api/v1/health` 08h-18h).
- **Frontend:** Vercel (Hobby). Variáveis `VITE_` precisam ser cadastradas à mão.
- **Migrações:** aplicadas em prod via Supabase (`apply_migration`), não pelo
  `migration:run` do TypeORM.
- **Gotcha de build:** worker do MapLibre v6 dava 404 em prod; corrigido com
  `setWorkerUrl`.

---

## 13. Limitações conhecidas / pendências

1. **Mapa offline (PMTiles)** — não implementado (mapa cinza sem rede); tentativa
   parqueada no branch `feat/mapa-offline-pmtiles` (ver seção 8.4).
2. **Validação em campo (Android)** dos fixes de foto — diagnóstico por toasts
   embutido; aguarda um técnico Android confirmar.
3. **Sessão offline** — corrigida; falta confirmar no aparelho (abrir offline após
   >1h logado).
4. **Confirmação de e-mail no signup** — não exige (sem SMTP).
5. **Validação de JWT por request** e **cold start do Render** — gargalos de backend.

---

## 14. Entregas recentes (outubro/2026)

**Mescladas no `master`:**
1. Fotos (PR #14) — orientação no iOS (`from-image`) + captura confiável no Android
   (timeout + toasts de diagnóstico).
2. Paginação (PR #15) — Lista por bairro + Relatórios.
3. Sessão offline + cadastro offline do admin (PR #16).
4. Dossiês de contexto (PR #17 frontend `docs/contexto-sistema.md`; PR #5 do backend
   `ReGeo-api/docs/contexto-sistema-backend.md`).
5. Fix **"Ver no mapa"** (PR #18) — o botão abria o mapa mas não centralizava no
   registro. Causa: a `MapPage` fica sempre montada e só escondida com `display:none`;
   ao voltar, o `flyTo` rodava antes do mapa recalcular o tamanho do container
   (viewport 0) e o fallback `once('load')` nunca disparava (o evento `load` ocorre
   uma única vez). Fix: `map.resize()` antes do `flyTo` + fallback em `'idle'`; mesma
   consistência no ponto de GPS (`src/components/map/MapView.tsx`).

**Parqueado (não mesclado):** mapa base offline via PMTiles — branch
`feat/mapa-offline-pmtiles` (ver seção 8.4).

Validação em campo ainda pendente: fotos no Android e sessão offline no aparelho.
